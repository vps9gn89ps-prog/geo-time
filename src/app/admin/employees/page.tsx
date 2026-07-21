"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useTranslation } from '@/lib/i18n/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Search, Plus, Copy, Trash2, X, Link2 } from 'lucide-react'
import { startOfWeek } from 'date-fns'

interface EmployeeRow {
  id: string
  full_name: string
  email: string
  is_active: boolean
  hoursWeek: number
}

interface InviteCodeRow {
  id: string
  code: string
  used: boolean
  expires_at: string
  created_at: string
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

export default function EmployeesPage() {
  const { t } = useTranslation()
  const supabase = createClient()

  const [loading, setLoading] = useState(true)
  const [businessId, setBusinessId] = useState<string | null>(null)
  const [employees, setEmployees] = useState<EmployeeRow[]>([])
  const [inviteCodes, setInviteCodes] = useState<InviteCodeRow[]>([])
  const [search, setSearch] = useState('')
  const [generatingCode, setGeneratingCode] = useState(false)
  const [copiedField, setCopiedField] = useState<string | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [modalCode, setModalCode] = useState<string | null>(null)

  const signupLink = useMemo(() => {
    if (!modalCode || typeof window === 'undefined') return `/signup?code=${modalCode ?? ''}`
    return `${window.location.origin}/signup?code=${modalCode}`
  }, [modalCode])

  const activeInviteCodes = useMemo(
    () =>
      inviteCodes.filter(
        (code) => !code.used && new Date(code.expires_at) > new Date()
      ),
    [inviteCodes]
  )

  const fetchData = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return

    const { data: profile } = await supabase
      .from('profiles')
      .select('business_id')
      .eq('id', user.id)
      .single()

    if (!profile?.business_id) return
    setBusinessId(profile.business_id)

    const { data: emps } = await supabase
      .from('employees')
      .select(
        `
          id, full_name, email, is_active,
          time_sessions ( clock_in, duration_minutes )
        `
      )
      .eq('business_id', profile.business_id)
      .order('full_name', { ascending: true })

    const { data: codes } = await supabase
      .from('invite_codes')
      .select('*')
      .eq('business_id', profile.business_id)
      .order('created_at', { ascending: false })

    if (emps) {
      const weekStart = startOfWeek(new Date()).toISOString()

      const enriched = emps.map((emp) => {
        let hoursWeek = 0

        emp.time_sessions?.forEach((s: { clock_in: string; duration_minutes: number | null }) => {
          if (!s.duration_minutes) return
          if (s.clock_in >= weekStart) hoursWeek += s.duration_minutes / 60
        })

        return {
          id: emp.id,
          full_name: emp.full_name,
          email: emp.email,
          is_active: emp.is_active,
          hoursWeek: Math.round(hoursWeek * 10) / 10,
        }
      })

      setEmployees(enriched)
    }

    setInviteCodes(codes || [])
  }, [])

  useEffect(() => {
    fetchData().finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filtered = employees.filter(
    (e) =>
      e.full_name.toLowerCase().includes(search.toLowerCase()) ||
      e.email.toLowerCase().includes(search.toLowerCase())
  )

  const copyText = async (text: string, fieldKey: string) => {
    await navigator.clipboard.writeText(text)
    setCopiedField(fieldKey)
    setTimeout(() => setCopiedField(null), 2000)
  }

  const handleGenerateCode = async () => {
    if (!businessId) return
    setGeneratingCode(true)

    try {
      const code = generateInviteCode()
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()

      const { error } = await supabase.from('invite_codes').insert({
        business_id: businessId,
        code,
        expires_at: expiresAt,
        used: false,
      })

      if (error) throw error

      await fetchData()
      setModalCode(code)
    } catch {
      // silent
    } finally {
      setGeneratingCode(false)
    }
  }

  const handleDeleteCode = async (id: string) => {
    await supabase.from('invite_codes').delete().eq('id', id)
    setInviteCodes((prev) => prev.filter((c) => c.id !== id))
  }

  const handleToggleActive = async (emp: EmployeeRow) => {
    const nextActive = !emp.is_active
    const confirmMessage = nextActive
      ? t('admin.employees.confirmActivate')
      : t('admin.employees.confirmDeactivate')

    if (!window.confirm(confirmMessage)) return

    setTogglingId(emp.id)
    try {
      const { error } = await supabase
        .from('employees')
        .update({ is_active: nextActive })
        .eq('id', emp.id)

      if (error) throw error

      setEmployees((prev) =>
        prev.map((e) => (e.id === emp.id ? { ...e, is_active: nextActive } : e))
      )
    } catch {
      // silent
    } finally {
      setTogglingId(null)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-[var(--accent-primary)] border-t-transparent" />
          <p className="text-[var(--text-secondary)]">{t('common.loading')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-4 animate-fade-in sm:gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
            {t('admin.employees.title')}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)] sm:text-base">
            {t('admin.employees.subtitle')}
          </p>
        </div>

        <Button
          onClick={handleGenerateCode}
          isLoading={generatingCode}
          className="min-h-[44px] w-full shrink-0 sm:w-auto"
        >
          <Plus size={18} />
          {t('admin.employees.inviteEmployee')}
        </Button>
      </div>

      <div className="relative w-full">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]"
          size={18}
        />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('admin.employees.search')}
          className="min-h-[44px] w-full pl-10"
          style={{ marginBottom: 0 }}
        />
      </div>

      <Card className="min-w-0 overflow-hidden shadow-md">
        <CardHeader>
          <CardTitle className="text-lg">{t('admin.employees.employeeList')}</CardTitle>
        </CardHeader>
        <CardContent className="min-w-0">
          {employees.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--border-color)] py-12 text-center text-[var(--text-secondary)]">
              {t('admin.employees.noEmployees')}
            </div>
          ) : (
            <>
              <div className="hidden min-w-0 overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('admin.employees.table.name')}</TableHead>
                      <TableHead>{t('admin.employees.table.email')}</TableHead>
                      <TableHead>{t('admin.employees.table.status')}</TableHead>
                      <TableHead>{t('admin.employees.table.hoursWeek')}</TableHead>
                      <TableHead className="text-right">{t('admin.employees.table.actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((emp) => (
                      <TableRow key={emp.id} className={!emp.is_active ? 'opacity-60' : ''}>
                        <TableCell className="font-medium text-[var(--text-primary)]">
                          {emp.full_name}
                        </TableCell>
                        <TableCell className="text-[var(--text-secondary)]">{emp.email}</TableCell>
                        <TableCell>
                          {emp.is_active ? (
                            <Badge variant="success">{t('common.active')}</Badge>
                          ) : (
                            <Badge variant="danger">{t('common.inactive')}</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-[var(--text-secondary)]">{emp.hoursWeek}h</TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant={emp.is_active ? 'danger' : 'secondary'}
                            size="sm"
                            className="min-h-[36px]"
                            onClick={() => handleToggleActive(emp)}
                            isLoading={togglingId === emp.id}
                            disabled={togglingId === emp.id}
                          >
                            {emp.is_active
                              ? t('admin.employees.deactivate')
                              : t('admin.employees.activate')}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-col gap-3 md:hidden">
                {filtered.map((emp) => (
                  <div
                    key={emp.id}
                    className={`rounded-lg border border-[var(--border-color)] p-4 ${
                      !emp.is_active ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[var(--text-primary)]">
                          {emp.full_name}
                        </p>
                        <p className="truncate text-sm text-[var(--text-secondary)]">{emp.email}</p>
                      </div>
                      {emp.is_active ? (
                        <Badge variant="success">{t('common.active')}</Badge>
                      ) : (
                        <Badge variant="danger">{t('common.inactive')}</Badge>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3">
                      <span className="text-sm text-[var(--text-secondary)]">
                        {emp.hoursWeek}h {t('admin.employees.table.hoursWeek').toLowerCase()}
                      </span>
                      <Button
                        variant={emp.is_active ? 'danger' : 'secondary'}
                        size="sm"
                        className="min-h-[44px]"
                        onClick={() => handleToggleActive(emp)}
                        isLoading={togglingId === emp.id}
                        disabled={togglingId === emp.id}
                      >
                        {emp.is_active
                          ? t('admin.employees.deactivate')
                          : t('admin.employees.activate')}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card className="min-w-0 overflow-hidden shadow-md">
        <CardHeader>
          <CardTitle className="text-lg">{t('admin.employees.activeInviteCodes')}</CardTitle>
        </CardHeader>
        <CardContent className="min-w-0">
          {activeInviteCodes.length === 0 ? (
            <div className="py-8 text-center text-[var(--text-secondary)]">
              {t('admin.employees.noInviteCodes')}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {activeInviteCodes.map((code) => {
                const link = `${typeof window !== 'undefined' ? window.location.origin : ''}/signup?code=${code.code}`

                return (
                  <div
                    key={code.id}
                    className="flex flex-col gap-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-lg font-bold text-[var(--text-primary)]">
                          {code.code}
                        </span>
                        <Badge variant="success">{t('admin.invites.available')}</Badge>
                      </div>
                      <p className="mt-1 truncate text-sm text-[var(--text-secondary)]">{link}</p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {t('admin.invites.table.expires')}:{' '}
                        {new Date(code.expires_at).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="flex shrink-0 gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="min-h-[44px] min-w-[44px] text-[var(--accent-primary)]"
                        onClick={() => copyText(code.code, `code-${code.id}`)}
                        aria-label={t('admin.invites.copy')}
                      >
                        {copiedField === `code-${code.id}` ? t('admin.employees.modal.copied') : <Copy size={16} />}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="min-h-[44px] min-w-[44px] text-[var(--accent-primary)]"
                        onClick={() => copyText(link, `link-${code.id}`)}
                        aria-label={t('admin.employees.modal.copyLink')}
                      >
                        {copiedField === `link-${code.id}` ? t('admin.employees.modal.copied') : <Link2 size={16} />}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="min-h-[44px] min-w-[44px] text-[var(--danger)]"
                        onClick={() => handleDeleteCode(code.id)}
                        aria-label={t('common.delete')}
                      >
                        <Trash2 size={16} />
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {modalCode && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-modal-title"
        >
          <Card className="w-full max-w-md shadow-xl">
            <CardHeader className="flex flex-row items-start justify-between gap-3">
              <div>
                <CardTitle id="invite-modal-title">{t('admin.employees.modal.title')}</CardTitle>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {t('admin.employees.modal.description')}
                </p>
              </div>
              <button
                type="button"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--text-secondary)]"
                onClick={() => setModalCode(null)}
                aria-label={t('admin.employees.modal.close')}
              >
                <X size={20} />
              </button>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-4 text-center">
                <p className="font-mono text-3xl font-bold tracking-widest text-[var(--accent-primary)]">
                  {modalCode}
                </p>
              </div>

              <div className="min-w-0">
                <p className="mb-1 text-sm font-medium text-[var(--text-secondary)]">
                  {t('admin.employees.modal.linkLabel')}
                </p>
                <p className="truncate rounded-md border border-[var(--border-color)] bg-[var(--bg-secondary)] px-3 py-2 text-sm text-[var(--text-primary)]">
                  {signupLink}
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  variant="secondary"
                  className="min-h-[44px] flex-1"
                  onClick={() => copyText(modalCode, 'modal-code')}
                >
                  <Copy size={16} />
                  {copiedField === 'modal-code'
                    ? t('admin.employees.modal.copied')
                    : t('admin.employees.modal.copyCode')}
                </Button>
                <Button
                  variant="primary"
                  className="min-h-[44px] flex-1"
                  onClick={() => copyText(signupLink, 'modal-link')}
                >
                  <Link2 size={16} />
                  {copiedField === 'modal-link'
                    ? t('admin.employees.modal.copied')
                    : t('admin.employees.modal.copyLink')}
                </Button>
              </div>

              <Button variant="ghost" className="min-h-[44px] w-full" onClick={() => setModalCode(null)}>
                {t('admin.employees.modal.close')}
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}

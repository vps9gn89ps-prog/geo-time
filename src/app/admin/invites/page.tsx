"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { Badge } from '@/components/ui/Badge'
import { Check, Copy, Plus, Trash2 } from 'lucide-react'
import { createInviteCode, deleteInviteCode } from './actions'

interface InviteCode {
  id: string
  code: string
  used: boolean
  created_at: string
  expires_at: string
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('sv-SE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(value))
}

export default function InvitesPage() {
  const supabase = useMemo(() => createClient(), [])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [invites, setInvites] = useState<InviteCode[]>([])
  const [businessId, setBusinessId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  const fetchInvites = useCallback(async () => {
    setError(null)

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        window.location.replace('/login')
        return
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('business_id, role')
        .eq('id', user.id)
        .single()

      if (profileError || !profile?.business_id) {
        setError('Kunde inte hitta ditt företag.')
        return
      }

      if (profile.role !== 'admin' && profile.role !== 'super_admin') {
        window.location.replace('/dashboard')
        return
      }

      setBusinessId(profile.business_id)

      const { data, error: invitesError } = await supabase
        .from('invite_codes')
        .select('id, code, used, created_at, expires_at')
        .eq('business_id', profile.business_id)
        .order('created_at', { ascending: false })

      if (invitesError) throw invitesError
      setInvites((data as InviteCode[]) ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kunde inte hämta inbjudningskoder.')
    } finally {
      setLoading(false)
    }
  }, [supabase])

  useEffect(() => {
    fetchInvites()
  }, [fetchInvites])

  const handleGenerate = async () => {
    if (!businessId) return

    setGenerating(true)
    setError(null)
    setSuccess(null)

    try {
      const result = await createInviteCode()

      if (!result.success) {
        setError(result.error)
        return
      }

      setSuccess(`Koden ${result.data.code} skapades.`)
      await fetchInvites()
    } finally {
      setGenerating(false)
    }
  }

  const handleDelete = async (id: string) => {
    setDeletingId(id)
    setError(null)
    setSuccess(null)

    try {
      const result = await deleteInviteCode(id)

      if (!result.success) {
        setError(result.error)
        return
      }

      setInvites((prev) => prev.filter((invite) => invite.id !== id))
      setSuccess('Inbjudningskoden togs bort.')
    } finally {
      setDeletingId(null)
    }
  }

  const copyToClipboard = async (code: string) => {
    await navigator.clipboard.writeText(`${window.location.origin}/signup?code=${code}`)
    setCopiedCode(code)
    window.setTimeout(() => setCopiedCode(null), 1800)
  }

  if (loading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <div className="text-center">
          <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-[var(--accent-primary)] border-t-transparent" />
          <p className="text-[var(--text-secondary)]">Laddar inbjudningskoder...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-4 animate-fade-in sm:gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
            Inbjudningskoder
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)] sm:text-base">
            Skapa koder så anställda kan registrera sig i ditt företag.
          </p>
        </div>
        <Button
          onClick={handleGenerate}
          isLoading={generating}
          disabled={generating || !businessId}
          className="min-h-[44px] w-full shrink-0 bg-emerald-600 text-white hover:bg-emerald-700 sm:w-auto"
        >
          <Plus size={18} />
          Skapa ny kod
        </Button>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      {success && !error && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
          {success}
        </div>
      )}

      <Card className="min-w-0 border-emerald-100 bg-white shadow-md">
        <CardHeader>
          <CardTitle>Aktiva och tidigare koder</CardTitle>
          <CardDescription>Kopiera länken och skicka den till den anställda.</CardDescription>
        </CardHeader>
        <CardContent className="min-w-0">
          {invites.length > 0 ? (
            <>
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Kod</TableHead>
                      <TableHead>Skapad</TableHead>
                      <TableHead>Giltig till</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Åtgärder</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invites.map((invite) => {
                      const isExpired = new Date(invite.expires_at) < new Date()

                      return (
                        <TableRow key={invite.id}>
                          <TableCell className="font-mono text-base font-bold text-emerald-700">
                            {invite.code}
                          </TableCell>
                          <TableCell>{formatDate(invite.created_at)}</TableCell>
                          <TableCell className={isExpired && !invite.used ? 'text-[var(--danger)]' : ''}>
                            {formatDate(invite.expires_at)}
                          </TableCell>
                          <TableCell>
                            {invite.used ? (
                              <Badge variant="default">Använd</Badge>
                            ) : isExpired ? (
                              <Badge variant="danger">Utgången</Badge>
                            ) : (
                              <Badge variant="success">Tillgänglig</Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => copyToClipboard(invite.code)}
                                title="Kopiera inbjudningslänk"
                              >
                                {copiedCode === invite.code ? <Check size={16} /> : <Copy size={16} />}
                              </Button>
                              {!invite.used && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-[var(--danger)] hover:bg-red-50 hover:text-[var(--danger)]"
                                  onClick={() => handleDelete(invite.id)}
                                  isLoading={deletingId === invite.id}
                                  disabled={deletingId === invite.id}
                                  title="Ta bort kod"
                                >
                                  <Trash2 size={16} />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-col gap-3 md:hidden">
                {invites.map((invite) => {
                  const isExpired = new Date(invite.expires_at) < new Date()

                  return (
                    <div key={invite.id} className="rounded-lg border border-emerald-100 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-mono text-lg font-bold text-emerald-700">{invite.code}</p>
                          <p className="mt-1 text-sm text-[var(--text-secondary)]">
                            Giltig till {formatDate(invite.expires_at)}
                          </p>
                        </div>
                        {invite.used ? (
                          <Badge variant="default">Använd</Badge>
                        ) : isExpired ? (
                          <Badge variant="danger">Utgången</Badge>
                        ) : (
                          <Badge variant="success">Tillgänglig</Badge>
                        )}
                      </div>
                      <div className="mt-4 flex gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="min-h-[44px] flex-1"
                          onClick={() => copyToClipboard(invite.code)}
                        >
                          {copiedCode === invite.code ? <Check size={16} /> : <Copy size={16} />}
                          Kopiera länk
                        </Button>
                        {!invite.used && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="min-h-[44px] text-[var(--danger)]"
                            onClick={() => handleDelete(invite.id)}
                            isLoading={deletingId === invite.id}
                            disabled={deletingId === invite.id}
                          >
                            <Trash2 size={16} />
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          ) : (
            <div className="rounded-lg border border-dashed border-emerald-200 bg-emerald-50/50 px-4 py-10 text-center text-sm text-[var(--text-secondary)]">
              Det finns inga inbjudningskoder ännu. Skapa en kod för att bjuda in en anställd.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

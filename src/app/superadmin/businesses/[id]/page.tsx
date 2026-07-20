'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/Card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { useTranslation } from '@/lib/i18n/client'
import { format } from 'date-fns'
import { ArrowLeft, Users, Clock } from 'lucide-react'
import Link from 'next/link'

interface Employee {
  id: string
  full_name: string
  email: string
  is_active: boolean
  hourly_wage: number
}

interface Session {
  id: string
  clock_in: string
  clock_out: string | null
  duration_minutes: number | null
}

export default function SuperAdminBusinessPage({ params }: { params: { id: string } }) {
  const { t } = useTranslation()
  const supabase = createClient()
  const router = useRouter()

  const [loading, setLoading] = useState(true)
  const [business, setBusiness] = useState<{ name: string; address: string | null; subscription_status: string } | null>(null)
  const [employees, setEmployees] = useState<Employee[]>([])
  const [sessions, setSessions] = useState<Session[]>([])

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }

      const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
      if (!profile || profile.role !== 'super_admin') { router.push('/login'); return }

      const { data: biz } = await supabase
        .from('businesses')
        .select('name, address, subscription_status')
        .eq('id', params.id)
        .single()
      setBusiness(biz)

      const { data: emps } = await supabase
        .from('employees')
        .select('id, full_name, email, is_active, hourly_wage')
        .eq('business_id', params.id)
        .order('full_name')
      setEmployees(emps || [])

      const { data: sess } = await supabase
        .from('time_sessions')
        .select('id, clock_in, clock_out, duration_minutes')
        .eq('business_id', params.id)
        .order('clock_in', { ascending: false })
        .limit(20)
      setSessions(sess || [])

      setLoading(false)
    }
    load()
  }, [params.id])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-10 h-10 rounded-full border-4 border-[var(--accent-primary)] border-t-transparent animate-spin" />
      </div>
    )
  }

  if (!business) {
    return (
      <div className="text-center py-16 text-[var(--text-secondary)]">
        Business not found.{' '}
        <Link href="/superadmin" className="text-[var(--accent-primary)] hover:underline">Go back</Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8 animate-fade-in pb-12">
      <div className="flex items-center gap-4">
        <Link href="/superadmin">
          <Button variant="ghost" size="sm">
            <ArrowLeft size={16} />
            {t('common.back')}
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">{business.name}</h1>
          <p className="text-[var(--text-secondary)] text-sm">{business.address || 'No address'}</p>
        </div>
        {business.subscription_status === 'active' ? (
          <Badge variant="success">{t('superAdmin.businesses.statusActive')}</Badge>
        ) : (
          <Badge variant="danger">{t('superAdmin.businesses.statusInactive')}</Badge>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users size={18} />
            {t('superAdmin.businesses.employees')} ({employees.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {employees.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('admin.employees.table.name')}</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>{t('admin.employees.table.status')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employees.map(emp => (
                  <TableRow key={emp.id}>
                    <TableCell className="font-medium">{emp.full_name}</TableCell>
                    <TableCell className="text-[var(--text-secondary)]">{emp.email}</TableCell>
                    <TableCell>
                      {emp.is_active
                        ? <Badge variant="success">{t('common.active')}</Badge>
                        : <Badge variant="default">{t('common.inactive')}</Badge>
                      }
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-8 text-[var(--text-secondary)] border border-dashed border-[var(--border-color)] rounded-lg">
              {t('admin.employees.noEmployees')}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock size={18} />
            {t('superAdmin.businesses.recentSessions')} (last 20)
          </CardTitle>
          <CardDescription>{t('superAdmin.businesses.recentSessionsDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          {sessions.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('admin.employees.detail.table.date')}</TableHead>
                  <TableHead>{t('admin.employees.detail.table.in')}</TableHead>
                  <TableHead>{t('admin.employees.detail.table.out')}</TableHead>
                  <TableHead>{t('admin.employees.detail.table.duration')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessions.map(sess => (
                  <TableRow key={sess.id}>
                    <TableCell>{format(new Date(sess.clock_in), 'MMM d, yyyy')}</TableCell>
                    <TableCell>{format(new Date(sess.clock_in), 'HH:mm')}</TableCell>
                    <TableCell>
                      {sess.clock_out ? format(new Date(sess.clock_out), 'HH:mm') : (
                        <Badge variant="success">Active</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {sess.duration_minutes ? (sess.duration_minutes / 60).toFixed(1) + 'h' : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-8 text-[var(--text-secondary)] border border-dashed border-[var(--border-color)] rounded-lg">
              No sessions recorded.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

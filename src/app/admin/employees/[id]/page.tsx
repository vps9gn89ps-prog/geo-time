"use client"

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useTranslation } from '@/lib/i18n/client'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { StatCard } from '@/components/ui/StatCard'
import { ArrowLeft, Ban, UserCircle, Clock } from 'lucide-react'
import { startOfMonth } from 'date-fns'

export default function EmployeeDetailPage() {
  const { id } = useParams()
  const { t } = useTranslation()
  const router = useRouter()
  const supabase = createClient()
  
  const [loading, setLoading] = useState(true)
  const [employee, setEmployee] = useState<any>(null)
  const [sessions, setSessions] = useState<any[]>([])

  useEffect(() => {
    const fetchEmployee = async () => {
      if (!id) return

      const { data: emp } = await supabase
        .from('employees')
        .select('*')
        .eq('id', id as string)
        .single()
      
      setEmployee(emp)

      const { data: sess } = await supabase
        .from('time_sessions')
        .select('*')
        .eq('employee_id', id as string)
        .order('clock_in', { ascending: false })

      setSessions(sess || [])
      setLoading(false)
    }

    fetchEmployee()
  }, [id, supabase])

  const handleDeactivate = async () => {
    if (confirm(t('common.cancel') + "? (Are you sure you want to deactivate this employee?)")) { // Using a quick confirm message fallback
      await supabase.from('employees').update({ is_active: false }).eq('id', employee.id)
      setEmployee({ ...employee, is_active: false })
    }
  }

  const formatDuration = (mins: number | null) => {
    if (!mins) return '-'
    const h = Math.floor(mins / 60)
    const m = Math.floor(mins % 60)
    return `${h}h ${m}m`
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="inline-block w-8 h-8 border-4 border-[var(--accent-primary)] border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="text-[var(--text-secondary)]">{t('common.loading')}</p>
        </div>
      </div>
    )
  }
  if (!employee) return <div className="text-white">Employee not found.</div>

  const monthStart = startOfMonth(new Date()).toISOString()
  let monthHours = 0
  let monthEarnings = 0
  
  sessions.forEach(s => {
    if (s.clock_in >= monthStart && s.duration_minutes) {
      monthHours += (s.duration_minutes / 60)
      if (s.earnings) monthEarnings += Number(s.earnings)
    }
  })

  return (
    <div className="flex flex-col gap-6 animate-fade-in max-w-5xl">
      <Button variant="ghost" className="w-fit pl-0 text-[var(--text-secondary)] hover:text-white" onClick={() => router.back()}>
        <ArrowLeft size={18} /> {t('common.back')}
      </Button>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card variant="solid" className="md:col-span-1">
          <CardHeader className="flex flex-col items-center text-center pb-4">
            <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center mb-4">
              <UserCircle size={48} className="text-white" />
            </div>
            <CardTitle className="text-2xl mb-1">{employee.full_name}</CardTitle>
            <p className="text-[var(--text-secondary)] text-sm mb-4">{employee.email}</p>
            {employee.is_active ? (
              <Badge variant="success">{t('common.active')}</Badge>
            ) : (
              <Badge variant="danger">{t('common.inactive')}</Badge>
            )}
          </CardHeader>
          <CardContent className="flex flex-col gap-4 border-t border-[var(--border-color)] pt-4">
            <div className="flex justify-between items-center">
              <span className="text-[var(--text-secondary)] text-sm">{t('admin.employees.detail.hourlyWage')}</span>
              <span className="font-medium text-white">{employee.hourly_wage ? `${employee.hourly_wage} SEK` : '-'}</span>
            </div>
            {employee.is_active && (
              <Button variant="danger" className="w-full mt-4" onClick={handleDeactivate}>
                <Ban size={16} /> {t('admin.employees.detail.deactivate')}
              </Button>
            )}
          </CardContent>
        </Card>

        <div className="md:col-span-2 flex flex-col gap-6">
          <h2 className="text-xl font-bold text-white">{t('admin.employees.detail.monthlySummary')}</h2>
          <div className="grid grid-cols-2 gap-4">
            <StatCard 
              title={t('admin.employees.detail.totalHours')} 
              value={`${Math.round(monthHours * 10)/10}h`}
              icon={<Clock size={20} />} 
            />
            <StatCard 
              title={t('admin.employees.detail.totalEarnings')} 
              value={`${Math.round(monthEarnings)} SEK`} 
            />
          </div>

          <Card variant="glass" className="mt-4 overflow-hidden">
            <CardHeader>
              <CardTitle>{t('admin.employees.detail.history')}</CardTitle>
            </CardHeader>
            <CardContent className="p-0 border-t border-[var(--border-color)]">
              {sessions.length > 0 ? (
                <>
                  <div className="hidden md:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t('admin.employees.detail.table.date')}</TableHead>
                          <TableHead>{t('admin.employees.detail.table.in')}</TableHead>
                          <TableHead>{t('admin.employees.detail.table.out')}</TableHead>
                          <TableHead>{t('admin.employees.detail.table.duration')}</TableHead>
                          <TableHead>{t('admin.employees.detail.table.earnings')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sessions.map(s => (
                          <TableRow key={s.id}>
                            <TableCell>{new Date(s.clock_in).toLocaleDateString()}</TableCell>
                            <TableCell>{new Date(s.clock_in).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</TableCell>
                            <TableCell>
                              {s.clock_out ? new Date(s.clock_out).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : <Badge variant="info">Active</Badge>}
                            </TableCell>
                            <TableCell className="font-medium text-[var(--accent-primary)]">
                              {formatDuration(s.duration_minutes)}
                            </TableCell>
                            <TableCell>
                              {s.earnings ? `${Number(s.earnings).toFixed(0)} SEK` : '-'}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  <div className="md:hidden space-y-3 p-4">
                    {sessions.map(s => (
                      <div key={s.id} className="p-4 border border-[var(--border-color)] rounded-lg">
                        <div className="flex justify-between items-start mb-2">
                          <div className="font-medium text-[var(--text-primary)]">{new Date(s.clock_in).toLocaleDateString()}</div>
                          {s.clock_out ? (
                            <Badge variant="default">{new Date(s.clock_out).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</Badge>
                          ) : (
                            <Badge variant="info">Active</Badge>
                          )}
                        </div>
                        <div className="flex gap-4 text-sm text-[var(--text-secondary)] mb-2">
                          <span>In: {new Date(s.clock_in).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                          <span className="font-medium text-[var(--accent-primary)]">{formatDuration(s.duration_minutes)}</span>
                        </div>
                        {s.earnings && (
                          <div className="text-sm text-[var(--text-secondary)]">
                            Earnings: {Number(s.earnings).toFixed(0)} SEK
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="p-6 text-center text-[var(--text-secondary)]">
                  No sessions recorded yet.
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

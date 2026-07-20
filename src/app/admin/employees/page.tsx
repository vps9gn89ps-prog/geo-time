"use client"

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useTranslation } from '@/lib/i18n/client'
import { Card, CardContent } from '@/components/ui/Card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { Input } from '@/components/ui/Input'
import { Badge } from '@/components/ui/Badge'
import { Search, ChevronRight } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { startOfMonth, endOfMonth, startOfWeek, endOfWeek } from 'date-fns'

export default function EmployeesPage() {
  const { t } = useTranslation()
  const router = useRouter()
  const supabase = createClient()
  
  const [loading, setLoading] = useState(true)
  const [employees, setEmployees] = useState<any[]>([])
  const [search, setSearch] = useState('')

  useEffect(() => {
    const fetchEmployees = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data: profile } = await supabase.from('profiles').select('business_id').eq('id', user.id).single()
      if (!profile?.business_id) return

      // Fetch employees and their time sessions for the current month/week
      const { data: emps } = await supabase
        .from('employees')
        .select(`
          id, full_name, email, is_active,
          time_sessions ( clock_in, duration_minutes )
        `)
        .eq('business_id', profile.business_id)
        .order('full_name', { ascending: true })

      if (emps) {
        const monthStart = startOfMonth(new Date()).toISOString()
        const weekStart = startOfWeek(new Date()).toISOString()

        const enriched = emps.map(emp => {
          let hoursMonth = 0
          let hoursWeek = 0

          emp.time_sessions.forEach((s: any) => {
            if (!s.duration_minutes) return
            if (s.clock_in >= monthStart) hoursMonth += (s.duration_minutes / 60)
            if (s.clock_in >= weekStart) hoursWeek += (s.duration_minutes / 60)
          })

          return {
            ...emp,
            hoursMonth: Math.round(hoursMonth * 10) / 10,
            hoursWeek: Math.round(hoursWeek * 10) / 10
          }
        })
        setEmployees(enriched)
      }
      setLoading(false)
    }

    fetchEmployees()
  }, [])

  const filtered = employees.filter(e => 
    e.full_name.toLowerCase().includes(search.toLowerCase()) || 
    e.email.toLowerCase().includes(search.toLowerCase())
  )

  if (loading) return <div className="text-white animate-pulse">{t('common.loading')}</div>

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white mb-2">{t('admin.employees.title')}</h1>
          <p className="text-[var(--text-secondary)]">{t('admin.employees.subtitle')}</p>
        </div>
        <div className="w-full sm:w-72 relative">
          <Search className="absolute left-3 top-3 text-[var(--text-secondary)]" size={18} />
          <Input 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('admin.employees.search')}
            style={{ paddingLeft: '2.5rem', marginBottom: 0 }}
          />
        </div>
      </div>

      <Card variant="glass" className="overflow-hidden">
        {employees.length === 0 ? (
          <div className="text-center py-12 text-[var(--text-secondary)] border border-dashed border-[var(--border-color)] rounded-lg m-6">
            {t('admin.employees.noEmployees')}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('admin.employees.table.name')}</TableHead>
                <TableHead>{t('admin.employees.table.status')}</TableHead>
                <TableHead className="hidden md:table-cell">{t('admin.employees.table.hoursWeek')}</TableHead>
                <TableHead className="hidden md:table-cell">{t('admin.employees.table.hoursMonth')}</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((emp) => (
                <TableRow 
                  key={emp.id} 
                  className={`cursor-pointer hover:bg-white/5 transition-colors ${!emp.is_active ? 'opacity-50' : ''}`}
                  onClick={() => router.push(`/admin/employees/${emp.id}`)}
                >
                  <TableCell>
                    <div className="font-medium text-white">{emp.full_name}</div>
                    <div className="text-sm text-[var(--text-secondary)]">{emp.email}</div>
                  </TableCell>
                  <TableCell>
                    {emp.is_active ? (
                      <Badge variant="success">{t('common.active')}</Badge>
                    ) : (
                      <Badge variant="danger">{t('common.inactive')}</Badge>
                    )}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-[var(--text-secondary)]">
                    {emp.hoursWeek}h
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-[var(--text-secondary)]">
                    {emp.hoursMonth}h
                  </TableCell>
                  <TableCell className="text-right">
                    <ChevronRight className="inline text-[var(--text-secondary)]" size={18} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  )
}

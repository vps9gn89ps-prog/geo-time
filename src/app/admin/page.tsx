"use client"

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { StatCard } from '@/components/ui/StatCard'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Users, Clock, CalendarDays } from 'lucide-react'
import { formatDistanceToNow, startOfWeek, endOfWeek } from 'date-fns'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { useTranslation } from '@/lib/i18n/client'

export default function AdminDashboardPage() {
  const { t } = useTranslation()
  const [loading, setLoading] = useState(true)
  const [totalEmployees, setTotalEmployees] = useState(0)
  const [clockedIn, setClockedIn] = useState(0)
  const [totalHoursWeek, setTotalHoursWeek] = useState(0)
  const [activeSessions, setActiveSessions] = useState<any[]>([])
  const [weeklyData, setWeeklyData] = useState<any[]>([])

  const supabase = createClient()

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data: profile } = await supabase
        .from('profiles')
        .select('business_id')
        .eq('id', user.id)
        .single()
      
      if (!profile?.business_id) return
      const bId = profile.business_id

      // 1. Total Employees
      const { count: empCount } = await supabase
        .from('employees')
        .select('*', { count: 'exact', head: true })
        .eq('business_id', bId)
        .eq('is_active', true)
      
      setTotalEmployees(empCount || 0)

      // 2. Currently Clocked In (sessions with clock_out IS NULL)
      const { data: activeSess } = await supabase
        .from('time_sessions')
        .select(`
          id, clock_in,
          employees ( id, full_name, email )
        `)
        .eq('business_id', bId)
        .is('clock_out', null)
        .order('clock_in', { ascending: false })

      setClockedIn(activeSess?.length || 0)
      setActiveSessions(activeSess || [])

      // 3. Total Hours This Week
      const weekStart = startOfWeek(new Date()).toISOString()
      const weekEnd = endOfWeek(new Date()).toISOString()

      const { data: weekSessions } = await supabase
        .from('time_sessions')
        .select('duration_minutes, clock_in')
        .eq('business_id', bId)
        .gte('clock_in', weekStart)
        .lte('clock_in', weekEnd)
        .not('duration_minutes', 'is', null)

      let totalMins = 0
      const dayMap: Record<string, number> = { Sun: 0, Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0 }
      
      weekSessions?.forEach(sess => {
        totalMins += sess.duration_minutes
        // For chart
        const dayName = new Date(sess.clock_in).toLocaleDateString('en-US', { weekday: 'short' })
        if (dayMap[dayName] !== undefined) {
          dayMap[dayName] += (sess.duration_minutes / 60)
        }
      })

      setTotalHoursWeek(Math.round(totalMins / 60 * 10) / 10)
      
      const chartData = Object.keys(dayMap).map(key => ({
        name: key,
        hours: Math.round(dayMap[key] * 10) / 10
      }))
      setWeeklyData(chartData)

    } catch (error) {
      // Error handling
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
    // Poll every 60 seconds
    const interval = setInterval(fetchData, 60000)
    return () => clearInterval(interval)
  }, [])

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

  return (
    <div className="flex flex-col gap-8 animate-fade-in pb-12">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-2">{t('admin.dashboard.title')}</h1>
        <p className="text-[var(--text-secondary)]">{t('admin.dashboard.subtitle')}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard 
          title={t('admin.dashboard.totalEmployees')} 
          value={totalEmployees} 
          icon={<Users size={20} />} 
        />
        <StatCard 
          title={t('admin.dashboard.currentlyClockedIn')} 
          value={clockedIn} 
          icon={<Clock size={20} />} 
        />
        <StatCard 
          title={t('admin.dashboard.hoursThisWeek')} 
          value={`${totalHoursWeek}h`} 
          icon={<CalendarDays size={20} />} 
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t('admin.dashboard.activeEmployees')}</CardTitle>
            <CardDescription>{t('admin.dashboard.activeEmployeesDesc')}</CardDescription>
          </CardHeader>
          <CardContent>
            {activeSessions.length > 0 ? (
              <>
                <div className="hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('admin.dashboard.table.employee')}</TableHead>
                        <TableHead>{t('admin.dashboard.table.status')}</TableHead>
                        <TableHead>{t('admin.dashboard.table.clockInTime')}</TableHead>
                        <TableHead>{t('admin.dashboard.table.currentSession')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeSessions.map((session) => (
                        <TableRow key={session.id}>
                          <TableCell className="font-medium">
                            {session.employees?.full_name}
                            <div className="text-xs text-[var(--text-secondary)] font-normal">{session.employees?.email}</div>
                          </TableCell>
                          <TableCell><Badge variant="success">{t('common.active')}</Badge></TableCell>
                          <TableCell>{new Date(session.clock_in).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</TableCell>
                          <TableCell>
                            <span className="text-[var(--accent-primary)] font-medium">
                              {formatDistanceToNow(new Date(session.clock_in))}
                            </span>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <div className="md:hidden space-y-3">
                  {activeSessions.map((session) => (
                    <div key={session.id} className="p-4 border border-[var(--border-color)] rounded-lg">
                      <div className="flex justify-between items-start mb-2">
                        <div className="font-medium text-[var(--text-primary)]">{session.employees?.full_name}</div>
                        <Badge variant="success">{t('common.active')}</Badge>
                      </div>
                      <div className="text-sm text-[var(--text-secondary)] mb-2">{session.employees?.email}</div>
                      <div className="flex gap-4 text-sm">
                        <span className="text-[var(--text-secondary)]">Clock in: {new Date(session.clock_in).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                        <span className="text-[var(--accent-primary)] font-medium">{formatDistanceToNow(new Date(session.clock_in))}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-center py-8 text-[var(--text-secondary)] border border-dashed border-[var(--border-color)] rounded-lg">
                {t('admin.dashboard.noClockedIn')}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('admin.dashboard.weeklyHours')}</CardTitle>
            <CardDescription>{t('admin.dashboard.weeklyHoursDesc')}</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="name" stroke="var(--text-secondary)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--text-secondary)" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip 
                  cursor={{ fill: 'var(--bg-secondary)' }}
                  contentStyle={{ backgroundColor: 'var(--bg-color)', border: '1px solid var(--border-color)', borderRadius: '8px', color: 'var(--text-primary)' }}
                />
                <Bar dataKey="hours" fill="var(--accent-primary)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

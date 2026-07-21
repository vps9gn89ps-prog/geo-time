"use client"

import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { StatCard } from '@/components/ui/StatCard'
import { BarChart, Bar, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, CalendarDays, CheckCircle2, Clock, LocateFixed, MapPin, Timer, XCircle } from 'lucide-react'

interface Employee {
  id: string
  business_id: string
  email: string
  is_active: boolean
}

interface Business {
  name: string
  latitude: number | null
  longitude: number | null
  work_radius_meters: number | null
}

interface TimeSession {
  id: string
  clock_in: string
  clock_out: string | null
  duration_minutes: number | null
}

interface WeekDay {
  key: number
  name: string
  hours: number
}

const weekdayNames = ['Sön', 'Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör']

function startOfLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function startOfLocalWeek(date: Date) {
  const day = date.getDay() === 0 ? 6 : date.getDay() - 1
  const start = startOfLocalDay(date)
  start.setDate(start.getDate() - day)
  return start
}

function endOfLocalWeek(date: Date) {
  const end = startOfLocalWeek(date)
  end.setDate(end.getDate() + 7)
  return end
}

function formatHours(hours: number) {
  return `${hours.toFixed(1).replace('.', ',')} h`
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat('sv-SE', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('sv-SE', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(value))
}

function getDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const earthRadius = 6371e3
  const p1 = (lat1 * Math.PI) / 180
  const p2 = (lat2 * Math.PI) / 180
  const deltaP = ((lat2 - lat1) * Math.PI) / 180
  const deltaL = ((lon2 - lon1) * Math.PI) / 180

  const a =
    Math.sin(deltaP / 2) * Math.sin(deltaP / 2) +
    Math.cos(p1) * Math.cos(p2) * Math.sin(deltaL / 2) * Math.sin(deltaL / 2)

  return earthRadius * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

export default function EmployeeDashboard() {
  const supabase = useMemo(() => createClient(), [])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [employee, setEmployee] = useState<Employee | null>(null)
  const [business, setBusiness] = useState<Business | null>(null)
  const [activeSession, setActiveSession] = useState<TimeSession | null>(null)
  const [recentSessions, setRecentSessions] = useState<TimeSession[]>([])
  const [weeklyData, setWeeklyData] = useState<WeekDay[]>([])
  const [todayHours, setTodayHours] = useState(0)
  const [weekHours, setWeekHours] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [currentDistance, setCurrentDistance] = useState<number | null>(null)
  const [locationError, setLocationError] = useState<string | null>(null)

  const workRadius = business?.work_radius_meters ?? 300
  const hasWorkLocation = business?.latitude != null && business?.longitude != null
  const inRange = hasWorkLocation && currentDistance != null ? currentDistance <= workRadius : null
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(
    'default'
  )

  const activeElapsedHours = useMemo(() => {
    if (!activeSession?.clock_in) return 0
    return Math.max(0, (now - new Date(activeSession.clock_in).getTime()) / 3600000)
  }, [activeSession, now])

  const activeSessionStartedToday = activeSession
    ? new Date(activeSession.clock_in) >= startOfLocalDay(new Date())
    : false

  const activeSessionStartedThisWeek = activeSession
    ? new Date(activeSession.clock_in) >= startOfLocalWeek(new Date())
    : false

  const displayTodayHours = todayHours + (activeSessionStartedToday ? activeElapsedHours : 0)
  const displayWeekHours = weekHours + (activeSessionStartedThisWeek ? activeElapsedHours : 0)

  const sendLocalNotification = useCallback(
    async (title: string, body: string) => {
      if (typeof window === 'undefined' || !('Notification' in window)) return

      if (Notification.permission !== 'granted') return

      const sw = await navigator.serviceWorker.getRegistration()

      if (sw) {
        await sw.showNotification(title, {
          body,
          icon: '/next.svg',
          badge: '/next.svg',
        })
        return
      }

      new Notification(title, {
        body,
        icon: '/next.svg',
      })
    },
    []
  )

  const gpsStatus = useMemo(() => {
    if (!hasWorkLocation) {
      return {
        label: 'Arbetsplatsens GPS är inte inställd',
        detail: 'Stämpling tillåts utan platskontroll.',
        variant: 'default' as const,
        icon: MapPin,
      }
    }

    if (locationError) {
      return {
        label: 'GPS ej tillgänglig',
        detail: locationError,
        variant: 'danger' as const,
        icon: XCircle,
      }
    }

    if (inRange === null) {
      return {
        label: 'Hämtar GPS-position',
        detail: 'Kontrollerar avstånd till arbetsplatsen.',
        variant: 'default' as const,
        icon: LocateFixed,
      }
    }

    if (inRange) {
      return {
        label: 'Inom arbetsområdet',
        detail: `${Math.round(currentDistance ?? 0)} m från arbetsplatsen.`,
        variant: 'success' as const,
        icon: CheckCircle2,
      }
    }

    return {
      label: 'Utanför arbetsområdet',
      detail: `${Math.round(currentDistance ?? 0)} m bort. Gräns: ${workRadius} m.`,
      variant: 'danger' as const,
      icon: XCircle,
    }
  }, [currentDistance, hasWorkLocation, inRange, locationError, workRadius])

  useEffect(() => {
    let cancelled = false

    const setupNotifications = async () => {
      if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) {
        return
      }

      if (Notification.permission === 'granted') {
        setNotificationPermission('granted')
      } else if (Notification.permission === 'denied') {
        setNotificationPermission('denied')
      } else {
        const prompted = window.localStorage.getItem('geotime-notification-prompted')
        if (!prompted) {
          const result = await Notification.requestPermission()
          if (cancelled) return
          window.localStorage.setItem('geotime-notification-prompted', 'true')
          setNotificationPermission(result)
        }
      }

      try {
        await navigator.serviceWorker.register('/sw.js')
      } catch {
        // Service worker registration is optional; app still works without it.
      }
    }

    setupNotifications()

    return () => {
      cancelled = true
    }
  }, [])

  const fetchDashboard = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user?.email) {
        window.location.replace('/login')
        return
      }

      const { data: emp } = await supabase
        .from('employees')
        .select('id, business_id, is_active, email')
        .eq('email', user.email)
        .single<Employee>()

      if (!emp) {
        setLoading(false)
        return
      }

      setEmployee(emp)

      const { data: bus } = await supabase
        .from('businesses')
        .select('name, latitude, longitude, work_radius_meters')
        .eq('id', emp.business_id)
        .single<Business>()

      setBusiness(bus ?? null)

      const { data: active } = await supabase
        .from('time_sessions')
        .select('id, clock_in, clock_out, duration_minutes')
        .eq('employee_id', emp.id)
        .is('clock_out', null)
        .maybeSingle<TimeSession>()

      setActiveSession(active ?? null)

      const { data: sessions } = await supabase
        .from('time_sessions')
        .select('id, clock_in, clock_out, duration_minutes')
        .eq('employee_id', emp.id)
        .not('clock_out', 'is', null)
        .order('clock_in', { ascending: false })
        .limit(5)

      setRecentSessions((sessions as TimeSession[]) ?? [])

      const todayStart = startOfLocalDay(new Date())
      const weekStart = startOfLocalWeek(new Date())
      const weekEnd = endOfLocalWeek(new Date())

      const { data: weekSessions } = await supabase
        .from('time_sessions')
        .select('clock_in, duration_minutes')
        .eq('employee_id', emp.id)
        .gte('clock_in', weekStart.toISOString())
        .lt('clock_in', weekEnd.toISOString())
        .not('duration_minutes', 'is', null)

      const dayTotals = weekdayNames.map((name, key) => ({ key, name, hours: 0 }))
      let todayTotalMinutes = 0
      let weekTotalMinutes = 0

      weekSessions?.forEach((session) => {
        const minutes = session.duration_minutes ?? 0
        const clockIn = new Date(session.clock_in)
        weekTotalMinutes += minutes
        dayTotals[clockIn.getDay()].hours += minutes / 60
        if (clockIn >= todayStart) todayTotalMinutes += minutes
      })

      setTodayHours(todayTotalMinutes / 60)
      setWeekHours(weekTotalMinutes / 60)
      setWeeklyData(
        dayTotals.map((day) => ({
          ...day,
          hours: Math.round(day.hours * 10) / 10,
        }))
      )
    } finally {
      setLoading(false)
    }
  }, [supabase])

  useEffect(() => {
    fetchDashboard()
    const dataInterval = window.setInterval(fetchDashboard, 60000)
    const clockInterval = window.setInterval(() => setNow(Date.now()), 15000)

    return () => {
      window.clearInterval(dataInterval)
      window.clearInterval(clockInterval)
    }
  }, [fetchDashboard])

  useEffect(() => {
    let watchId: number | null = null

    const startWatch = async () => {
      if (!hasWorkLocation) return

      if (!('geolocation' in navigator)) {
        setLocationError('Din webbläsare saknar stöd för GPS.')
        return
      }

      watchId = navigator.geolocation.watchPosition(
        (position) => {
          setLocationError(null)
          setCurrentDistance(
            getDistanceMeters(
              position.coords.latitude,
              position.coords.longitude,
              business.latitude as number,
              business.longitude as number
            )
          )
        },
        (error) => {
          const messages: Record<number, string> = {
            1: 'Tillåt platsdelning för att stämpla in.',
            2: 'Kunde inte läsa din GPS-position.',
            3: 'GPS-kontrollen tog för lång tid.',
          }
          setLocationError(messages[error.code] ?? 'Kunde inte läsa din GPS-position.')
        },
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 8000 }
      )
    }

    startWatch()

    return () => {
      if (watchId != null) navigator.geolocation.clearWatch(watchId)
    }
  }, [business?.latitude, business?.longitude, hasWorkLocation])

  const canClockIn = !hasWorkLocation || inRange === true

  const refreshDistanceBeforeClockIn = async () => {
    if (!hasWorkLocation) return true

    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
        })
      })

      const distance = getDistanceMeters(
        position.coords.latitude,
        position.coords.longitude,
        business.latitude as number,
        business.longitude as number
      )
      setCurrentDistance(distance)

      if (distance > workRadius) {
        setLocationError('Du är utanför arbetsområdet och kan inte stämpla in.')
        return false
      }

      setLocationError(null)
      return true
    } catch {
      setLocationError('Kunde inte bekräfta din GPS-position.')
      return false
    }
  }

  const handleClockIn = async () => {
    if (!employee) return

    setActionLoading(true)
    try {
      const locationAllowed = await refreshDistanceBeforeClockIn()
      if (!locationAllowed) return

      await supabase.from('time_sessions').insert({
        employee_id: employee.id,
        business_id: employee.business_id,
        clock_in: new Date().toISOString(),
      })

      await fetchDashboard()
      await sendLocalNotification(
        'GeoTime',
        `Du har stämplat in kl ${formatTime(new Date().toISOString())}.`
      )
    } finally {
      setActionLoading(false)
    }
  }

  const handleClockOut = async () => {
    if (!activeSession) return

    setActionLoading(true)
    try {
      const clockOut = new Date()
      const durationMinutes = Math.max(
        1,
        Math.round((clockOut.getTime() - new Date(activeSession.clock_in).getTime()) / 60000)
      )

      await supabase
        .from('time_sessions')
        .update({
          clock_out: clockOut.toISOString(),
          duration_minutes: durationMinutes,
        })
        .eq('id', activeSession.id)

      await fetchDashboard()
      await sendLocalNotification(
        'GeoTime',
        `Du har stämplat ut. Jobbade ${formatHours(durationMinutes / 60)}.`
      )
    } finally {
      setActionLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="text-center">
          <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
          <p className="text-slate-600">Laddar dashboard...</p>
        </div>
      </div>
    )
  }

  const GpsIcon = gpsStatus.icon

  return (
    <div className="mx-auto flex w-full max-w-5xl min-w-0 flex-col gap-4 text-slate-950 animate-fade-in sm:gap-6">
      <section className="min-w-0">
        <p className="text-sm font-medium text-emerald-700">{business?.name || 'GeoTime'}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-normal text-slate-950 sm:text-3xl">
          Min arbetsdag
        </h1>
        {notificationPermission === 'default' && (
          <p className="mt-2 text-sm text-slate-600">
            Aktivera notifieringar för att få bekräftelse när du stämplar in och ut.
          </p>
        )}
      </section>

      <Card id="clock" className="min-w-0 border-emerald-100 bg-white shadow-md">
        <CardContent className="flex flex-col gap-5 !p-4 sm:!p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-500">Nuvarande status</p>
              <div className="mt-2 flex items-center gap-3">
                <span
                  className={`h-3 w-3 shrink-0 rounded-full ${
                    activeSession ? 'animate-pulse bg-emerald-600' : 'bg-slate-300'
                  }`}
                />
                <span className="text-xl font-bold text-slate-950">
                  {activeSession ? 'Instämplad' : 'Utstämplad'}
                </span>
              </div>
              {activeSession && (
                <p className="mt-1 text-sm text-slate-600">
                  Sedan {formatTime(activeSession.clock_in)} idag
                </p>
              )}
            </div>
            <Badge variant={activeSession ? 'success' : 'default'}>
              {activeSession ? 'Aktiv session' : 'Ingen aktiv session'}
            </Badge>
          </div>

          <div
            className={`flex min-w-0 items-start gap-3 rounded-lg border px-4 py-3 ${
              gpsStatus.variant === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : gpsStatus.variant === 'danger'
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            <GpsIcon size={20} className="mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold">{gpsStatus.label}</p>
              <p className="mt-0.5 text-sm opacity-85">{gpsStatus.detail}</p>
            </div>
          </div>

          <Button
            type="button"
            size="lg"
            variant={activeSession ? 'danger' : 'primary'}
            className={`min-h-[64px] w-full text-lg font-bold ${
              activeSession ? '' : 'bg-emerald-600 text-white hover:bg-emerald-700'
            }`}
            onClick={activeSession ? handleClockOut : handleClockIn}
            isLoading={actionLoading}
            disabled={actionLoading || (!activeSession && !canClockIn)}
          >
            {activeSession ? 'Stämpla ut' : 'Stämpla in'}
          </Button>
        </CardContent>
      </Card>

      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard title="Idag" value={formatHours(displayTodayHours)} icon={<CalendarDays size={20} />} />
        <StatCard title="Den här veckan" value={formatHours(displayWeekHours)} icon={<Clock size={20} />} />
        <StatCard
          title="Pågående pass"
          value={activeSession ? formatHours(activeElapsedHours) : '0,0 h'}
          icon={<Timer size={20} />}
        />
      </div>

      <Card className="min-w-0 border-emerald-100 bg-white shadow-md">
        <CardHeader>
          <CardTitle>Veckosammanfattning</CardTitle>
          <CardDescription>Arbetade timmar per dag under den här veckan.</CardDescription>
        </CardHeader>
        <CardContent className="min-w-0">
          <div className="h-56 w-full min-w-0 sm:h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 12 }} />
                <YAxis stroke="#64748b" tick={{ fontSize: 12 }} width={34} />
                <Tooltip
                  cursor={{ fill: '#ecfdf5' }}
                  formatter={(value) => [formatHours(Number(value)), 'Timmar']}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #bbf7d0',
                    borderRadius: '8px',
                    color: '#0f172a',
                  }}
                />
                <Bar dataKey="hours" fill="#16a34a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card className="min-w-0 border-emerald-100 bg-white shadow-md">
        <CardHeader>
          <CardTitle>Senaste pass</CardTitle>
          <CardDescription>Dina fem senaste avslutade stämplingar.</CardDescription>
        </CardHeader>
        <CardContent>
          {recentSessions.length === 0 ? (
            <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              <Activity size={18} className="shrink-0 text-emerald-600" />
              Inga avslutade pass ännu.
            </div>
          ) : (
            <div className="flex min-w-0 flex-col gap-3">
              {recentSessions.map((session) => (
                <div
                  key={session.id}
                  className="flex min-w-0 flex-col gap-2 rounded-lg border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-950">{formatDate(session.clock_in)}</p>
                    <p className="text-sm text-slate-600">
                      {formatTime(session.clock_in)} - {session.clock_out ? formatTime(session.clock_out) : 'pågår'}
                    </p>
                  </div>
                  <p className="font-bold text-emerald-700 sm:text-right">
                    {formatHours((session.duration_minutes ?? 0) / 60)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

"use client"

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useTranslation } from '@/lib/i18n/client'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/Card'
import { StatCard } from '@/components/ui/StatCard'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { format, startOfWeek, endOfWeek, parseISO } from 'date-fns'
import { Clock, CalendarDays } from 'lucide-react'

export default function EmployeeDashboard() {
  const { t } = useTranslation()
  const supabase = createClient()
  const [loading, setLoading] = useState(true)
  const [employee, setEmployee] = useState<any>(null)
  const [business, setBusiness] = useState<any>(null)
  const [activeSession, setActiveSession] = useState<any>(null)
  const [recentSessions, setRecentSessions] = useState<any[]>([])
  const [weeklyData, setWeeklyData] = useState<any[]>([])
  const [todayHours, setTodayHours] = useState(0)
  const [weekHours, setWeekHours] = useState(0)
  const [monthHours, setMonthHours] = useState(0)
  const [estimatedEarnings, setEstimatedEarnings] = useState(0)

  // Geofencing & Simulation State
  const [simulateOn, setSimulateOn] = useState(false)
  const [simulatedPos, setSimulatedPos] = useState<{ lat: number, lng: number } | null>(null)
  const [currentPos, setCurrentPos] = useState<{ lat: number, lng: number } | null>(null)
  const [currentDistance, setCurrentDistance] = useState<number | null>(null)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [isLocationLoading, setIsLocationLoading] = useState(false)

  // Haversine formula to calculate distance in meters
  const getDistanceMeters = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371e3; // Earth radius in meters
    const p1 = lat1 * Math.PI / 180;
    const p2 = lat2 * Math.PI / 180;
    const dp = (lat2 - lat1) * Math.PI / 180;
    const dl = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(dp / 2) * Math.sin(dp / 2) +
            Math.cos(p1) * Math.cos(p2) *
            Math.sin(dl / 2) * Math.sin(dl / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  const fetchData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // 2. Get the employee record
      const { data: emp, error: empError } = await supabase
        .from('employees')
        .select('id, business_id, hourly_wage, is_active, email')
        .eq('email', user.email)
        .single();
        
      console.log('Employee:', emp, 'Error:', empError);

      if (!emp) {
        console.error('No employee record found for user:', user.email);
        setLoading(false);
        return; // We could redirect, but for now just return
      }
      setEmployee(emp)

      // business details (for geofence)
      const { data: bus, error: busError } = await supabase
        .from('businesses')
        .select('name, latitude, longitude, work_radius_meters')
        .eq('id', emp.business_id)
        .single()
      
      console.log('Business:', bus, 'Error:', busError);
      setBusiness(bus)

      // active session (clocked in?)
      const { data: active } = await supabase
        .from('time_sessions')
        .select('*')
        .eq('employee_id', emp.id)
        .is('clock_out', null)
        .single()
      setActiveSession(active || null)

      // 5. Get recent sessions
      const { data: recent } = await supabase
        .from('time_sessions')
        .select('*')
        .eq('employee_id', emp.id)
        .not('clock_out', 'is', null)
        .order('clock_in', { ascending: false })
        .limit(5)
      setRecentSessions(recent || [])

      // compute stats
      const now = new Date()
      const startDay = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      const startW = startOfWeek(now).toISOString()
      const endW = endOfWeek(now).toISOString()
      const startM = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
      const endM = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).toISOString()

      const fetchSum = async (start: string, end: string, label: string) => {
        const { data } = await supabase
          .from('time_sessions')
          .select('duration_minutes')
          .eq('employee_id', emp.id)
          .gte('clock_in', start)
          .lte('clock_in', end)
          .not('duration_minutes', 'is', null)
        
        console.log(`[Stats Debug - ${label}] Fetching for employee_id: ${emp.id}`);
        console.log(`[Stats Debug - ${label}] Range: ${start} to ${end}`);
        console.log(`[Stats Debug - ${label}] Results:`, data);
        
        const total = data?.reduce((acc, cur) => acc + (cur.duration_minutes ?? 0), 0) ?? 0
        return total / 60 // hours
      }

      const [todayMins, weekMins, monthMins] = await Promise.all([
        fetchSum(startDay.toISOString(), now.toISOString(), 'Today'),
        fetchSum(startW, endW, 'Week'),
        fetchSum(startM, endM, 'Month')
      ])

      setTodayHours(todayMins)
      setWeekHours(weekMins)
      setMonthHours(monthMins)
      setEstimatedEarnings((weekMins * (emp?.hourly_wage || 0)))

      // Weekly bar chart data
      const { data: weekSessions } = await supabase
        .from('time_sessions')
        .select('duration_minutes, clock_in')
        .eq('employee_id', emp.id)
        .gte('clock_in', startW)
        .lte('clock_in', endW)
        .not('duration_minutes', 'is', null)

      const dayMap: Record<string, number> = { Sun: 0, Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0 }
      weekSessions?.forEach(s => {
        const day = new Date(s.clock_in).toLocaleDateString('en-US', { weekday: 'short' })
        dayMap[day] = (dayMap[day] || 0) + s.duration_minutes / 60
      })
      const chart = Object.keys(dayMap).map(k => ({ name: k, hours: Math.round(dayMap[k] * 10) / 10 }))
      setWeeklyData(chart)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  // Auto-refresh every minute
  useEffect(() => {
    fetchData()
    const iv = setInterval(fetchData, 60000)
    return () => clearInterval(iv)
  }, [])

  // Continuous GPS Tracking
  useEffect(() => {
    // If simulation mode is active, use simulated position only
    if (simulateOn && simulatedPos) {
      setCurrentPos(simulatedPos);
      if (business?.latitude && business?.longitude) {
        setCurrentDistance(
          getDistanceMeters(
            simulatedPos.lat,
            simulatedPos.lng,
            business.latitude,
            business.longitude
          )
        );
      }
      return;
    }

    // Ensure the browser supports geolocation
    if (!('geolocation' in navigator)) {
      setLocationError('Geolocation not supported in this browser.');
      return;
    }

    let watchId: number;
    const startWatch = async () => {
      // Check permission if the Permissions API is available
      const permissionResult = (navigator.permissions && navigator.permissions.query)
        ? await navigator.permissions.query({ name: 'geolocation' } as any)
        : { state: 'granted' };

      if (permissionResult.state === 'denied') {
        setLocationError('Location permission denied. Please enable it in your browser settings.');
        return;
      }

      // Start watching position
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          setCurrentPos({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          if (business?.latitude && business?.longitude) {
            setCurrentDistance(
              getDistanceMeters(
                pos.coords.latitude,
                pos.coords.longitude,
                business.latitude,
                business.longitude
              )
            );
          }
        },
        (err) => {
          console.error('Watch position error:', err);
          if (err && typeof err === 'object' && 'code' in err) {
            const code = (err as any).code;
            const messageMap: Record<number, string> = {
              1: 'Permission denied. Please enable location services.',
              2: 'Position unavailable.',
              3: 'Timeout obtaining location.',
            };
            setLocationError(messageMap[code] ?? `Geolocation error (code ${code}).`);
          } else if (err && (err as any).message) {
            setLocationError((err as any).message);
          } else {
            setLocationError('Unable to obtain location.');
          }
        },
        { enableHighAccuracy: true, maximumAge: 10000, timeout: 5000 }
      );
    };

    startWatch();

    // Cleanup on unmount or when dependencies change
    return () => {
      if (watchId !== undefined) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [simulateOn, simulatedPos, business]);

  const handleClockIn = async (bypassGps = false) => {
    if (!employee?.business_id) return
    setLocationError(null)

    if (!bypassGps) {
      setIsLocationLoading(true)
      
      const checkDistance = (userLat: number, userLng: number) => {
        if (!business?.latitude || !business?.longitude) return true; // Fallback if no business location
        const radius = business.work_radius_meters || 300;
        const dist = getDistanceMeters(userLat, userLng, business.latitude, business.longitude);
        setCurrentDistance(dist);
        
        if (simulateOn) {
          console.log(`[GPS] Simulating position: (${userLat}, ${userLng}) - Distance: ${dist.toFixed(0)}m`);
        } else {
          console.log(`[GPS] Real position: (${userLat}, ${userLng}) - Distance: ${dist.toFixed(0)}m`);
        }

        if (dist > radius) {
          setLocationError(t('employee.devTools.statusDenied') || 'Too far to clock in');
          return false;
        }
        return true;
      }

      let isAllowed = false;

      if (simulateOn && simulatedPos) {
        isAllowed = checkDistance(simulatedPos.lat, simulatedPos.lng);
      } else {
        try {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 10000, enableHighAccuracy: true });
          });
          isAllowed = checkDistance(pos.coords.latitude, pos.coords.longitude);
        } catch (e) {
          setLocationError('Could not get your location. Please ensure location services are enabled.');
          setIsLocationLoading(false);
          return;
        }
      }

      setIsLocationLoading(false);
      if (!isAllowed) return;
    }

    await supabase.from('time_sessions').insert({
      employee_id: employee.id, // Using the loaded employee id
      business_id: employee.business_id,
      clock_in: new Date().toISOString()
    })
    fetchData()
  }

  const handleClockOut = async (bypassGps = false) => {
    if (!activeSession) return
    // Geofencing out is generally not strict, but we use the bypassGps flag for symmetry with Dev Tools
    await supabase.from('time_sessions').update({ clock_out: new Date().toISOString() }).eq('id', activeSession.id)
    fetchData()
  }

  const forceClockIn = async () => {
    if (!employee) return;
    const { data: existing } = await supabase
      .from('time_sessions')
      .select('id')
      .eq('employee_id', employee.id)
      .is('clock_out', null)
      .single();

    if (existing) {
      alert('Already clocked in!');
      return;
    }

    const { error } = await supabase
      .from('time_sessions')
      .insert({
        employee_id: employee.id,
        business_id: employee.business_id,
        clock_in: new Date().toISOString(),
      });

    if (error) {
      console.error('Force clock in error:', error);
      alert('Error: ' + error.message);
    } else {
      console.log('Force clocked in successfully');
      window.location.reload();
    }
  };

  const forceClockOut = async () => {
    if (!employee) return;
    const { data: existing } = await supabase
      .from('time_sessions')
      .select('id')
      .eq('employee_id', employee.id)
      .is('clock_out', null)
      .single();

    if (!existing) {
      alert('Not clocked in!');
      return;
    }

    const { error } = await supabase
      .from('time_sessions')
      .update({ clock_out: new Date().toISOString() })
      .eq('id', existing.id);

    if (error) {
      console.error('Force clock out error:', error);
      alert('Error: ' + error.message);
    } else {
      console.log('Force clocked out successfully');
      window.location.reload();
    }
  };

  if (loading) return <div className="text-[var(--text-primary)] animate-pulse">{t('common.loading')}</div>

  return (
    <div className="flex flex-col gap-8 animate-fade-in pb-12">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">{t('employee.dashboard.title')}</h1>
        <Badge variant={activeSession ? 'success' : 'default'}>{activeSession ? t('employee.status.clockedIn') : t('employee.status.clockedOut')}</Badge>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard title={t('employee.stats.today')} value={`${todayHours.toFixed(1)}h`} icon={<CalendarDays size={20} />} />
        <StatCard title={t('employee.stats.week')} value={`${weekHours.toFixed(1)}h`} icon={<Clock size={20} />} />
        <StatCard title={t('employee.stats.month')} value={`${monthHours.toFixed(1)}h`} icon={<CalendarDays size={20} />} />
        <StatCard title={t('employee.stats.estimated')} value={`${estimatedEarnings.toFixed(0)} kr`} icon={<Clock size={20} />} />
      </div>

      <Card className="h-64 shadow-md">
        <CardHeader>
          <CardTitle>{t('employee.dashboard.weeklyChart')}</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weeklyData}>
              <XAxis dataKey="name" stroke="var(--text-secondary)" />
              <YAxis stroke="var(--text-secondary)" />
              <Tooltip 
                cursor={{ fill: 'var(--bg-secondary)' }}
                contentStyle={{ backgroundColor: 'var(--bg-color)', border: '1px solid var(--border-color)', borderRadius: '8px', color: 'var(--text-primary)' }}
              />
              <Bar dataKey="hours" fill="var(--accent-primary)" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {recentSessions.length > 0 && (
        <Card className="shadow-md">
          <CardHeader>
            <CardTitle>Recent Sessions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-3">
              {recentSessions.map(session => (
                <div key={session.id} className="flex justify-between items-center p-3 border border-[var(--border-color)] rounded-md">
                  <div>
                    <p className="font-medium">{format(parseISO(session.clock_in), 'MMM d, yyyy')}</p>
                    <p className="text-sm text-[var(--text-secondary)]">
                      {format(parseISO(session.clock_in), 'HH:mm')} - {session.clock_out ? format(parseISO(session.clock_out), 'HH:mm') : 'Ongoing'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">{session.duration_minutes ? (session.duration_minutes / 60).toFixed(1) + 'h' : '-'}</p>
                    {session.earnings && <p className="text-sm text-[var(--text-secondary)]">{session.earnings.toFixed(0)} kr</p>}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="shadow-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <div className={`w-3 h-3 rounded-full ${activeSession ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}></div>
            GPS Status & Tracking
          </CardTitle>
          <CardDescription>Your current tracking status and manual controls.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-4">
            {currentPos && business?.latitude && business?.longitude && currentDistance !== null && (
              <div className="bg-[var(--bg-secondary)] border border-[var(--border-color)] p-4 rounded-lg text-sm space-y-2">
                <p>📍 {t('employee.gps.yourPosition') || 'Din position'}: {currentPos.lat.toFixed(5)}, {currentPos.lng.toFixed(5)}</p>
                <p>🏢 {t('employee.gps.businessPosition') || 'Företagets position'}: {business.latitude.toFixed(5)}, {business.longitude.toFixed(5)}</p>
                <p>📏 {t('employee.gps.distance') || 'Avstånd'}: {currentDistance.toFixed(0)}m</p>
                <p>🎯 {t('employee.gps.radius') || 'Radie'}: {business.work_radius_meters || 300}m</p>
                <p className="font-semibold pt-1">
                  {currentDistance <= (business.work_radius_meters || 300) 
                    ? <span className="text-[var(--success)]">✅ {t('employee.gps.inRange') || 'Du är på plats'}</span> 
                    : <span className="text-[var(--danger)]">❌ {t('employee.gps.outOfRange') || 'Du är för långt bort'}</span>}
                </p>
              </div>
            )}
            <div className="flex gap-4">
              {activeSession ? (
                <Button variant="danger" onClick={() => handleClockOut()} isLoading={isLocationLoading}>{t('employee.actions.clockOut')}</Button>
              ) : (
                <Button variant="primary" onClick={() => handleClockIn()} isLoading={isLocationLoading}>{t('employee.actions.clockIn')}</Button>
              )}
            </div>
            {locationError && <p className="text-[var(--danger)] text-sm font-medium">{locationError}</p>}
          </div>
        </CardContent>
      </Card>

      {/* Dev Tools Panel */}
      {process.env.NODE_ENV === 'development' && (
        <Card className="border-2 border-dashed border-[var(--accent-primary)] mt-8">
          <CardHeader>
            <CardTitle className="text-[var(--accent-primary)]">{t('employee.devTools.title') || '🛠 Dev Tools'}</CardTitle>
            <CardDescription>Simulate GPS location for testing (Development Only)</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input 
                  type="checkbox" 
                  checked={simulateOn} 
                  onChange={(e) => {
                    setSimulateOn(e.target.checked);
                    if (!e.target.checked) setSimulatedPos(null);
                  }}
                  className="rounded text-[var(--accent-primary)] focus:ring-[var(--accent-primary)]"
                />
                {t('employee.devTools.simulateLocation') || 'Simulate location'}
              </label>
            </div>

            {simulateOn && business && (
              <div className="flex gap-2">
                <Button 
                  size="sm" 
                  variant="secondary" 
                  onClick={() => setSimulatedPos({ lat: business.latitude, lng: business.longitude })}
                >
                  {t('employee.devTools.simulateAtWork') || 'Simulate at work'}
                </Button>
                <Button 
                  size="sm" 
                  variant="secondary" 
                  onClick={() => setSimulatedPos({ lat: business.latitude + 0.005, lng: business.longitude + 0.005 })}
                >
                  {t('employee.devTools.simulateAway') || 'Simulate away (500m+)'}
                </Button>
              </div>
            )}

            <div className="text-sm text-[var(--text-secondary)]">
              {currentDistance !== null ? (
                <span>{t('employee.devTools.distance') || 'Distance'}: <strong>{currentDistance.toFixed(0)}m</strong></span>
              ) : (
                <span>No distance calculated yet.</span>
              )}
            </div>

            <hr className="border-[var(--border-color)] my-2" />
            
            <div className="flex gap-2">
              <Button size="sm" variant="primary" onClick={forceClockIn} disabled={!!activeSession}>
                {t('employee.devTools.forceClockIn') || 'Force Clock In'}
              </Button>
              <Button size="sm" variant="secondary" onClick={forceClockOut} disabled={!activeSession} className="border-[var(--accent-primary)] text-[var(--accent-primary)] hover:bg-[var(--accent-light)]">
                {t('employee.devTools.forceClockOut') || 'Force Clock Out'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

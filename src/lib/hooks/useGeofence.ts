import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { differenceInMeters } from '@/lib/utilities/distance'

export function useGeofence(business: { id: string; latitude: number; longitude: number; work_radius_meters: number }, employeeId: string) {
  const supabase = createClient()
  const [isInside, setIsInside] = useState(false)

  useEffect(() => {
    if (!('geolocation' in navigator)) return
    const watchId = navigator.geolocation.watchPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords
        const distance = differenceInMeters(
          latitude,
          longitude,
          business.latitude,
          business.longitude
        )
        const nowInside = distance <= business.work_radius_meters
        if (nowInside !== isInside) {
          setIsInside(nowInside)
          if (nowInside) {
            // Clock in
            await supabase.from('time_sessions').insert({
              employee_id: employeeId,
              business_id: business.id,
              clock_in: new Date().toISOString()
            })
          } else {
            // Clock out active session
            const { data: active } = await supabase
              .from('time_sessions')
              .select('id')
              .eq('employee_id', employeeId)
              .is('clock_out', null)
              .single()
            if (active?.id) {
              await supabase.from('time_sessions').update({ clock_out: new Date().toISOString() }).eq('id', active.id)
            }
          }
        }
      },
      (err) => console.error('Geolocation error', err),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    )
    return () => {
      navigator.geolocation.clearWatch(watchId)
    }
  }, [business, employeeId, isInside])

  return { isInside }
}

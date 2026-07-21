"use client"

import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { CheckCircle2, MapPin, LocateFixed } from 'lucide-react'

type BusinessRow = {
  id: string
  name: string
  address: string | null
  latitude: number | null
  longitude: number | null
  work_radius_meters: number | null
}

export default function DashboardSettingsPage() {
  const supabase = useMemo(() => createClient(), [])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [geocoding, setGeocoding] = useState(false)
  const [saved, setSaved] = useState(false)
  const [businessId, setBusinessId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [lat, setLat] = useState('')
  const [lng, setLng] = useState('')
  const [radius, setRadius] = useState(300)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  useEffect(() => {
    const loadBusiness = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()

        if (!user) {
          window.location.replace('/login')
          return
        }

        const { data: profile } = await supabase
          .from('profiles')
          .select('business_id')
          .eq('id', user.id)
          .single()

        if (!profile?.business_id) {
          setError('Kunde inte hitta ditt företag.')
          return
        }

        setBusinessId(profile.business_id)

        const { data: business } = await supabase
          .from('businesses')
          .select('id, name, address, latitude, longitude, work_radius_meters')
          .eq('id', profile.business_id)
          .single<BusinessRow>()

        if (business) {
          setName(business.name ?? '')
          setAddress(business.address ?? '')
          setLat(business.latitude != null ? String(business.latitude) : '')
          setLng(business.longitude != null ? String(business.longitude) : '')
          setRadius(business.work_radius_meters ?? 300)
        }
      } finally {
        setLoading(false)
      }
    }

    loadBusiness()
  }, [supabase])

  const showSuccess = (message: string) => {
    setSuccess(message)
    setSaved(true)
    window.setTimeout(() => setSuccess(null), 2200)
    window.setTimeout(() => setSaved(false), 2200)
  }

  const handleGeocode = async () => {
    if (!address.trim()) {
      setError('Fyll i en adress först.')
      return
    }

    setGeocoding(true)
    setError(null)
    setSuccess(null)

    try {
      const queryUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=se&addressdetails=1&accept-language=sv&q=${encodeURIComponent(address.trim())}`
      const response = await fetch(queryUrl, {
        headers: { Accept: 'application/json' },
      })

      if (!response.ok) throw new Error('Kunde inte slå upp adressen.')

      const results = (await response.json()) as Array<{ lat: string; lon: string }>

      if (!results.length) {
        setError('Kunde inte hitta adressen. Försök med en mer exakt adress.')
        return
      }

      setLat(results[0].lat)
      setLng(results[0].lon)
      showSuccess('Platsen hittades.')
    } catch {
      setError('Geokodningen misslyckades.')
    } finally {
      setGeocoding(false)
    }
  }

  const handleSave = async () => {
    if (!businessId) return

    setSaving(true)
    setError(null)
    setSuccess(null)

    try {
      const { error: updateError } = await supabase
        .from('businesses')
        .update({
          name: name.trim(),
          address: address.trim(),
          latitude: lat ? parseFloat(lat) : null,
          longitude: lng ? parseFloat(lng) : null,
          work_radius_meters: radius,
        })
        .eq('id', businessId)

      if (updateError) throw updateError

      showSuccess('Företagets plats sparades.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kunde inte spara platsen.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <div className="text-center">
          <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-[var(--accent-primary)] border-t-transparent" />
          <p className="text-[var(--text-secondary)]">Laddar platsinställningar...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-4 animate-fade-in sm:gap-6">
      <section>
        <h1 className="text-2xl font-bold text-[var(--text-primary)]">Företagets plats</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Ange adress och koordinater så att instämplingar kan kontrolleras mot rätt arbetsplats.
        </p>
      </section>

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

      <Card className="border-emerald-100 bg-white shadow-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LocateFixed size={18} className="text-emerald-600" />
            Geofence
          </CardTitle>
          <CardDescription>Det här är platsen som används i dashboardens GPS-kontroll.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Input
            label="Företagsnamn"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="GeoTime AB"
            className="min-h-[44px] border-emerald-200 bg-white text-base text-slate-900 placeholder:text-slate-400"
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Input
                label="Adress"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Storgatan 1, Stockholm"
                className="min-h-[44px] border-emerald-200 bg-white text-base text-slate-900 placeholder:text-slate-400"
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              className="min-h-[44px] w-full shrink-0 border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 sm:w-auto"
              onClick={handleGeocode}
              isLoading={geocoding}
              disabled={geocoding}
            >
              <MapPin size={16} />
              Geokoda adress
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Latitud"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              placeholder="59.3293"
              className="min-h-[44px] border-emerald-200 bg-white text-base text-slate-900 placeholder:text-slate-400"
            />
            <Input
              label="Longitud"
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              placeholder="18.0686"
              className="min-h-[44px] border-emerald-200 bg-white text-base text-slate-900 placeholder:text-slate-400"
            />
          </div>

          {lat && lng ? (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
              <CheckCircle2 size={16} />
              Plats hittad och redo att användas.
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              Ingen koordinat är satt ännu.
            </div>
          )}

          <div className="flex flex-col gap-2">
            <label className="flex items-center justify-between text-sm font-medium text-[var(--text-secondary)]">
              <span>Radie för instämpling</span>
              <span className="font-bold text-[var(--text-primary)]">{radius} m</span>
            </label>
            <input
              type="range"
              min={50}
              max={1000}
              step={10}
              value={radius}
              onChange={(e) => setRadius(parseInt(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg accent-[var(--accent-primary)]"
            />
          </div>

          <Button
            type="button"
            onClick={handleSave}
            isLoading={saving}
            disabled={saving}
            className="min-h-[48px] w-full bg-emerald-600 text-base text-white hover:bg-emerald-700"
          >
            {saved ? 'Sparad' : 'Spara plats'}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

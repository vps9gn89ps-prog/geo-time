"use client"

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useTranslation } from '@/lib/i18n/client'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { CheckCircle2, AlertTriangle } from 'lucide-react'
import { useRouter } from 'next/navigation'

export default function SettingsPage() {
  const { t, locale, setLocale } = useTranslation()
  const router = useRouter()
  const supabase = createClient()
  
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [businessId, setBusinessId] = useState<string | null>(null)
  
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [radius, setRadius] = useState(300)
  const [lat, setLat] = useState<number | null>(null)
  const [lng, setLng] = useState<number | null>(null)
  const [isGeocoding, setIsGeocoding] = useState(false)

  useEffect(() => {
    const fetchSettings = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data: profile } = await supabase.from('profiles').select('business_id, language').eq('id', user.id).single()
      if (!profile?.business_id) return
      setBusinessId(profile.business_id)

      const { data: bData } = await supabase.from('businesses').select('*').eq('id', profile.business_id).single()
      if (bData) {
        setName(bData.name)
        setAddress(bData.address)
        setRadius(bData.work_radius_meters)
        setLat(bData.latitude)
        setLng(bData.longitude)
      }
      setLoading(false)
    }
    fetchSettings()
  }, [])

  const handleGeocode = async (addressQuery: string) => {
    setIsGeocoding(true)
    try {
      let queryUrl = ''
      const parts = addressQuery.split(',')
      if (parts.length >= 2) {
        const street = parts[0].trim()
        const city = parts[1].trim()
        queryUrl = `https://nominatim.openstreetmap.org/search?format=json&street=${encodeURIComponent(street)}&city=${encodeURIComponent(city)}&country=Sweden&countrycodes=se&addressdetails=1`
      } else {
        queryUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(addressQuery)}&countrycodes=se&addressdetails=1`
      }
      const res = await fetch(queryUrl)
      const data = await res.json()
      
      console.log('Geocoding results:', data)

      if (data && data.length > 0) {
        const best = data.reduce((max: any, obj: any) => (obj.importance > max.importance ? obj : max), data[0])
        setLat(parseFloat(best.lat))
        setLng(parseFloat(best.lon))
      }
    } catch (e) {
      console.error('Geocoding error:', e)
    } finally {
      setIsGeocoding(false)
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!businessId) return
    setSaving(true)

    try {
      await supabase.from('businesses').update({
        name,
        address,
        work_radius_meters: radius,
        latitude: lat,
        longitude: lng
      }).eq('id', businessId)

      // Also update language preference in profile
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        await supabase.from('profiles').update({ language: locale }).eq('id', user.id)
      }

      router.refresh()
    } catch (err) {
      console.error(err)
    } finally {
      setSaving(false)
    }
  }

  const handleCancelSub = async () => {
    if (confirm(t('admin.settings.cancelSubConfirm'))) {
      // Typically call a server action here to cancel via Stripe
      alert("This would trigger the Stripe Cancellation API via a server action.")
    }
  }

  if (loading) return <div className="text-white animate-pulse">{t('common.loading')}</div>

  return (
    <div className="flex flex-col gap-8 animate-fade-in max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-white mb-2">{t('admin.settings.title')}</h1>
        <p className="text-[var(--text-secondary)]">{t('admin.settings.subtitle')}</p>
      </div>

      <Card variant="glass">
        <CardContent className="pt-6">
          <form onSubmit={handleSave} className="flex flex-col gap-6">
            <Input
              label={t('admin.settings.businessName')}
              value={name}
              onChange={e => setName(e.target.value)}
              required
            />
            
            <div className="flex flex-col gap-2">
              <Input
                label={t('admin.settings.address')}
                value={address}
                onChange={e => {
                  setAddress(e.target.value)
                  setLat(null)
                  setLng(null)
                }}
                required
              />
              <div className="flex justify-between items-center text-sm">
                {lat && lng ? (
                  <span className="text-[var(--success)] flex items-center gap-1"><CheckCircle2 size={14}/> {t('admin.settings.verified')} (Lat: {lat.toFixed(4)}, Lng: {lng.toFixed(4)})</span>
                ) : (
                  <span className="text-[var(--warning)]">{t('admin.settings.notVerified')}</span>
                )}
                <Button type="button" variant="ghost" size="sm" onClick={() => handleGeocode(address)} disabled={!address || isGeocoding}>
                  {isGeocoding ? t('common.loading') : t('admin.settings.verifyAddress')}
                </Button>
              </div>

              {lat !== null && lng !== null && (
                <div className="grid grid-cols-2 gap-4 mt-2">
                  <Input 
                    label="Latitude" 
                    type="number" 
                    step="any"
                    value={lat.toString()} 
                    onChange={e => setLat(parseFloat(e.target.value))} 
                  />
                  <Input 
                    label="Longitude" 
                    type="number" 
                    step="any"
                    value={lng.toString()} 
                    onChange={e => setLng(parseFloat(e.target.value))} 
                  />
                  <p className="text-xs text-[var(--text-secondary)] col-span-2">
                    {t('admin.settings.coordinateHelper') || 'If the coordinates are inaccurate, you can adjust them manually.'}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 mb-2">
              <label className="text-[0.875rem] font-medium text-[var(--text-secondary)] flex justify-between">
                <span>{t('admin.settings.radius')}</span>
                <span className="text-white font-bold">{radius} m</span>
              </label>
              <input 
                type="range" 
                min="50" max="1000" step="10" 
                value={radius} 
                onChange={(e) => setRadius(parseInt(e.target.value))} 
                className="w-full h-2 bg-[var(--border-color)] rounded-lg appearance-none cursor-pointer accent-indigo-500"
              />
              <p className="text-xs text-[var(--text-secondary)]">{t('admin.settings.radiusNote')}</p>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-[0.875rem] font-medium text-[var(--text-secondary)]">
                {t('admin.settings.language')}
              </label>
              <div className="flex bg-[var(--bg-secondary)] p-1 rounded-lg border border-[var(--border-color)] w-fit">
                <button
                  type="button"
                  onClick={() => setLocale('sv')}
                  className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${locale === 'sv' ? 'bg-[var(--accent-primary)] text-white' : 'text-[var(--text-secondary)] hover:text-white'}`}
                >
                  Svenska
                </button>
                <button
                  type="button"
                  onClick={() => setLocale('en')}
                  className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${locale === 'en' ? 'bg-[var(--accent-primary)] text-white' : 'text-[var(--text-secondary)] hover:text-white'}`}
                >
                  English
                </button>
              </div>
            </div>

            <hr className="border-[var(--border-color)] my-2" />
            <Button type="submit" isLoading={saving} disabled={isGeocoding || lat === null}>
              {t('common.save')}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card variant="glass" className="border-[var(--danger)] bg-[var(--danger)]/5">
        <CardHeader>
          <CardTitle className="text-[var(--danger)] flex items-center gap-2">
            <AlertTriangle size={20} />
            {t('admin.settings.dangerZone')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Button variant="danger" onClick={handleCancelSub}>
            {t('admin.settings.cancelSub')}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

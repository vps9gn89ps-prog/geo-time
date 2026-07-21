"use client"

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useTranslation } from '@/lib/i18n/client'
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { CheckCircle2 } from 'lucide-react'

type SaveSection = 'business' | 'geofence' | 'workHours' | 'language' | null

export default function SettingsPage() {
  const { t, locale, setLocale } = useTranslation()
  const supabase = createClient()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState<SaveSection>(null)
  const [saved, setSaved] = useState<SaveSection>(null)
  const [businessId, setBusinessId] = useState<string | null>(null)
  const [userId, setUserId] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [contactEmail, setContactEmail] = useState('')

  const [lat, setLat] = useState('')
  const [lng, setLng] = useState('')
  const [radius, setRadius] = useState(300)
  const [isGeocoding, setIsGeocoding] = useState(false)

  const [workStartTime, setWorkStartTime] = useState('08:00')
  const [workEndTime, setWorkEndTime] = useState('17:00')
  const [breakDuration, setBreakDuration] = useState(30)

  useEffect(() => {
    const fetchSettings = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      setUserId(user.id)

      const { data: profile } = await supabase
        .from('profiles')
        .select('business_id, language')
        .eq('id', user.id)
        .single()

      if (!profile?.business_id) return
      setBusinessId(profile.business_id)

      if (profile.language === 'sv' || profile.language === 'en') {
        setLocale(profile.language)
      }

      const { data: bData } = await supabase
        .from('businesses')
        .select('*')
        .eq('id', profile.business_id)
        .single()

      if (bData) {
        setName(bData.name || '')
        setAddress(bData.address || '')
        setContactPhone(bData.contact_phone || '')
        setContactEmail(bData.contact_email || '')
        setRadius(bData.work_radius_meters ?? 300)
        setLat(bData.latitude != null ? String(bData.latitude) : '')
        setLng(bData.longitude != null ? String(bData.longitude) : '')
        setWorkStartTime(bData.work_start_time || '08:00')
        setWorkEndTime(bData.work_end_time || '17:00')
        setBreakDuration(bData.break_duration ?? 30)
      }

      setLoading(false)
    }

    fetchSettings()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const showSaved = (section: SaveSection) => {
    setSaved(section)
    setTimeout(() => setSaved(null), 2000)
  }

  const handleGeocode = async () => {
    if (!address.trim()) return
    setIsGeocoding(true)
    try {
      const parts = address.split(',')
      const queryUrl =
        parts.length >= 2
          ? `https://nominatim.openstreetmap.org/search?format=json&street=${encodeURIComponent(parts[0].trim())}&city=${encodeURIComponent(parts[1].trim())}&country=Sweden&countrycodes=se`
          : `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&countrycodes=se`

      const res = await fetch(queryUrl)
      const data = await res.json()
      if (data?.length > 0) {
        const best = data.reduce(
          (max: { importance: number }, obj: { importance: number }) =>
            obj.importance > max.importance ? obj : max,
          data[0]
        )
        setLat(String(parseFloat(best.lat)))
        setLng(String(parseFloat(best.lon)))
      }
    } catch {
      // silent
    } finally {
      setIsGeocoding(false)
    }
  }

  const saveBusiness = async () => {
    if (!businessId) return
    setSaving('business')
    try {
      await supabase.from('businesses').update({
        name,
        address,
        contact_phone: contactPhone,
        contact_email: contactEmail,
      }).eq('id', businessId)
      showSaved('business')
    } finally {
      setSaving(null)
    }
  }

  const saveGeofence = async () => {
    if (!businessId) return
    setSaving('geofence')
    try {
      await supabase.from('businesses').update({
        latitude: lat ? parseFloat(lat) : null,
        longitude: lng ? parseFloat(lng) : null,
        work_radius_meters: radius,
      }).eq('id', businessId)
      showSaved('geofence')
    } finally {
      setSaving(null)
    }
  }

  const saveWorkHours = async () => {
    if (!businessId) return
    setSaving('workHours')
    try {
      await supabase.from('businesses').update({
        work_start_time: workStartTime,
        work_end_time: workEndTime,
        break_duration: breakDuration,
      }).eq('id', businessId)
      showSaved('workHours')
    } finally {
      setSaving(null)
    }
  }

  const saveLanguage = async () => {
    if (!userId) return
    setSaving('language')
    try {
      await supabase.from('profiles').update({ language: locale }).eq('id', userId)
      showSaved('language')
    } finally {
      setSaving(null)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-[var(--accent-primary)] border-t-transparent" />
          <p className="text-[var(--text-secondary)]">{t('common.loading')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-4 animate-fade-in sm:gap-6">
      <div>
        <h1 className="text-xl font-bold text-[var(--text-primary)] sm:text-2xl">{t('admin.settings.title')}</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)] sm:text-base">{t('admin.settings.subtitle')}</p>
      </div>

      {/* 1. Business details */}
      <Card className="min-w-0 shadow-md">
        <CardHeader>
          <CardTitle>{t('admin.settings.sections.businessDetails')}</CardTitle>
          <CardDescription>{t('admin.settings.sections.businessDetailsDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Input label={t('admin.settings.businessName')} value={name} onChange={(e) => setName(e.target.value)} required />
          <Input label={t('admin.settings.address')} value={address} onChange={(e) => setAddress(e.target.value)} required />
          <Input label={t('admin.settings.phone')} type="tel" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
          <Input label={t('admin.settings.contactEmail')} type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Button onClick={saveBusiness} isLoading={saving === 'business'} className="min-h-[44px] w-full sm:w-auto">
              {saved === 'business' ? t('admin.settings.saved') : t('common.save')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 2. Geofence */}
      <Card className="min-w-0 shadow-md">
        <CardHeader>
          <CardTitle>{t('admin.settings.sections.geofence')}</CardTitle>
          <CardDescription>{t('admin.settings.sections.geofenceDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Input
                label={t('admin.settings.address')}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
            <Button type="button" variant="secondary" onClick={handleGeocode} disabled={!address || isGeocoding} className="min-h-[44px] w-full shrink-0 sm:w-auto">
              {isGeocoding ? t('common.loading') : t('admin.settings.verifyAddress')}
            </Button>
          </div>

          {lat && lng ? (
            <span className="flex items-center gap-1 text-sm text-[var(--success)]">
              <CheckCircle2 size={14} /> {t('admin.settings.verified')}
            </span>
          ) : (
            <span className="text-sm text-[var(--warning)]">{t('admin.settings.notVerified')}</span>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label={t('admin.settings.latitude')} type="number" step="any" value={lat} onChange={(e) => setLat(e.target.value)} />
            <Input label={t('admin.settings.longitude')} type="number" step="any" value={lng} onChange={(e) => setLng(e.target.value)} />
          </div>
          <p className="text-xs text-[var(--text-secondary)]">{t('admin.settings.coordinateHelper')}</p>

          <div className="flex flex-col gap-2">
            <label className="flex justify-between text-sm font-medium text-[var(--text-secondary)]">
              <span>{t('admin.settings.radius')}</span>
              <span className="font-bold text-[var(--text-primary)]">{radius} m</span>
            </label>
            <input
              type="range"
              min={50}
              max={500}
              step={10}
              value={radius}
              onChange={(e) => setRadius(parseInt(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg accent-[var(--accent-primary)]"
            />
            <p className="text-xs text-[var(--text-secondary)]">{t('admin.settings.radiusNote')}</p>
          </div>

          <Button onClick={saveGeofence} isLoading={saving === 'geofence'} className="min-h-[44px] w-full sm:w-auto">
            {saved === 'geofence' ? t('admin.settings.saved') : t('common.save')}
          </Button>
        </CardContent>
      </Card>

      {/* 3. Work hours */}
      <Card className="min-w-0 shadow-md">
        <CardHeader>
          <CardTitle>{t('admin.settings.sections.workHours')}</CardTitle>
          <CardDescription>{t('admin.settings.sections.workHoursDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Input label={t('admin.settings.workStartTime')} type="time" value={workStartTime} onChange={(e) => setWorkStartTime(e.target.value)} />
          <Input label={t('admin.settings.workEndTime')} type="time" value={workEndTime} onChange={(e) => setWorkEndTime(e.target.value)} />
          <Input
            label={t('admin.settings.breakDuration')}
            type="number"
            value={breakDuration.toString()}
            onChange={(e) => setBreakDuration(parseInt(e.target.value) || 0)}
            min={0}
            max={120}
          />
          <Button onClick={saveWorkHours} isLoading={saving === 'workHours'} className="min-h-[44px] w-full sm:w-auto">
            {saved === 'workHours' ? t('admin.settings.saved') : t('common.save')}
          </Button>
        </CardContent>
      </Card>

      {/* 4. Language */}
      <Card className="min-w-0 shadow-md">
        <CardHeader>
          <CardTitle>{t('admin.settings.sections.language')}</CardTitle>
          <CardDescription>{t('admin.settings.sections.languageDesc')}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-1">
            <button
              type="button"
              onClick={() => setLocale('sv')}
              className={`min-h-[44px] flex-1 rounded-md text-sm font-medium transition-all ${
                locale === 'sv' ? 'bg-[var(--accent-primary)] text-white' : 'text-[var(--text-secondary)]'
              }`}
            >
              {t('admin.settings.languageSv')}
            </button>
            <button
              type="button"
              onClick={() => setLocale('en')}
              className={`min-h-[44px] flex-1 rounded-md text-sm font-medium transition-all ${
                locale === 'en' ? 'bg-[var(--accent-primary)] text-white' : 'text-[var(--text-secondary)]'
              }`}
            >
              {t('admin.settings.languageEn')}
            </button>
          </div>
          <Button onClick={saveLanguage} isLoading={saving === 'language'} className="min-h-[44px] w-full sm:w-auto">
            {saved === 'language' ? t('admin.settings.saved') : t('common.save')}
          </Button>
        </CardContent>
      </Card>

      {/* 5. Billing — info only */}
      <Card className="min-w-0 shadow-md">
        <CardHeader>
          <CardTitle>{t('admin.settings.sections.billing')}</CardTitle>
          <CardDescription>{t('admin.settings.sections.billingDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="font-medium text-[var(--text-primary)]">{t('admin.settings.billingStatus')}</p>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">{t('admin.settings.billingInfo')}</p>
        </CardContent>
      </Card>
    </div>
  )
}

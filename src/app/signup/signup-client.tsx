'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Building2, MapPin, CheckCircle2, ArrowRight, Users, KeyRound, User } from 'lucide-react'

type Mode = 'business' | 'employee'

type InviteCodeRow = {
  id: string
  code: string
  used: boolean
  expires_at: string
  business_id: string
}

export default function SignupClient() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = useMemo(() => createClient(), [])

  const initialCode = searchParams.get('code')?.trim().toUpperCase() ?? ''
  const initialMode: Mode = initialCode ? 'employee' : 'business'

  const [mode, setMode] = useState<Mode>(initialMode)
  const [inviteCode, setInviteCode] = useState(initialCode)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [address, setAddress] = useState('')
  const [latitude, setLatitude] = useState<string>('')
  const [longitude, setLongitude] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [geocoding, setGeocoding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [codeStatus, setCodeStatus] = useState<{ valid: boolean; message: string } | null>(null)

  useEffect(() => {
    if (mode !== 'employee') {
      return
    }

    const code = inviteCode.trim().toUpperCase()
    if (!code) return

    let active = true
    const timer = window.setTimeout(async () => {
      const { data, error } = await supabase
        .from('invite_codes')
        .select('id, code, used, expires_at, business_id')
        .eq('code', code)
        .maybeSingle<InviteCodeRow>()

      if (!active) return

      if (error || !data) {
        setCodeStatus({ valid: false, message: 'Koden finns inte eller är ogiltig.' })
        return
      }

      if (data.used) {
        setCodeStatus({ valid: false, message: 'Koden är redan använd.' })
        return
      }

      if (new Date(data.expires_at) < new Date()) {
        setCodeStatus({ valid: false, message: 'Koden har gått ut.' })
        return
      }

      setCodeStatus({ valid: true, message: 'Koden är giltig.' })
    }, 350)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [inviteCode, mode, supabase])

  const canSubmit = useMemo(() => {
    if (loading) return false
    if (!email || !password || !fullName) return false
    if (mode === 'business') return Boolean(businessName && address && latitude && longitude)
    return Boolean(inviteCode.trim()) && codeStatus?.valid === true
  }, [address, businessName, codeStatus?.valid, email, fullName, inviteCode, latitude, loading, longitude, mode, password])

  const geocodeAddress = async () => {
    if (!address.trim()) {
      setError('Fyll i en adress först.')
      return
    }

    setGeocoding(true)
    setError(null)

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=se&addressdetails=1&accept-language=sv&q=${encodeURIComponent(address.trim())}`,
        {
          headers: {
            Accept: 'application/json',
          },
        }
      )

      if (!response.ok) throw new Error('Kunde inte slå upp adressen.')

      const results = (await response.json()) as Array<{ lat: string; lon: string; display_name?: string }>

      if (!results.length) {
        setError('Kunde inte hitta adressen. Försök med en mer exakt adress.')
        return
      }

      setLatitude(results[0].lat)
      setLongitude(results[0].lon)
      setSuccessMessage('Adressen är geokodad.')
      window.setTimeout(() => setSuccessMessage(null), 2500)
    } catch {
      setError('Geokodningen misslyckades. Försök igen.')
    } finally {
      setGeocoding(false)
    }
  }

  const resetMessages = () => {
    setError(null)
    setSuccessMessage(null)
  }

  const handleModeChange = (nextMode: Mode) => {
    setMode(nextMode)
    resetMessages()
    if (nextMode === 'business') {
      setInviteCode('')
      setCodeStatus(null)
    } else if (inviteCode.trim()) {
      setCodeStatus(null)
    }
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    resetMessages()

    try {
      if (mode === 'business') {
        if (!latitude || !longitude) {
          setError('Geokoda adressen innan du fortsätter.')
          return
        }

        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
        })

        if (signUpError) throw signUpError
        if (!signUpData.user) throw new Error('Kunde inte skapa användarkontot.')

        const { data: business, error: businessError } = await supabase
          .from('businesses')
          .insert({
            name: businessName.trim(),
            address: address.trim(),
            latitude: Number(latitude),
            longitude: Number(longitude),
            work_radius_meters: 300,
          })
          .select('id')
          .single()

        if (businessError) throw businessError
        const { error: profileError } = await supabase.from('profiles').upsert(
          {
            id: signUpData.user.id,
            email,
            full_name: fullName.trim(),
            role: 'admin',
            business_id: business.id,
          },
          { onConflict: 'id' }
        )

        if (profileError) throw profileError
      } else {
        const code = inviteCode.trim().toUpperCase()

        const { data: invite, error: inviteError } = await supabase
          .from('invite_codes')
          .select('id, code, used, expires_at, business_id')
          .eq('code', code)
          .maybeSingle<InviteCodeRow>()

        if (inviteError || !invite) {
          setError('Ogiltig inbjudningskod.')
          return
        }

        if (invite.used) {
          setError('Koden är redan använd.')
          return
        }

        if (new Date(invite.expires_at) < new Date()) {
          setError('Koden har gått ut.')
          return
        }

        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
        })

        if (signUpError) throw signUpError
        if (!signUpData.user) throw new Error('Kunde inte skapa användarkontot.')

        const { error: employeeError } = await supabase.from('employees').insert({
          business_id: invite.business_id,
          email,
          full_name: fullName.trim(),
          is_active: true,
        })

        if (employeeError) throw employeeError

        const { error: profileError } = await supabase.from('profiles').upsert(
          {
            id: signUpData.user.id,
            email,
            full_name: fullName.trim(),
            role: 'employee',
            business_id: invite.business_id,
          },
          { onConflict: 'id' }
        )

        if (profileError) throw profileError

        const { error: markUsedError } = await supabase
          .from('invite_codes')
          .update({ used: true })
          .eq('id', invite.id)
        if (markUsedError) throw markUsedError
      }

      setSuccessMessage('Konto skapat. Du skickas vidare till inloggning...')
      window.setTimeout(() => router.replace('/login'), 700)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Något gick fel.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="min-h-[100dvh] bg-[linear-gradient(180deg,#f8fff9_0%,#ffffff_52%,#effaf2_100%)] px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        <div className="rounded-full border border-emerald-200 bg-white p-1 shadow-sm">
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => handleModeChange('business')}
              className={`min-h-[44px] rounded-full px-3 text-sm font-semibold transition ${
                mode === 'business'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-transparent text-emerald-800 hover:bg-emerald-50'
              }`}
            >
              Jag är ett företag
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('employee')}
              className={`min-h-[44px] rounded-full px-3 text-sm font-semibold transition ${
                mode === 'employee'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-transparent text-emerald-800 hover:bg-emerald-50'
              }`}
            >
              Jag har en inbjudningskod
            </button>
          </div>
        </div>

        <Card className="border-emerald-100 bg-white shadow-[0_20px_60px_rgba(22,163,74,0.08)]">
          <CardHeader className="pb-0">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              {mode === 'business' ? <Building2 size={24} /> : <KeyRound size={24} />}
            </div>
            <CardTitle className="text-2xl text-slate-900">
              {mode === 'business' ? 'Skapa företagskonto' : 'Registrera dig med kod'}
            </CardTitle>
            <CardDescription>
              {mode === 'business'
                ? 'Skapa ett konto för ditt företag och lägg in adressen för geokodning.'
                : 'Använd en giltig inbjudningskod från din arbetsgivare.'}
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-6">
            <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
              {mode === 'business' ? (
                <>
                  <Input
                    label="Företagsnamn"
                    value={businessName}
                    onChange={(e) => {
                      setBusinessName(e.target.value)
                      resetMessages()
                    }}
                    placeholder="GeoTime AB"
                    required
                    disabled={loading}
                    className="min-h-[44px] w-full border-emerald-200 bg-white text-base text-slate-900 placeholder:text-slate-400"
                  />
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Input
                      label="Adress"
                      value={address}
                      onChange={(e) => {
                        setAddress(e.target.value)
                        resetMessages()
                      }}
                      placeholder="Storgatan 1, Stockholm"
                      required
                      disabled={loading}
                      className="min-h-[44px] w-full border-emerald-200 bg-white text-base text-slate-900 placeholder:text-slate-400"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      className="min-h-[44px] shrink-0 border-emerald-200 bg-white px-4 text-emerald-700 hover:bg-emerald-50"
                      onClick={geocodeAddress}
                      isLoading={geocoding}
                      disabled={loading || geocoding}
                    >
                      <MapPin size={16} />
                      Geokoda
                    </Button>
                  </div>

                  {(latitude || longitude) && (
                    <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900">
                      <div className="flex items-center gap-2 font-medium">
                        <CheckCircle2 size={16} />
                        Adress hittad
                      </div>
                      <p className="mt-1 text-emerald-800">
                        Latitud: {latitude || '-'} | Longitud: {longitude || '-'}
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <Input
                    label="Inbjudningskod"
                    value={inviteCode}
                    onChange={(e) => {
                      const nextValue = e.target.value.toUpperCase()
                      setInviteCode(nextValue)
                      resetMessages()
                      if (!nextValue.trim()) setCodeStatus(null)
                    }}
                    placeholder="XXXXXX"
                    required
                    disabled={loading}
                    className="min-h-[44px] w-full border-emerald-200 bg-white text-base uppercase tracking-[0.2em] text-slate-900 placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400"
                  />
                  {codeStatus && (
                    <div
                      className={`rounded-xl border px-4 py-3 text-sm ${
                        codeStatus.valid
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-rose-200 bg-rose-50 text-rose-700'
                      }`}
                    >
                      {codeStatus.message}
                    </div>
                  )}
                </>
              )}

              <Input
                label="Namn"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value)
                  resetMessages()
                }}
                placeholder="Anna Andersson"
                required
                disabled={loading}
                className="min-h-[44px] w-full border-emerald-200 bg-white text-base text-slate-900 placeholder:text-slate-400"
              />

              <Input
                label="E-post"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  resetMessages()
                }}
                placeholder="namn@foretag.se"
                required
                autoComplete="email"
                disabled={loading}
                className="min-h-[44px] w-full border-emerald-200 bg-white text-base text-slate-900 placeholder:text-slate-400"
              />

              <Input
                label="Lösenord"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  resetMessages()
                }}
                placeholder="Minst 6 tecken"
                required
                autoComplete="new-password"
                disabled={loading}
                className="min-h-[44px] w-full border-emerald-200 bg-white text-base text-slate-900 placeholder:text-slate-400"
              />

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
                >
                  {error}
                </div>
              )}

              {successMessage && !error && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
                  {successMessage}
                </div>
              )}

              <Button
                type="submit"
                className="mt-2 min-h-[48px] w-full bg-emerald-600 text-base text-white hover:bg-emerald-700"
                isLoading={loading}
                disabled={!canSubmit}
              >
                Skapa konto
                <ArrowRight size={16} />
              </Button>
            </form>

            <div className="mt-6 grid gap-3 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4 text-sm text-emerald-900 sm:grid-cols-3">
              <div className="flex items-start gap-2">
                <Users size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                <span>Företag skapar admin-konto och kopplas till ett nytt business-id.</span>
              </div>
              <div className="flex items-start gap-2">
                <KeyRound size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                <span>Koder kontrolleras mot `invite_codes` innan registrering.</span>
              </div>
              <div className="flex items-start gap-2">
                <User size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                <span>Alla konton skickas vidare till inloggning efter lyckad registrering.</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-sm text-slate-600">
          Har du redan ett konto?{' '}
          <button
            type="button"
            onClick={() => router.push('/login')}
            className="font-semibold text-emerald-700 hover:underline"
          >
            Logga in här
          </button>
        </p>
      </div>
    </main>
  )
}

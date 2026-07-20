"use client"

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Building2, User, ArrowLeft, CheckCircle2 } from 'lucide-react'
import { createBusinessAccount, createEmployeeAccount } from '../actions/auth'

type Role = 'admin' | 'employee' | null

export default function SignupPage() {
  const [role, setRole] = useState<Role>(null)
  const router = useRouter()

  return (
    <main className="flex flex-col items-center justify-center min-h-screen relative p-4 overflow-y-auto">
      <div className="absolute inset-0 z-0 overflow-hidden bg-[var(--bg-secondary)]"></div>

      <div className="w-full max-w-xl z-10 animate-fade-in py-12">
        {!role ? (
          <RoleSelection onSelect={setRole} />
        ) : (
          <SignupForm role={role} onBack={() => setRole(null)} />
        )}
      </div>
    </main>
  )
}

function RoleSelection({ onSelect }: { onSelect: (role: Role) => void }) {
  return (
    <div className="flex flex-col gap-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-3">Join GeoTime</h1>
        <p className="text-[var(--text-secondary)] text-lg">Are you creating a workspace for your business, or joining an existing one?</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card 
          className="cursor-pointer hover:border-[var(--accent-primary)] transition-all group shadow-sm hover:shadow-md"
          onClick={() => onSelect('admin')}
        >
          <CardContent className="flex flex-col items-center text-center p-6 gap-4">
            <div className="w-16 h-16 rounded-full bg-[var(--accent-light)] flex items-center justify-center group-hover:scale-110 transition-transform">
              <Building2 className="text-[var(--accent-primary)]" size={32} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">Business Admin</h3>
              <p className="text-[var(--text-secondary)] text-sm">Set up your business, invite employees, and automate time tracking.</p>
            </div>
            <div className="mt-4 px-4 py-1.5 rounded-full bg-[var(--bg-secondary)] text-[var(--text-primary)] text-sm font-semibold border border-[var(--border-color)]">
              200 SEK / month
            </div>
          </CardContent>
        </Card>

        <Card 
          className="cursor-pointer hover:border-[var(--accent-primary)] transition-all group shadow-sm hover:shadow-md"
          onClick={() => onSelect('employee')}
        >
          <CardContent className="flex flex-col items-center text-center p-6 gap-4">
            <div className="w-16 h-16 rounded-full bg-[var(--accent-light)] flex items-center justify-center group-hover:scale-110 transition-transform">
              <User className="text-[var(--accent-primary)]" size={32} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">Employee</h3>
              <p className="text-[var(--text-secondary)] text-sm">Join using an invite code from your employer to start tracking your time.</p>
            </div>
            <div className="mt-4 px-4 py-1.5 rounded-full bg-[var(--bg-secondary)] text-[var(--text-primary)] text-sm font-semibold border border-[var(--border-color)]">
              Free to join
            </div>
          </CardContent>
        </Card>
      </div>
      
      <div className="text-center text-[var(--text-secondary)]">
        Already have an account? <Link href="/login" className="text-[var(--accent-primary)] hover:underline font-medium">Log in</Link>
      </div>
    </div>
  )
}

function SignupForm({ role, onBack }: { role: Exclude<Role, null>, onBack: () => void }) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  // Shared fields
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  
  // Business fields
  const [businessName, setBusinessName] = useState('')
  const [address, setAddress] = useState('')
  const [lat, setLat] = useState<number | null>(null)
  const [lng, setLng] = useState<number | null>(null)
  const [isGeocoding, setIsGeocoding] = useState(false)
  
  // Employee fields
  const [fullName, setFullName] = useState('')
  const [inviteCode, setInviteCode] = useState('')

  const supabase = createClient()
  const router = useRouter()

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
      } else {
        setError("Could not find coordinates for this address. Please be more specific.")
      }
    } catch (e) {
      setError("Geocoding failed.")
    } finally {
      setIsGeocoding(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    if (role === 'admin' && (lat === null || lng === null)) {
      setError("Please geocode your address first by clicking 'Verify Address' or let the system do it.")
      await handleGeocode(address)
      if (lat === null) {
        setIsLoading(false)
        return
      }
    }

    try {
      // 1. Sign up user via Supabase Auth
      const { data, error: authError } = await supabase.auth.signUp({
        email,
        password,
      })

      if (authError) throw authError
      if (!data.user) throw new Error("Could not create user account.")

      // 2. Call Server Action to handle DB insertions bypassing RLS
      if (role === 'admin') {
        const res = await createBusinessAccount(data.user.id, email, businessName, address, lat!, lng!)
        if (!res.success) throw new Error(res.error)
        if (res.redirect) {
          router.push(res.redirect) // Go to stripe checkout or admin
        }
      } else {
        const res = await createEmployeeAccount(data.user.id, email, fullName, inviteCode)
        if (!res.success) throw new Error(res.error)
        if (res.redirect) {
          router.push(res.redirect)
        }
      }
    } catch (err: any) {
      setError(err.message)
      // Cleanup auth user on fail? (Ideally yes, but omitted for simplicity in this flow)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="w-full shadow-lg">
      <CardHeader className="flex flex-col gap-2">
        <button onClick={onBack} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-2 mb-2 w-fit transition-colors">
          <ArrowLeft size={16} /> Back to roles
        </button>
        <CardTitle className="text-2xl">
          {role === 'admin' ? 'Create Business Account' : 'Employee Registration'}
        </CardTitle>
        <CardDescription>
          {role === 'admin' 
            ? 'Set up your workspace and billing to get started.' 
            : 'Enter your details and the invite code from your employer.'}
        </CardDescription>
      </CardHeader>
      
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          
          {role === 'employee' && (
            <>
              <Input
                label="Full Name"
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="John Doe"
                required
              />
              <Input
                label="Invite Code"
                value={inviteCode}
                onChange={e => setInviteCode(e.target.value)}
                placeholder="e.g. GEO-1234-ABCD"
                required
              />
            </>
          )}

          {role === 'admin' && (
            <>
              <Input
                label="Business Name"
                value={businessName}
                onChange={e => setBusinessName(e.target.value)}
                placeholder="Acme Corp"
                required
              />
              <div className="flex flex-col gap-2">
                <Input
                  label="Business Address (For Geofencing)"
                  value={address}
                  onChange={e => {
                    setAddress(e.target.value)
                    setLat(null)
                    setLng(null)
                  }}
                  placeholder="123 Main St, City, Country"
                  required
                />
                <div className="flex justify-between items-center text-sm">
                  {lat && lng ? (
                    <span className="text-[var(--success)] flex items-center gap-1"><CheckCircle2 size={14}/> Address verified ({lat.toFixed(4)}, {lng.toFixed(4)})</span>
                  ) : (
                    <span className="text-[var(--warning)]">Address not verified yet.</span>
                  )}
                  <Button 
                    type="button" 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleGeocode(address)}
                    disabled={!address || isGeocoding}
                  >
                    {isGeocoding ? 'Verifying...' : 'Verify Address'}
                  </Button>
                </div>
              </div>
            </>
          )}

          <hr className="border-[var(--border-color)] my-2" />

          <Input
            label="Email Address"
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            minLength={6}
          />

          {error && (
            <div className="p-3 text-sm text-[var(--danger)] bg-[var(--danger)]/10 border border-[var(--danger)]/20 rounded-md">
              {error}
            </div>
          )}

          <Button type="submit" className="w-full mt-4" isLoading={isLoading || isGeocoding}>
            {role === 'admin' ? 'Continue to Payment' : 'Create Account'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

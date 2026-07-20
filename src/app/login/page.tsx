"use client"

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { useTranslation } from '@/lib/i18n/client'
import { LogIn } from 'lucide-react'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [debug, setDebug] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()
  const supabase = createClient()
  const { t } = useTranslation()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)
    setDebug(null)

    try {
      setDebug('Connecting to Supabase...')
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (authError) {
        console.error('Auth error:', authError)
        setError(authError.message)
        setDebug('Auth failed: ' + authError.message)
        setIsLoading(false)
        return
      }

      if (!authData.user) {
        setError('No user returned')
        setDebug('No user returned from Supabase')
        setIsLoading(false)
        return
      }

      setDebug('Auth OK, fetching profile...')
      console.log('Login successful for:', authData.user.id)

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', authData.user.id)
        .single()

      if (profileError) {
        console.error('Profile error:', profileError)
        setDebug('Profile error: ' + profileError.message + ' — redirecting to /dashboard')
        window.location.href = '/dashboard'
        return
      }

      const role = profile?.role || 'employee'
      setDebug('Role: ' + role + ' — redirecting...')
      console.log('User role:', role)

      if (role === 'super_admin') {
        window.location.href = '/superadmin'
      } else if (role === 'admin') {
        window.location.href = '/admin'
      } else {
        window.location.href = '/dashboard'
      }
    } catch (err) {
      console.error('Login error:', err)
      setError('Login failed. Please try again.')
      setDebug('Exception: ' + String(err))
      setIsLoading(false)
    }
  }

  return (
    <main className="flex items-center justify-center min-h-screen relative p-4 overflow-hidden">
      <div className="absolute inset-0 z-0 bg-[var(--bg-secondary)]"></div>

      <Card className="w-full max-w-md z-10 animate-fade-in shadow-lg">
        <CardHeader className="text-center">
          <div className="mx-auto w-12 h-12 rounded-full bg-[var(--accent-light)] flex items-center justify-center mb-4 text-[var(--accent-primary)]">
            <LogIn size={24} />
          </div>
          <CardTitle className="text-2xl text-[var(--text-primary)]">{t('login.title')}</CardTitle>
          <CardDescription>{t('login.description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <Input
              label={t('login.emailLabel')}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              required
            />
            <Input
              label={t('login.passwordLabel')}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="*******"
              required
            />

            {error && (
              <div className="p-3 text-sm text-[var(--danger)] bg-[var(--danger)]/10 border border-[var(--danger)]/20 rounded-md">
                {error}
              </div>
            )}

            {debug && (
              <div className="p-3 text-xs text-gray-600 bg-gray-100 border border-gray-200 rounded-md">
                <strong>Debug:</strong> {debug}
              </div>
            )}

            <Button type="submit" className="w-full mt-2" isLoading={isLoading}>
              {t('login.signIn')}
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-[var(--text-secondary)]">
            {t('login.noAccount')}{' '}
            <Link href="/signup" className="text-[var(--accent-primary)] hover:underline font-medium">
              {t('login.signUpHere')}
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
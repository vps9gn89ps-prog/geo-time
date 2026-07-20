"use client"

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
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
  const [status, setStatus] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const supabase = createClient()
  const { t } = useTranslation()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)
    setStatus('Loggar in...')

    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (authError) {
        setError(authError.message)
        setStatus(null)
        setIsLoading(false)
        return
      }

      if (!authData.user) {
        setError('Ingen användare hittades')
        setStatus(null)
        setIsLoading(false)
        return
      }

      setStatus('Hamtar roll...')
      console.log('Login successful for:', authData.user.id)

      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', authData.user.id)
        .single()

      const role = profile?.role || 'employee'
      console.log('User role:', role)

      let destination = '/dashboard'
      if (role === 'super_admin') destination = '/superadmin'
      else if (role === 'admin') destination = '/admin'

      setStatus('Omdirigerar till ' + destination + '...')

      // Wait for session cookie to be fully set before navigating
      await new Promise(r => setTimeout(r, 1200))

      window.location.replace(destination)

    } catch (err) {
      console.error('Login error:', err)
      setError('Inloggning misslyckades. Forsok igen.')
      setStatus(null)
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

            {status && (
              <div className="p-3 text-sm text-green-700 bg-green-50 border border-green-200 rounded-md">
                {status}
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
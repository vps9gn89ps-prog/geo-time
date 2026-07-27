"use client"

import { useEffect, useState } from 'react'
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
  const [isLoading, setIsLoading] = useState(false)
  const supabase = createClient()
  const { t } = useTranslation()

  // Redirect if already logged in
  useEffect(() => {
    const checkUser = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          let role = user.user_metadata?.role
          if (!role) {
            const { data: profile } = await supabase
              .from('profiles')
              .select('role')
              .eq('id', user.id)
              .maybeSingle()
            role = profile?.role
          }

          if (role) {
            let destination = '/dashboard'
            if (role === 'super_admin') destination = '/superadmin'
            else if (role === 'admin') destination = '/admin'
            window.location.replace(destination)
          }
        }
      } catch (e) {
        console.error('Error checking existing user session:', e)
      }
    }
    checkUser()
  }, [supabase])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (authError) {
        setError(authError.message)
        setIsLoading(false)
        return
      }

      let role = authData.user?.user_metadata?.role

      if (!role) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', authData.user.id)
          .maybeSingle()
        role = profile?.role
      }

      role = role || 'employee'

      let destination = '/dashboard'
      if (role === 'super_admin') destination = '/superadmin'
      else if (role === 'admin') destination = '/admin'

      window.location.replace(destination)
    } catch {
      setError('Login failed. Please try again.')
      setIsLoading(false)
    }
  }

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-[var(--bg-secondary)] px-4 py-8 sm:px-6">
      <Card className="w-full max-w-md animate-fade-in shadow-lg !p-5 sm:!p-8">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-light)] text-[var(--accent-primary)]">
            <LogIn size={24} />
          </div>
          <CardTitle className="text-xl sm:text-2xl text-[var(--text-primary)]">
            {t('login.title')}
          </CardTitle>
          <CardDescription>{t('login.description')}</CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleLogin} className="flex flex-col gap-4 sm:gap-5">
            <Input
              label={t('login.emailLabel')}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              required
              autoComplete="email"
              disabled={isLoading}
              className="min-h-[44px] w-full text-base"
            />

            <div className="flex flex-col gap-2">
              <Input
                label={t('login.passwordLabel')}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="*******"
                required
                autoComplete="current-password"
                disabled={isLoading}
                className="min-h-[44px] w-full text-base"
              />
              <div className="flex justify-end">
                <Link
                  href="/forgot-password"
                  className="inline-flex min-h-[44px] items-center text-sm font-medium text-[var(--accent-primary)] hover:underline"
                >
                  Glöm lösenord?
                </Link>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-md border border-[var(--danger)]/20 bg-red-50 p-3 text-sm text-[var(--danger)]"
              >
                {error}
              </div>
            )}

            <Button
              type="submit"
              className="mt-1 min-h-[44px] w-full text-base"
              isLoading={isLoading}
              disabled={isLoading}
            >
              {t('login.signIn')}
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-[var(--text-secondary)]">
            {t('login.noAccount')}{' '}
            <Link
              href="/signup"
              className="inline-flex min-h-[44px] items-center font-medium text-[var(--accent-primary)] hover:underline"
            >
              {t('login.signUpHere')}
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  )
}

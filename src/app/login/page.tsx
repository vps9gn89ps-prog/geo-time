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
  const [debug, setDebug] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const supabase = createClient()
  const { t } = useTranslation()

  const addDebug = (msg: string) => {
    setDebug(prev => [...prev, msg])
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)
    setDebug([])

    try {
      addDebug('1. Signing in...')
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (authError) {
        setError(authError.message)
        addDebug('FAIL: ' + authError.message)
        setIsLoading(false)
        return
      }

      addDebug('2. Auth OK, user: ' + authData.user?.id)

      // Check if session is stored
      addDebug('3. Checking session...')
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      if (sessionError) {
        addDebug('FAIL session: ' + sessionError.message)
      }
      if (!session) {
        addDebug('FAIL: No session stored')
        setIsLoading(false)
        return
      }
      addDebug('4. Session OK')

      // Check if cookies are actually set in browser
      addDebug('5. Checking cookies...')
      const cookies = document.cookie
      const hasSbCookie = cookies.includes('sb-')
      addDebug('6. Cookie check: ' + (hasSbCookie ? 'FOUND sb- cookies' : 'NO sb- cookies found!'))
      addDebug('   document.cookie = ' + (cookies.substring(0, 100) + '...'))

      // Fetch role
      addDebug('7. Fetching profile...')
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', authData.user.id)
        .single()

      const role = profile?.role || 'employee'
      addDebug('8. Role: ' + role)

      let destination = '/dashboard'
      if (role === 'super_admin') destination = '/superadmin'
      else if (role === 'admin') destination = '/admin'

      addDebug('9. Redirecting to ' + destination + ' in 1.5s...')

      await new Promise(r => setTimeout(r, 1500))

      // Double-check cookie still exists
      const cookies2 = document.cookie
      if (!cookies2.includes('sb-')) {
        addDebug('FAIL: Cookie disappeared after delay!')
        setIsLoading(false)
        return
      }

      addDebug('10. Cookie still present, navigating...')
      window.location.replace(destination)

    } catch (err) {
      addDebug('EXCEPTION: ' + String(err))
      setError('Login failed. Please try again.')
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
              <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md">
                {error}
              </div>
            )}

            {debug.length > 0 && (
              <div className="p-3 text-xs text-gray-700 bg-gray-50 border border-gray-200 rounded-md font-mono space-y-1">
                {debug.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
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

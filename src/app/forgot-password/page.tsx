"use client"

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Mail } from 'lucide-react'

export default function ForgotPasswordPage() {
  const supabase = useMemo(() => createClient(), [])
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(null)

    try {
      const redirectTo =
        typeof window !== 'undefined' ? `${window.location.origin}/login` : undefined

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo,
      })

      if (resetError) throw resetError

      setSuccess('Vi har skickat en återställningslänk till din e-postadress.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kunde inte skicka återställningslänken.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-[var(--bg-secondary)] px-4 py-8 sm:px-6">
      <Card className="w-full max-w-md animate-fade-in border-emerald-100 bg-white shadow-lg !p-5 sm:!p-8">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-light)] text-[var(--accent-primary)]">
            <Mail size={24} />
          </div>
          <CardTitle className="text-xl text-[var(--text-primary)] sm:text-2xl">
            Återställ lösenord
          </CardTitle>
          <CardDescription>
            Skriv in din e-postadress så skickar vi en länk för att skapa ett nytt lösenord.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 sm:gap-5">
            <Input
              label="E-post"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="namn@foretag.se"
              required
              autoComplete="email"
              disabled={loading}
              className="min-h-[44px] w-full text-base"
            />

            {error && (
              <div
                role="alert"
                className="rounded-md border border-[var(--danger)]/20 bg-red-50 p-3 text-sm text-[var(--danger)]"
              >
                {error}
              </div>
            )}

            {success && !error && (
              <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                {success}
              </div>
            )}

            <Button
              type="submit"
              className="mt-1 min-h-[44px] w-full bg-emerald-600 text-base text-white hover:bg-emerald-700"
              isLoading={loading}
              disabled={loading}
            >
              Skicka återställningslänk
            </Button>
          </form>

          <div className="mt-6 text-center text-sm text-[var(--text-secondary)]">
            Tillbaka till{' '}
            <Link href="/login" className="font-medium text-[var(--accent-primary)] hover:underline">
              inloggning
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  )
}

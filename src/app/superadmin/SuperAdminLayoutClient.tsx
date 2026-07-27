"use client"

import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import { Building2, LayoutDashboard, LogOut, Shield } from 'lucide-react'
import { useTranslation } from '@/lib/i18n/client'

interface Profile {
  email: string
  full_name: string | null
  role: string
}

export default function SuperAdminLayoutClient({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<Profile | null>(null)
  const supabase = useMemo(() => createClient(), [])
  const { t } = useTranslation()

  useEffect(() => {
    const init = async () => {
      try {
        const { data: { user }, error: userError } = await supabase.auth.getUser()

        if (userError || !user) {
          window.location.replace('/login')
          return
        }

        let role = user.user_metadata?.role
        let fullName = user.user_metadata?.full_name || ''
        let email = user.email || ''

        if (!role || role !== 'super_admin') {
          try {
            const { data: prof } = await supabase
              .from('profiles')
              .select('role, full_name, email')
              .eq('id', user.id)
              .maybeSingle()

            if (prof) {
              role = role || prof.role
              fullName = fullName || prof.full_name
              email = email || prof.email
            }
          } catch (e) {
            console.error('Error fetching profile fallback:', e)
          }
        }

        if (role !== 'super_admin') {
          window.location.replace('/login')
          return
        }

        setProfile({
          email: email,
          full_name: fullName,
          role: role
        })
      } catch {
        window.location.replace('/login')
      } finally {
        setLoading(false)
      }
    }

    init()
  }, [supabase])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    window.location.replace('/login')
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-secondary)]">
        <div className="text-[var(--text-secondary)] animate-pulse">Laddar...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--bg-secondary)] flex flex-col md:flex-row text-[var(--text-primary)]">
      <aside className="w-full md:w-64 bg-white border-r border-[var(--border-color)] flex flex-col shrink-0">
        <div className="p-6 border-b border-[var(--border-color)]">
          <Link href="/superadmin" className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-[var(--accent-primary)] text-white flex items-center justify-center text-sm font-bold">
              <Shield size={16} />
            </span>
            GeoTime
          </Link>
          <p className="text-xs text-[var(--text-secondary)] mt-1 ml-10">{t('superAdmin.nav.role')}</p>
        </div>

        <nav className="flex-1 p-4 flex flex-col gap-2">
          <Link
            href="/superadmin"
            className="flex items-center gap-3 px-4 py-2.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--accent-light)] hover:text-[var(--accent-primary)] transition-colors font-medium"
          >
            <LayoutDashboard size={18} />
            {t('superAdmin.nav.dashboard')}
          </Link>
          <Link
            href="/admin"
            className="flex items-center gap-3 px-4 py-2.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--accent-light)] hover:text-[var(--accent-primary)] transition-colors font-medium"
          >
            <Building2 size={18} />
            {t('superAdmin.nav.adminView')}
          </Link>
        </nav>

        <div className="p-4 border-t border-[var(--border-color)]">
          <div className="text-xs text-[var(--text-secondary)] mb-3 px-2">
            {profile?.full_name || profile?.email}
          </div>
          <Button
            variant="ghost"
            className="w-full justify-start text-[var(--text-secondary)] hover:bg-gray-100 hover:text-[var(--text-primary)]"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            {t('superAdmin.nav.signOut')}
          </Button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden bg-[var(--bg-secondary)]">
        <header className="h-16 border-b border-[var(--border-color)] bg-white flex items-center justify-between px-6 shrink-0 z-10">
          <div className="flex items-center gap-3">
            <span className="w-2 h-2 rounded-full bg-[var(--accent-primary)]" />
            <span className="text-sm font-medium text-[var(--text-secondary)]">
              {t('superAdmin.header.platform')}
            </span>
          </div>
          <div className="text-sm font-medium text-[var(--text-secondary)]">
            {profile?.full_name || profile?.email}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6 relative">
          {children}
        </div>
      </main>
    </div>
  )
}

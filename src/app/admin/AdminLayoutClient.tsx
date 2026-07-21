"use client"

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { LayoutDashboard, Users, KeySquare, Settings, LogOut } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { useTranslation } from '@/lib/i18n/client'

interface Business {
  id: string
  name: string
  subscription_status: string
}

interface Profile {
  business_id: string
  email: string
  full_name: string
  language: string
}

export default function AdminLayoutClient({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [business, setBusiness] = useState<Business | null>(null)
  const supabase = createClient()
  const router = useRouter()
  const { t } = useTranslation()

  useEffect(() => {
    const init = async () => {
      try {
        const { data: { user }, error: userError } = await supabase.auth.getUser()

        if (userError || !user) {
          window.location.replace('/login')
          return
        }

        const { data: prof, error: profError } = await supabase
          .from('profiles')
          .select('business_id, email, full_name, language, role')
          .eq('id', user.id)
          .single()

        if (profError || !prof) {
          window.location.replace('/login')
          return
        }

        if (prof.role !== 'admin' && prof.role !== 'super_admin') {
          window.location.replace('/dashboard')
          return
        }

        setProfile(prof)

        if (prof.business_id) {
          const { data: biz } = await supabase
            .from('businesses')
            .select('id, name, subscription_status')
            .eq('id', prof.business_id)
            .single()

          if (biz) setBusiness(biz)
        }

      } catch (err) {
        console.error('AdminLayout error:', err)
        window.location.replace('/login')
      } finally {
        setLoading(false)
      }
    }

    init()
  }, [])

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

  const isActive = business?.subscription_status === 'active'

  return (
    <div className="min-h-screen bg-[var(--bg-secondary)] flex flex-col md:flex-row text-[var(--text-primary)]">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-white border-r border-[var(--border-color)] flex flex-col shrink-0">
        <div className="p-6 border-b border-[var(--border-color)]">
          <Link href="/admin" className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-[var(--accent-primary)] text-white flex items-center justify-center text-sm font-bold">G</span>
            GeoTime Admin
          </Link>
        </div>

        <nav className="flex-1 p-4 flex flex-col gap-2">
          <Link href="/admin" className="flex items-center gap-3 px-4 py-2.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--accent-light)] hover:text-[var(--accent-primary)] transition-colors font-medium">
            <LayoutDashboard size={18} />
            {t('admin.nav.dashboard')}
          </Link>
          <Link href="/admin/employees" className="flex items-center gap-3 px-4 py-2.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--accent-light)] hover:text-[var(--accent-primary)] transition-colors font-medium">
            <Users size={18} />
            {t('admin.nav.employees')}
          </Link>
          <Link href="/admin/invites" className="flex items-center gap-3 px-4 py-2.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--accent-light)] hover:text-[var(--accent-primary)] transition-colors font-medium">
            <KeySquare size={18} />
            {t('admin.nav.invites')}
          </Link>
          <Link href="/admin/settings" className="flex items-center gap-3 px-4 py-2.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--accent-light)] hover:text-[var(--accent-primary)] transition-colors font-medium">
            <Settings size={18} />
            {t('admin.nav.settings')}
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
            {t('admin.nav.signOut')}
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden bg-[var(--bg-secondary)]">
        <header className="h-16 border-b border-[var(--border-color)] bg-white flex items-center justify-between px-6 shrink-0 z-10">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">{business?.name || 'Admin'}</h2>
            {business && (
              isActive ? (
                <Badge variant="success">{t('admin.header.activeSubscription')}</Badge>
              ) : (
                <Badge variant="danger">{t('admin.header.inactiveSubscription')}</Badge>
              )
            )}
          </div>
          <div className="text-sm font-medium text-[var(--text-secondary)]">
            {profile?.full_name}
          </div>
        </header>

        {business && !isActive && (
          <div className="bg-[var(--danger)]/10 border-b border-[var(--danger)]/20 p-4 flex flex-col sm:flex-row items-center justify-between gap-4 px-6 shrink-0">
            <p className="text-[var(--danger)] font-medium text-sm">
              {t('admin.header.bannerMessage')}
            </p>
            <Link href="/admin/settings">
              <Button size="sm" variant="danger">{t('admin.header.completePayment')}</Button>
            </Link>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6 relative">
          {children}
        </div>
      </main>
    </div>
  )
}

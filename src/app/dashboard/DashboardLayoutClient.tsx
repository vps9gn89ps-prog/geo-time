"use client"

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/Button'
import { LayoutDashboard, Clock, Settings, LogOut, Menu, X } from 'lucide-react'

interface EmployeeProfile {
  full_name: string
  email: string
}

export default function DashboardLayoutClient({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<EmployeeProfile | null>(null)
  const [businessName, setBusinessName] = useState<string | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const supabase = useMemo(() => createClient(), [])
  const pathname = usePathname()

  useEffect(() => {
    const init = async () => {
      try {
        const { data: { session }, error: sessionError } = await supabase.auth.getSession()
        if (sessionError) {
          console.error('Session error:', sessionError)
          setLoading(false)
          return
        }
        if (!session) {
          // No session yet; keep loading state to avoid redirect loop
          setLoading(false)
          return
        }
        const user = session.user

        let role = user.user_metadata?.role
        let businessId = user.user_metadata?.business_id
        let fullName = user.user_metadata?.full_name || ''
        let email = user.email || ''

        if (!role || !businessId) {
          try {
            const { data: prof } = await supabase
              .from('profiles')
              .select('role, email, full_name, business_id')
              .eq('id', user.id)
              .maybeSingle()

            if (prof) {
              role = role || prof.role
              businessId = businessId || prof.business_id
              fullName = fullName || prof.full_name
              email = email || prof.email
            }
          } catch (e) {
            console.error('Error fetching profile fallback:', e)
          }
        }

        if (!role) {
          window.location.replace('/login')
          return
        }

        if (role === 'admin') {
          window.location.replace('/admin')
          return
        }

        if (role === 'super_admin') {
          window.location.replace('/superadmin')
          return
        }

        const { data: emp } = await supabase
          .from('employees')
          .select('full_name, email, business_id')
          .eq('email', user.email)
          .maybeSingle()

        if (!emp) {
          window.location.replace('/login')
          return
        }

        setProfile({
          full_name: emp.full_name || fullName || '',
          email: emp.email || email || user.email || '',
        })

        const activeBusinessId = emp.business_id || businessId
        if (activeBusinessId) {
          const { data: biz } = await supabase
            .from('businesses')
            .select('name')
            .eq('id', activeBusinessId)
            .maybeSingle()

          if (biz) setBusinessName(biz.name)
        }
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

  const navItems = [
    { href: '/dashboard', label: 'Översikt', icon: LayoutDashboard },
    { href: '/dashboard#clock', label: 'Stämpelklocka', icon: Clock },
    { href: '/dashboard/settings', label: 'Inställningar', icon: Settings },
  ]

  const isActive = (href: string) => {
    if (href === '/dashboard#clock') return pathname === '/dashboard'
    return pathname === href
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-secondary)]">
        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-[var(--accent-primary)] border-t-transparent" />
      </div>
    )
  }

  const navLinkClass = (href: string) =>
    `flex min-h-[44px] items-center gap-3 rounded-md px-4 py-2.5 font-medium transition-colors ${
      isActive(href)
        ? 'bg-[var(--accent-light)] text-[var(--accent-primary)]'
        : 'text-[var(--text-secondary)] hover:bg-[var(--accent-light)] hover:text-[var(--accent-primary)]'
    }`

  return (
    <div className="min-h-screen bg-[var(--bg-secondary)] text-[var(--text-primary)] md:flex">
      {menuOpen && (
        <button
          type="button"
          aria-label="Stäng meny"
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {/* Mobile top bar */}
      <header className="fixed inset-x-0 top-0 z-50 flex h-14 items-center justify-between border-b border-[var(--border-color)] bg-white px-4 md:hidden">
        <button
          type="button"
          aria-label="Öppna meny"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--text-primary)]"
          onClick={() => setMenuOpen(true)}
        >
          <Menu size={22} />
        </button>

        <Link href="/dashboard" className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-sm font-bold text-white">
            G
          </span>
          GeoTime
        </Link>

        <button
          type="button"
          aria-label="Logga ut"
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          onClick={handleLogout}
        >
          <LogOut size={20} />
        </button>
      </header>

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-[var(--border-color)] bg-white transition-transform duration-200 md:static md:z-auto md:w-64 md:max-w-none md:shrink-0 md:translate-x-0 ${
          menuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-color)] p-5 md:p-6">
          <Link href="/dashboard" className="flex items-center gap-2 text-xl font-bold text-[var(--text-primary)]">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-sm font-bold text-white">
              G
            </span>
            GeoTime
          </Link>
          <button
            type="button"
            aria-label="Stäng meny"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[var(--text-secondary)] md:hidden"
            onClick={() => setMenuOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 p-4">
          {navItems.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={navLinkClass(href)} onClick={() => setMenuOpen(false)}>
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>

        <div className="border-t border-[var(--border-color)] p-4">
          <div className="mb-3 px-2 text-xs text-[var(--text-secondary)]">
            {profile?.full_name || profile?.email}
          </div>
          <Button
            variant="ghost"
            className="hidden w-full justify-start text-[var(--text-secondary)] hover:bg-gray-100 hover:text-[var(--text-primary)] md:inline-flex"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            Logga ut
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex min-h-screen min-w-0 flex-1 flex-col pt-14 md:pt-0">
        <header className="hidden h-16 shrink-0 items-center justify-between border-b border-[var(--border-color)] bg-white px-6 md:flex">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            {businessName || 'Min arbetsdag'}
          </h2>
          <div className="text-sm font-medium text-[var(--text-secondary)]">
            {profile?.full_name || profile?.email}
          </div>
        </header>

        <div className="relative flex-1 overflow-x-hidden overflow-y-auto p-4 sm:p-6">
          {children}
        </div>
      </main>
    </div>
  )
}

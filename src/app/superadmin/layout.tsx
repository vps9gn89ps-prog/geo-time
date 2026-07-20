import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { LayoutDashboard, Building2, LogOut, Shield } from 'lucide-react'
import { cookies } from 'next/headers'
import { I18nProvider } from '@/lib/i18n/client'
import { getTranslation, Locale } from '@/lib/i18n'

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name, email')
    .eq('id', user.id)
    .single()

  if (!profile || profile.role !== 'super_admin') redirect('/login')

  const handleLogout = async () => {
    'use server'
    const supabaseServer = await createClient()
    await supabaseServer.auth.signOut()
    redirect('/login')
  }

  const cookieStore = await cookies()
  const locale = (cookieStore.get('NEXT_LOCALE')?.value || 'sv') as Locale
  const t = (key: string) => getTranslation(locale, key)

  return (
    <I18nProvider initialLocale={locale}>
      <div className="min-h-screen bg-[var(--bg-secondary)] flex flex-col md:flex-row text-[var(--text-primary)]">
        {/* Sidebar */}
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
              {profile.full_name || profile.email}
            </div>
            <form action={handleLogout}>
              <Button
                variant="ghost"
                className="w-full justify-start text-[var(--text-secondary)] hover:bg-gray-100 hover:text-[var(--text-primary)]"
                type="submit"
              >
                <LogOut size={18} />
                {t('superAdmin.nav.signOut')}
              </Button>
            </form>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 flex flex-col overflow-hidden bg-[var(--bg-secondary)]">
          <header className="h-16 border-b border-[var(--border-color)] bg-white flex items-center justify-between px-6 shrink-0 z-10">
            <div className="flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-[var(--accent-primary)]" />
              <span className="text-sm font-medium text-[var(--text-secondary)]">
                {t('superAdmin.header.platform')}
              </span>
            </div>
            <div className="text-sm font-medium text-[var(--text-secondary)]">
              {profile.full_name || profile.email}
            </div>
          </header>

          <div className="flex-1 overflow-y-auto p-6 relative">
            {children}
          </div>
        </main>
      </div>
    </I18nProvider>
  )
}

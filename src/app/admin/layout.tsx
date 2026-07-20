import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { LayoutDashboard, Users, KeySquare, Settings, LogOut } from 'lucide-react'
import { createCheckoutSession } from '../actions/stripe'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { I18nProvider } from '@/lib/i18n/client'
import { getTranslation, Locale } from '@/lib/i18n'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()

  // 1. Get User
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // 2. Get Profile & Business ID
  const { data: profile } = await supabase
    .from('profiles')
    .select('business_id, email, full_name, language')
    .eq('id', user.id)
    .single()

  if (!profile || !profile.business_id) redirect('/login')

  // 3. Get Business Data
  const { data: business } = await supabase
    .from('businesses')
    .select('*')
    .eq('id', profile.business_id)
    .single()

  if (!business) redirect('/login')

  const isActive = business.subscription_status === 'active'

  const handleLogout = async () => {
    'use server'
    const supabaseServer = await createClient()
    await supabaseServer.auth.signOut()
    redirect('/login')
  }

  const handleCheckout = async () => {
    'use server'
    await createCheckoutSession(business.id, profile.email)
  }

  const cookieStore = await cookies()
  const locale = (cookieStore.get('NEXT_LOCALE')?.value || profile.language || 'sv') as Locale
  const t = (key: string) => getTranslation(locale, key)

  return (
    <I18nProvider initialLocale={locale}>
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
          <NavLink href="/admin" icon={<LayoutDashboard size={18} />} exact>{t('admin.nav.dashboard')}</NavLink>
          <NavLink href="/admin/employees" icon={<Users size={18} />}>{t('admin.nav.employees')}</NavLink>
          <NavLink href="/admin/invites" icon={<KeySquare size={18} />}>{t('admin.nav.invites')}</NavLink>
          <NavLink href="/admin/settings" icon={<Settings size={18} />}>{t('admin.nav.settings')}</NavLink>
        </nav>

        <div className="p-4 border-t border-[var(--border-color)]">
          <form action={handleLogout}>
            <Button variant="ghost" className="w-full justify-start text-[var(--text-secondary)] hover:bg-gray-100 hover:text-[var(--text-primary)]" type="submit">
              <LogOut size={18} /> {t('admin.nav.signOut')}
            </Button>
          </form>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden bg-[var(--bg-secondary)]">
        {/* Header */}
        <header className="h-16 border-b border-[var(--border-color)] bg-white flex items-center justify-between px-6 shrink-0 z-10">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">{business.name}</h2>
            {isActive ? (
              <Badge variant="success">{t('admin.header.activeSubscription')}</Badge>
            ) : (
              <Badge variant="danger">{t('admin.header.inactiveSubscription')}</Badge>
            )}
          </div>
          <div className="text-sm font-medium text-[var(--text-secondary)]">
            {profile.full_name}
          </div>
        </header>

        {/* Subscription Banner */}
        {!isActive && (
          <div className="bg-[var(--danger)]/10 border-b border-[var(--danger)]/20 p-4 flex flex-col sm:flex-row items-center justify-between gap-4 px-6 shrink-0">
            <p className="text-[var(--danger)] font-medium text-sm">
              {t('admin.header.bannerMessage')}
            </p>
            <form action={handleCheckout}>
              <Button size="sm" variant="danger" type="submit">{t('admin.header.completePayment')}</Button>
            </form>
          </div>
        )}

        {/* Page Content */}
        <div className="flex-1 overflow-y-auto p-6 relative">
          {children}
        </div>
      </main>
    </div>
    </I18nProvider>
  )
}

function NavLink({ href, icon, children, exact = false }: { href: string, icon: React.ReactNode, children: React.ReactNode, exact?: boolean }) {
  // We can't use usePathname in a server component easily without a client wrapper, 
  // For now, we'll use a generic style without active states until a client wrapper is built.
  return (
    <Link href={href} className="flex items-center gap-3 px-4 py-2.5 rounded-md text-[var(--text-secondary)] hover:bg-[var(--accent-light)] hover:text-[var(--accent-primary)] transition-colors font-medium">
      {icon}
      {children}
    </Link>
  )
}

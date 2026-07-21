import { cookies } from 'next/headers'
import { I18nProvider } from '@/lib/i18n/client'
import { Locale } from '@/lib/i18n'
import DashboardLayoutClient from './DashboardLayoutClient'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies()
  const locale = (cookieStore.get('NEXT_LOCALE')?.value || 'sv') as Locale

  return (
    <I18nProvider initialLocale={locale}>
      <DashboardLayoutClient>{children}</DashboardLayoutClient>
    </I18nProvider>
  )
}

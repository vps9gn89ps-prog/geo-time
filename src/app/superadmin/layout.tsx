import { cookies } from 'next/headers'
import { I18nProvider } from '@/lib/i18n/client'
import { Locale } from '@/lib/i18n'
import SuperAdminLayoutClient from './SuperAdminLayoutClient'

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies()
  const locale = (cookieStore.get('NEXT_LOCALE')?.value || 'sv') as Locale

  return (
    <I18nProvider initialLocale={locale}>
      <SuperAdminLayoutClient>
        {children}
      </SuperAdminLayoutClient>
    </I18nProvider>
  )
}

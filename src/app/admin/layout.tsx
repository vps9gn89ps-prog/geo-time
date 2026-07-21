import Link from 'next/link'
import { cookies } from 'next/headers'
import { I18nProvider } from '@/lib/i18n/client'
import { getTranslation, Locale } from '@/lib/i18n'
import AdminLayoutClient from './AdminLayoutClient'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies()
  const locale = (cookieStore.get('NEXT_LOCALE')?.value || 'sv') as Locale

  return (
    <I18nProvider initialLocale={locale}>
      <AdminLayoutClient>
        {children}
      </AdminLayoutClient>
    </I18nProvider>
  )
}
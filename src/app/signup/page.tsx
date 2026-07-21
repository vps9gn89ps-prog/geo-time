import { Suspense } from 'react'
import SignupClient from './signup-client'

function SignupFallback() {
  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-[linear-gradient(180deg,#f8fff9_0%,#ffffff_55%,#effaf2_100%)] px-4 py-8">
      <div className="flex items-center gap-3 rounded-full border border-emerald-200 bg-white px-4 py-3 text-sm text-emerald-700 shadow-sm">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
        Laddar formuläret...
      </div>
    </main>
  )
}

export default function SignupPage() {
  return (
    <Suspense fallback={<SignupFallback />}>
      <SignupClient />
    </Suspense>
  )
}

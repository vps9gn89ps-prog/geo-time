import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Minimal middleware - no auth check, just pass through
// Auth is handled client-side on each dashboard page

export async function middleware(req: NextRequest) {
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'],
}
import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import type { NextRequest } from 'next/server'

// Exact paths that are public (no auth required)
const PUBLIC_PATHS = ['/', '/login', '/signup']

// Path prefixes that are public
const PUBLIC_PREFIXES = ['/api/', '/_next/', '/favicon']

function isPublic(pathname: string): boolean {
  if (PUBLIC_PATHS.includes(pathname)) return true
  if (PUBLIC_PREFIXES.some((p) => pathname.startsWith(p))) return true
  // Allow files with extensions (images, icons, etc.)
  if (pathname.includes('.')) return true
  return false
}

const ROLE_PATHS: Record<string, string> = {
  super_admin: '/superadmin',
  admin: '/admin',
  employee: '/dashboard',
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl

  // Allow public paths without auth check
  if (isPublic(pathname)) {
    return NextResponse.next()
  }

  // Create Supabase client to read session
  const res = NextResponse.next()

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase env vars in middleware')
    return NextResponse.redirect(new URL('/login', req.url))
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return req.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          res.cookies.set(name, value, options)
        })
      },
    },
  })

  try {
    const { data: { session }, error } = await supabase.auth.getSession()

    if (error || !session) {
      // Not authenticated - redirect to login
      const redirectUrl = new URL('/login', req.url)
      redirectUrl.searchParams.set('redirect', pathname)
      return NextResponse.redirect(redirectUrl)
    }

    // Get user role
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', session.user.id)
      .single()

    const role = profile?.role || 'employee'
    const dashboardPath = ROLE_PATHS[role] || '/dashboard'

    // Role-based access control - prevent wrong role accessing wrong dashboard
    if (pathname.startsWith('/superadmin') && role !== 'super_admin') {
      return NextResponse.redirect(new URL(dashboardPath, req.url))
    }

    if (pathname.startsWith('/admin') && role === 'employee') {
      return NextResponse.redirect(new URL('/dashboard', req.url))
    }

    if (pathname.startsWith('/dashboard') && (role === 'admin' || role === 'super_admin')) {
      return NextResponse.redirect(new URL(dashboardPath, req.url))
    }

    return res
  } catch (err) {
    console.error('Middleware error:', err)
    return NextResponse.redirect(new URL('/login', req.url))
  }
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'],
}
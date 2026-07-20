import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import type { NextRequest } from 'next/server'

// Paths that don't require auth
const PUBLIC_PATHS = ['/', '/login', '/signup', '/api/']

// Role-based dashboard paths
const ROLE_PATHS: Record<string, string> = {
  super_admin: '/superadmin',
  admin: '/admin',
  employee: '/dashboard',
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl

  // Allow public paths
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/') || pathname.startsWith(p))) {
    return NextResponse.next()
  }

  // Allow Next.js internals
  if (pathname.startsWith('/_next') || pathname.startsWith('/favicon') || pathname.includes('.')) {
    return NextResponse.next()
  }

  // Create Supabase client
  const res = NextResponse.next()

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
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
    }
  )

  try {
    const { data: { session }, error } = await supabase.auth.getSession()

    if (error || !session) {
      // Not authenticated - redirect to login
      const redirectUrl = req.nextUrl.clone()
      redirectUrl.pathname = '/login'
      redirectUrl.searchParams.set('redirect', pathname)
      return NextResponse.redirect(redirectUrl)
    }

    // Get user role from profiles
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', session.user.id)
      .single()

    const role = profile?.role || 'employee'
    const dashboardPath = ROLE_PATHS[role] || '/dashboard'

    // If user is on the login/signup page but already logged in, redirect to dashboard
    if (pathname === '/login' || pathname === '/signup') {
      const redirectUrl = req.nextUrl.clone()
      redirectUrl.pathname = dashboardPath
      return NextResponse.redirect(redirectUrl)
    }

    // Role-based access control
    // Prevent employees from accessing admin/superadmin pages
    if (pathname.startsWith('/admin') && role === 'employee') {
      const redirectUrl = req.nextUrl.clone()
      redirectUrl.pathname = '/dashboard'
      return NextResponse.redirect(redirectUrl)
    }

    if (pathname.startsWith('/superadmin') && role !== 'super_admin') {
      const redirectUrl = req.nextUrl.clone()
      redirectUrl.pathname = role === 'admin' ? '/admin' : '/dashboard'
      return NextResponse.redirect(redirectUrl)
    }

    // Prevent admins from accessing employee dashboard
    if (pathname.startsWith('/dashboard') && role !== 'employee') {
      const redirectUrl = req.nextUrl.clone()
      redirectUrl.pathname = dashboardPath
      return NextResponse.redirect(redirectUrl)
    }

    return res
  } catch (err) {
    console.error('Middleware error:', err)
    const redirectUrl = req.nextUrl.clone()
    redirectUrl.pathname = '/login'
    return NextResponse.redirect(redirectUrl)
  }
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'],
}

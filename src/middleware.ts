import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const path = request.nextUrl.pathname

  // Protected routes
  const isAdminRoute = path.startsWith('/admin')
  const isEmployeeRoute = path.startsWith('/dashboard') || path.startsWith('/settings')
  const isSuperAdminRoute = path.startsWith('/superadmin')

  if (isAdminRoute || isEmployeeRoute || isSuperAdminRoute) {
    if (!user) {
      return NextResponse.redirect(new URL('/login', request.url))
    }

    // Fetch user role from profiles
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (!profile) {
      return NextResponse.redirect(new URL('/login', request.url))
    }

    const role = profile.role

    // Superadmin route: only super_admin may access
    if (isSuperAdminRoute && role !== 'super_admin') {
      if (role === 'admin') return NextResponse.redirect(new URL('/admin', request.url))
      if (role === 'employee') return NextResponse.redirect(new URL('/dashboard', request.url))
      return NextResponse.redirect(new URL('/login', request.url))
    }

    // Admin routes: allow admin and super_admin
    if (isAdminRoute && role !== 'admin' && role !== 'super_admin') {
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }

    // Employee routes: allow only employees (super_admin should be at /superadmin)
    if (isEmployeeRoute) {
      if (role === 'super_admin') return NextResponse.redirect(new URL('/superadmin', request.url))
      if (role !== 'employee') return NextResponse.redirect(new URL('/admin', request.url))
    }
  }

  // Redirect authenticated users away from auth pages
  if (user && (path === '/login' || path === '/signup')) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (profile?.role === 'admin') {
      return NextResponse.redirect(new URL('/admin', request.url))
    } else if (profile?.role === 'employee') {
      return NextResponse.redirect(new URL('/dashboard', request.url))
    } else if (profile?.role === 'super_admin') {
      return NextResponse.redirect(new URL('/superadmin', request.url))
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * Feel free to modify this pattern to include more paths.
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}

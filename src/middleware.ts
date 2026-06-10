import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request: { headers: request.headers } })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()
  const pathname = request.nextUrl.pathname

  // 비로그인 → /login
  if (!user) {
    if (pathname === '/login') return response
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // 로그인 상태에서 /login 접근 → 홈으로
  if (pathname === '/login') {
    return NextResponse.redirect(new URL('/', request.url))
  }

  // 관리자 라우트 접근 시 role 확인
  if (pathname.startsWith('/admin')) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single()

    if (!profile || profile.role !== 'admin') {
      return NextResponse.redirect(new URL('/workout', request.url))
    }
    return response
  }

  // /onboarding 은 패스
  if (pathname === '/onboarding') return response

  // 유저 라우트 접근 시 셋업 완료 여부 확인
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, is_setup_complete')
    .eq('id', user.id)
    .single()

  if (profile?.role === 'admin') {
    // 관리자가 유저 페이지 접근 시 관리자 대시보드로
    if (!pathname.startsWith('/admin')) {
      return NextResponse.redirect(new URL('/admin/status', request.url))
    }
  } else if (profile && !profile.is_setup_complete) {
    return NextResponse.redirect(new URL('/onboarding', request.url))
  }

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest.json|icons|sw.js|.*\\.png|.*\\.svg).*)',
  ],
}

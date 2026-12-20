import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// Refreshes the session cookie and keeps signed-out visitors away from private pages.
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return new NextResponse('Server is not configured.', { status: 503 });
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;

  if (!user && path !== '/sign-in') {
    const target = request.nextUrl.clone();
    target.pathname = '/sign-in';
    target.search = '';
    return NextResponse.redirect(target);
  }
  if (user && path === '/sign-in') {
    const target = request.nextUrl.clone();
    target.pathname = '/dashboard';
    target.search = '';
    return NextResponse.redirect(target);
  }
  return response;
}

export const config = {
  matcher: [
    '/sign-in',
    '/dashboard/:path*',
    '/onboarding/:path*',
    '/upload/:path*',
    '/designer/:path*',
    '/invoices/:path*',
    '/settings/:path*',
    '/templates/:path*',
  ],
};

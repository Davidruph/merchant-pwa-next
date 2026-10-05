import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { configured, supabaseConfig } from '@/lib/supabase/config';
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  response.headers.set('Cache-Control', 'private, no-store');
  const protectedRoute = /^\/(fulfilment|rider|guide|support|admin|onboarding|legal|merchant|dashboard|money-owed|orders|customers|more|expenses|analytics|payments|activity|settings)(\/|$)/.test(request.nextUrl.pathname);
  function loginRedirect() {
    const redirect = NextResponse.redirect(new URL('/login', request.url));
    response.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie));
    redirect.headers.set('Cache-Control', 'private, no-store');
    return redirect;
  }
  if (!configured()) return protectedRoute ? loginRedirect() : response;
  const { url, key } = supabaseConfig();
  const client = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values) {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        response.headers.set('Cache-Control', 'private, no-store');
        values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await client.auth.getClaims();
  if (protectedRoute && !data?.claims) return loginRedirect();
  return response;
}
export const config = { matcher: ['/fulfilment', '/rider', '/guide', '/support/:path*', '/admin/:path*', '/', '/login', '/onboarding', '/merchant/:path*', '/auth/:path*', '/legal/:path*', '/dashboard', '/money-owed/:path*', '/orders/:path*', '/customers/:path*', '/more', '/expenses', '/analytics', '/payments', '/activity', '/settings/:path*'] };

import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { supabaseEnv } from '@/lib/env';

/** Renueva la sesión de Supabase y manda a /login a quien no haya entrado. */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = supabaseEnv();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
      },
    },
  });

  // getUser valida el token contra Supabase; getSession solo leería la cookie.
  const { data } = await supabase.auth.getUser();
  const isLogin = request.nextUrl.pathname === '/login';

  if (!data.user && !isLogin) return redirectTo('/login');
  if (data.user && isLogin) return redirectTo('/');
  return response;

  function redirectTo(pathname: string) {
    const redirect = NextResponse.redirect(new URL(pathname, request.url));
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    redirect.headers.set('Cache-Control', 'private, no-store');
    return redirect;
  }
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|manifest.webmanifest|.*\\.(?:png|svg|ico|webp|woff2)$).*)'],
};

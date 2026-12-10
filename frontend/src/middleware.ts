import { NextResponse, type NextRequest } from 'next/server';

const PROTECTED_CUSTOMER_PREFIXES = ['/compte'];
const PUBLIC_CUSTOMER_ROUTES = ['/compte/connexion', '/compte/inscription'];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (PUBLIC_CUSTOMER_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`))) {
    return NextResponse.next();
  }

  const isCustomerProtected = PROTECTED_CUSTOMER_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  const isAdminProtected = pathname === '/admin' || pathname.startsWith('/admin/');

  if (isCustomerProtected || isAdminProtected) {
    const suffix = process.env.COOKIE_SUFFIX || '';
    const hasAccess = req.cookies.has(`sb_access${suffix}`);
    const hasRefresh = req.cookies.has(`sb_refresh${suffix}`);
    if (!hasAccess && !hasRefresh) {
      const loginUrl = new URL('/compte/connexion', req.url);
      loginUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/compte/:path*', '/admin/:path*'],
};

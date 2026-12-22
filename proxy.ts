import { NextResponse, type NextRequest } from 'next/server';
import { LOCAL_CONNECT_SOURCES } from '@tensorpass/aiconnect/local-connection';

// The chat holds a visitor's conversation, so the pages limit where any script could send it.
export function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const development = process.env.NODE_ENV === 'development';
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ''}`,
    // React writes positions in the sky as style attributes, which a nonce cannot cover.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    // OpenRouter and TensorPass answer visitors without a wallet. The rest is the TensorPass app on a phone.
    `connect-src 'self' https://openrouter.ai https://plan.tensorpass.app ${LOCAL_CONNECT_SOURCES.join(' ')}${development ? ' ws://localhost:*' : ''}`,
    "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ].join('; ');
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', policy);
  return response;
}

export const config = { matcher: [{ source: '/((?!api|_next/static|_next/image|favicon.ico|icon|.*\\.txt).*)', missing: [{ type: 'header', key: 'next-router-prefetch' }] }] };

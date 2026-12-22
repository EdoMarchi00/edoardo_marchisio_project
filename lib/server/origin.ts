import 'server-only';

/** The address links are built on. Set SITE_URL in production, so that a forged Host header changes nothing. */
export const fixedOrigin = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
export function siteOrigin(request: Request): string {
  return (fixedOrigin || new URL(request.url).origin).replace(/\/$/, '');
}

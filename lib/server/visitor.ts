import 'server-only';
import { createRateLimit, visitorAddress } from '@/lib/ai/rateLimit.mjs';

// The header the host itself sets and overwrites. Vercel and most proxies set x-real-ip.
const HEADER = process.env.TRUSTED_IP_HEADER ?? 'x-real-ip';
const limits = { mcp: createRateLimit({ limit: 60 }), cities: createRateLimit({ limit: 120 }) };
export const takeTurn = (name: keyof typeof limits, headers: Headers) => limits[name](visitorAddress(headers, HEADER));

import { tooManyRequests } from '@/lib/ai/rateLimit.mjs';
import { searchCities } from '@/lib/server/cities';
import { takeTurn } from '@/lib/server/visitor';

export function GET(request: Request) {
  const turn = takeTurn('cities', request.headers);
  if (!turn.ok) return tooManyRequests(turn.retryAfterSeconds);
  const query = (new URL(request.url).searchParams.get('q') ?? '').slice(0, 60);
  return Response.json(searchCities(query, 8), { headers: { 'Cache-Control': 'public, max-age=86400' } });
}

import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { tooManyRequests } from '@/lib/ai/rateLimit.mjs';
import { buildMcpServer } from '@/lib/server/mcp';
import { siteOrigin } from '@/lib/server/origin';
import { takeTurn } from '@/lib/server/visitor';

const MAX_BODY = 16 * 1024;

// Stateless: a new server and transport for each request, so any copy of the site can answer it.
export async function POST(request: Request) {
  const turn = takeTurn('mcp', request.headers);
  if (!turn.ok) return tooManyRequests(turn.retryAfterSeconds);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, maxRequestBodySize: MAX_BODY });
  await buildMcpServer(siteOrigin(request)).connect(transport);
  return transport.handleRequest(request);
}

const notAllowed = () => Response.json({ error: 'Method not allowed' }, { status: 405, headers: { Allow: 'POST' } });
export const GET = notAllowed;
export const DELETE = notAllowed;

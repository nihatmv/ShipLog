import { normalize } from './github/normalize.js';
import { verifySignature } from './github/verify.js';
import { NotionSink } from './sinks/notion.js';
import { TelegramSink } from './sinks/telegram.js';
import type { Sink } from './sinks/types.js';
import type { Env, ShipLogEvent } from './types.js';

/** GitHub retries deliveries; KV remembers the ids we already handled. */
const DEDUPE_TTL_SECONDS = 60 * 60 * 24;

function buildSinks(env: Env): Sink[] {
  const sinks: Sink[] = [new TelegramSink(env.TELEGRAM_BOT_TOKEN, env.TELEGRAM_CHAT_ID)];
  if (env.NOTION_ENABLED === '1' && env.NOTION_TOKEN && env.NOTION_DATABASE_ID) {
    sinks.push(new NotionSink(env.NOTION_TOKEN, env.NOTION_DATABASE_ID));
  }
  return sinks;
}

/** Deliver to every sink; one failing sink must not stop the others. */
async function fanOut(sinks: Sink[], event: ShipLogEvent): Promise<void> {
  const results = await Promise.allSettled(sinks.map((s) => s.send(event)));
  results.forEach((r, i) => {
    if (r.status === 'rejected') {
      console.error(`sink ${sinks[i]?.name} failed:`, r.reason);
    }
  });
}

async function handleWebhook(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  // The signature covers the exact bytes GitHub sent, so never re-serialize.
  const raw = await request.text();

  const valid = await verifySignature(
    raw,
    request.headers.get('x-hub-signature-256'),
    env.GITHUB_WEBHOOK_SECRET,
  );
  if (!valid) return new Response('invalid signature', { status: 401 });

  const eventName = request.headers.get('x-github-event') ?? '';
  const deliveryId = request.headers.get('x-github-delivery') ?? '';

  if (eventName === 'ping') return new Response('pong', { status: 200 });

  if (deliveryId && (await env.DEDUPE.get(deliveryId))) {
    return new Response('duplicate delivery, ignored', { status: 200 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response('malformed json', { status: 400 });
  }

  const event = normalize(eventName, payload);
  // Unhandled or deliberately filtered events are a success, not an error —
  // a non-2xx would make GitHub mark the whole webhook as failing.
  if (!event) return new Response('ignored', { status: 200 });

  // Record the id only once we've committed to sending. Marking it earlier would
  // burn it on a request we rejected, and GitHub reuses the id when you r edeliver.
  if (deliveryId) {
    await env.DEDUPE.put(deliveryId, '1', { expirationTtl: DEDUPE_TTL_SECONDS });
  }

  // Answer GitHub immediately; delivery continues after the response.
  ctx.waitUntil(fanOut(buildSinks(env), event));
  return new Response('ok', { status: 200 });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/health') {
      return new Response('ok', { status: 200 });
    }
    if (request.method === 'POST' && url.pathname === '/webhook') {
      return handleWebhook(request, env, ctx);
    }
    return new Response('not found', { status: 404 });
  },
} satisfies ExportedHandler<Env>;

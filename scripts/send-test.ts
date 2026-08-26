/**
 * Send a correctly-signed fake webhook at a running ShipLog.
 *
 *   GITHUB_WEBHOOK_SECRET=... npx tsx scripts/send-test.ts [url] [push|pr|merged]
 *
 * Defaults to http://localhost:8787/webhook and a push event.
 */
import { createHmac, randomUUID } from 'node:crypto';
import { prPayload, pushPayload } from '../test/fixtures.js';

const url = process.argv[2] ?? 'http://localhost:8787/webhook';
const kind = process.argv[3] ?? 'push';
const secret = process.env.GITHUB_WEBHOOK_SECRET;

if (!secret) {
  console.error('Set GITHUB_WEBHOOK_SECRET to the same value the Worker uses.');
  process.exit(1);
}

const cases = {
  push: { event: 'push', payload: pushPayload() },
  pr: { event: 'pull_request', payload: prPayload() },
  merged: {
    event: 'pull_request',
    payload: prPayload({ action: 'closed' }, { merged: true, merged_by: { login: 'brother' } }),
  },
} as const;

const picked = cases[kind as keyof typeof cases];
if (!picked) {
  console.error(`Unknown kind "${kind}". Use one of: ${Object.keys(cases).join(', ')}`);
  process.exit(1);
}

const body = JSON.stringify(picked.payload);
const signature = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;

const res = await fetch(url, {
  method: 'POST',
  headers: {
    'content-type': 'application/json',
    'x-github-event': picked.event,
    'x-github-delivery': randomUUID(),
    'x-hub-signature-256': signature,
  },
  body,
});

console.log(`${res.status} ${await res.text()}`);

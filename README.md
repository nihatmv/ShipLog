# ShipLog

Your GitHub commits and pull requests, piped into one shared Telegram group — so
you and your brother can see what each other is actually shipping.

```
GitHub repos ──webhook──▶ Cloudflare Worker ──▶ Telegram group
              (HMAC signed)   /webhook              (one message per event)
```

Tracks **pushes** and **pull requests** (opened / merged / closed / reopened /
ready-for-review). Noise like `synchronize`, label changes, bot commits, tag
pushes and branch deletions is filtered out.

## What the messages look like

```
🚀 nmammadli/ShipLog · main
nmammadli pushed 2 commits

• a1b2c3d add webhook verifier
• e4f5g6h telegram sink

view diff
```

```
✅ nmammadli/ShipLog
brother merged PR #12 — Notion sink  (+340 −27)
feat/notion → main
```

## Setup

### 1. Telegram bot

1. Message [@BotFather](https://t.me/BotFather) → `/newbot` → copy the token.
2. Create a group, add the bot to it, and post any message.
3. Get the chat id:
   ```sh
   curl -s "https://api.telegram.org/bot<TOKEN>/getUpdates" | grep -o '"chat":{"id":[-0-9]*'
   ```
   Group ids are negative, e.g. `-1001234567890`.

### 2. Deploy the Worker

```sh
npm install
npx wrangler kv namespace create SHIPLOG_DEDUPE   # paste the id into wrangler.toml
npx wrangler deploy
```

Then set the secrets (pick a long random string for the webhook secret and keep it —
both of you need the same one):

```sh
npx wrangler secret put GITHUB_WEBHOOK_SECRET
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_CHAT_ID
```

### 3. Point your repos at it

```sh
GITHUB_TOKEN=ghp_xxx \
SHIPLOG_URL=https://shiplog.<you>.workers.dev/webhook \
GITHUB_WEBHOOK_SECRET=<same-secret> \
npm run register-hooks
```

The PAT needs `repo` + `admin:repo_hook`. It walks every non-archived repo you own
and adds the hook; run it again any time you create repos — it patches rather than
duplicates. Useful flags: `--dry-run`, `--include-forks`, `--repo owner/name`.

Your brother runs the exact same command with **his** PAT, the **same** Worker URL
and the **same** secret. That is all the setup he needs.

**Adding a second person?** Send them [JOIN.md](JOIN.md) — it has a ready-made
prompt they can hand straight to Claude, plus the two values you need to give them.

## Local development

```sh
cp .dev.vars.example .dev.vars   # fill in real values
npx wrangler dev                 # serves http://localhost:8787
GITHUB_WEBHOOK_SECRET=... npx tsx scripts/send-test.ts http://localhost:8787/webhook push
```

`send-test.ts` also accepts `pr` and `merged`. A real message should land in the group.

```sh
npm test        # unit tests: signature verify, normalization, formatting
npm run typecheck
```

## How it works

| File | Role |
| --- | --- |
| [src/index.ts](src/index.ts) | Routes `/webhook` and `/health`; verify → dedupe → normalize → fan out |
| [src/github/verify.ts](src/github/verify.ts) | HMAC-SHA256 over the **raw** body, constant-time compare |
| [src/github/normalize.ts](src/github/normalize.ts) | GitHub payload → `ShipLogEvent`, plus all noise filtering |
| [src/format.ts](src/format.ts) | `ShipLogEvent` → Telegram HTML (pure, unit-tested) |
| [src/sinks/telegram.ts](src/sinks/telegram.ts) | Posts to the Bot API |
| [src/types.ts](src/types.ts) | `ShipLogEvent` — the one shape everything agrees on |

Notes on the details that bite:

- The signature covers the exact bytes GitHub sent, so the body is read as text and
  never re-serialized.
- Unhandled or filtered events return **200**, not an error — a non-2xx makes GitHub
  mark the whole webhook as failing.
- Telegram delivery happens in `ctx.waitUntil`, so GitHub gets its response immediately.
- Redeliveries are dropped by `X-GitHub-Delivery` id, held in KV for 24h.
- Messages use `parse_mode: HTML` (three characters to escape) rather than MarkdownV2
  (eighteen, and a single stray `.` returns a 400).

## Adding Notion later

Write a class implementing `Sink` in [src/sinks/notion.ts](src/sinks/notion.ts) —
the stub documents the API call — then set `NOTION_ENABLED = "1"` in
[wrangler.toml](wrangler.toml) and add the `NOTION_TOKEN` / `NOTION_DATABASE_ID`
secrets. Nothing upstream of the sink changes. Sinks fan out with
`Promise.allSettled`, so a broken Notion write can't stop the Telegram message.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| No messages at all | GitHub → repo Settings → Webhooks → Recent Deliveries. Red = look at the response body. |
| `401 invalid signature` | The secret in `wrangler secret` and the one used by `register-hooks` differ. |
| Telegram `400 Bad Request` | `npx wrangler tail` — usually a bad chat id or the bot was never added to the group. |
| Nothing for a merged PR | Merges arrive as `action: closed` with `merged: true`; confirm `pull_request` is in the hook's events. |

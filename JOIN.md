# Paste this into Claude

You'll need two values from whoever set up ShipLog — the Worker URL and the
webhook secret. Ask them, don't guess. Then clone this repo, `cd` into it, and
paste the block below into Claude as-is.

```
Set up ShipLog in this repo so my own GitHub commits and PRs post to the
existing shared Telegram group. I am NOT deploying a new Worker — one already
exists and I'm only registering my repos against it.

1. Run `npm install`.
2. Help me create a GitHub Personal Access Token: I'll go to
   https://github.com/settings/tokens/new myself and generate a classic token
   with exactly the `repo` and `admin:repo_hook` scopes (or a fine-grained
   token with "Webhooks: Read and write" on the repos I pick). Tell me which
   button to click; don't ask me to paste the token into the chat.
3. Help me create a `.shiplog-env` file (it's already gitignored) with:
     export GITHUB_TOKEN=<the token I generate in step 2>
     export SHIPLOG_URL=<the URL I was given>
     export GITHUB_WEBHOOK_SECRET=<the secret I was given>
   Tell me exactly what to paste in; don't write placeholder values I might
   forget to fill in — pause and wait for me to fill them in myself.
4. Run `npm run register-hooks -- --dry-run` first, show me the repo list,
   then run `npm run register-hooks` for real once I confirm it looks right.
5. Verify it actually works end to end (not just that the script reported
   success): source .shiplog-env and run
   `npx tsx scripts/send-test.ts "$SHIPLOG_URL" push`, confirm it prints
   `200 ok`, and ask me to confirm a message appeared in the Telegram group.
6. Remind me to revoke the token at https://github.com/settings/tokens once
   step 5 passes — it's only needed during setup, never again unless I add
   a new repo later.
```

That's it. No Cloudflare access, no Telegram bot token, no deploying anything —
those already exist and are shared by everyone in the group.

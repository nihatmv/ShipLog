/**
 * Add (or update) the ShipLog webhook on every repo you own.
 *
 *   GITHUB_TOKEN=ghp_xxx \
 *   SHIPLOG_URL=https://shiplog.you.workers.dev/webhook \
 *   GITHUB_WEBHOOK_SECRET=... \
 *   npm run register-hooks -- [--dry-run] [--include-forks] [--repo owner/name]
 *
 * The PAT needs `repo` and `admin:repo_hook`. Idempotent: an existing ShipLog
 * hook pointing at the same URL is patched rather than duplicated.
 */

const API = 'https://api.github.com';
const EVENTS = ['push', 'pull_request'];

const token = process.env.GITHUB_TOKEN;
const url = process.env.SHIPLOG_URL;
const secret = process.env.GITHUB_WEBHOOK_SECRET;

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const includeForks = args.includes('--include-forks');
const onlyRepo = args[args.indexOf('--repo') + 1];
const repoFilter = args.includes('--repo') ? onlyRepo : undefined;

if (!token || !url || !secret) {
  console.error(
    'Missing env. Required: GITHUB_TOKEN, SHIPLOG_URL, GITHUB_WEBHOOK_SECRET.',
  );
  process.exit(1);
}

interface Repo {
  full_name: string;
  fork: boolean;
  archived: boolean;
  permissions?: { admin?: boolean };
}

interface Hook {
  id: number;
  config: { url?: string };
}

async function gh<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
      'x-github-api-version': '2022-11-28',
      'user-agent': 'shiplog-register-hooks',
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...init.headers,
    },
  });
  if (!res.ok) {
    throw new Error(`${init.method ?? 'GET'} ${path} -> ${res.status} ${await res.text()}`);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

async function listRepos(): Promise<Repo[]> {
  const all: Repo[] = [];
  for (let page = 1; ; page++) {
    const batch = await gh<Repo[]>(
      `/user/repos?per_page=100&affiliation=owner&page=${page}`,
    );
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

const hookConfig = {
  url,
  content_type: 'json',
  secret,
  insecure_ssl: '0',
};

async function ensureHook(repo: string): Promise<'created' | 'updated' | 'unchanged'> {
  const hooks = await gh<Hook[]>(`/repos/${repo}/hooks?per_page=100`);
  const existing = hooks.find((h) => h.config.url === url);

  if (dryRun) return existing ? 'unchanged' : 'created';

  if (existing) {
    await gh(`/repos/${repo}/hooks/${existing.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ active: true, events: EVENTS, config: hookConfig }),
    });
    return 'updated';
  }

  await gh(`/repos/${repo}/hooks`, {
    method: 'POST',
    body: JSON.stringify({ name: 'web', active: true, events: EVENTS, config: hookConfig }),
  });
  return 'created';
}

async function main(): Promise<void> {
  let repos = repoFilter
    ? [{ full_name: repoFilter, fork: false, archived: false } as Repo]
    : await listRepos();

  if (!repoFilter) {
    repos = repos.filter((r) => !r.archived && (includeForks || !r.fork));
  }

  console.log(`${dryRun ? '[dry run] ' : ''}${repos.length} repo(s) → ${url}\n`);

  let failed = 0;
  for (const r of repos) {
    try {
      const action = await ensureHook(r.full_name);
      console.log(`  ✓ ${r.full_name} (${action})`);
    } catch (err) {
      failed++;
      console.error(`  ✗ ${r.full_name}: ${(err as Error).message.split('\n')[0]}`);
    }
  }

  console.log(`\nDone. ${repos.length - failed} ok, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

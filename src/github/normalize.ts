import type { PrAction, PushEvent, PrEvent, ShipLogEvent } from '../types.js';
import type { GhPushPayload, GhPullRequestPayload, GhUser } from './payloads.js';

/** PR actions worth a message. `synchronize`, `labeled`, `edited`, etc. are pure noise. */
const PR_ACTIONS = new Set(['opened', 'closed', 'reopened', 'ready_for_review']);

export function isBot(user: GhUser | null | undefined): boolean {
  if (!user) return false;
  return user.type === 'Bot' || user.login.endsWith('[bot]');
}

/** `refs/heads/main` -> `main`. Leaves anything unexpected untouched. */
export function shortRef(ref: string): string {
  return ref.replace(/^refs\/(heads|tags)\//, '');
}

function normalizePush(p: GhPushPayload): PushEvent | null {
  // Branch/tag deletions carry no commits and read as noise in a feed.
  if (p.deleted) return null;
  if (!p.commits || p.commits.length === 0) return null;
  if (isBot(p.sender)) return null;
  // Tag pushes duplicate commits already reported on the branch push.
  if (p.ref.startsWith('refs/tags/')) return null;

  const commits = p.commits.map((c) => ({
    sha: c.id,
    message: c.message,
    url: c.url,
    author: c.author?.username || c.author?.name || p.sender.login,
  }));

  return {
    kind: 'push',
    repo: p.repository.full_name,
    branch: shortRef(p.ref),
    author: p.sender.login,
    commits,
    totalCommits: commits.length,
    compareUrl: p.compare,
    forced: Boolean(p.forced),
  };
}

function normalizePullRequest(p: GhPullRequestPayload): PrEvent | null {
  if (!PR_ACTIONS.has(p.action)) return null;
  if (isBot(p.sender)) return null;

  const pr = p.pull_request;
  // Drafts are work-in-progress; they announce themselves via `ready_for_review`.
  if (p.action === 'opened' && pr.draft) return null;

  // "merged" is not an action GitHub sends — it's a close with `merged: true`.
  let action: PrAction;
  if (p.action === 'closed') {
    action = pr.merged ? 'merged' : 'closed';
  } else {
    action = p.action as PrAction;
  }

  // Credit the merge to whoever pressed the button, not the PR author.
  const author =
    action === 'merged' ? pr.merged_by?.login ?? p.sender.login : pr.user.login;

  return {
    kind: 'pr',
    repo: p.repository.full_name,
    action,
    number: pr.number,
    title: pr.title,
    author,
    url: pr.html_url,
    branch: pr.head.ref,
    baseBranch: pr.base.ref,
    additions: pr.additions,
    deletions: pr.deletions,
    changedFiles: pr.changed_files,
  };
}

/**
 * Turn a raw GitHub webhook body into a ShipLogEvent.
 * Returns `null` for events that are valid but not worth announcing.
 */
export function normalize(eventName: string, payload: unknown): ShipLogEvent | null {
  switch (eventName) {
    case 'push':
      return normalizePush(payload as GhPushPayload);
    case 'pull_request':
      return normalizePullRequest(payload as GhPullRequestPayload);
    default:
      return null;
  }
}

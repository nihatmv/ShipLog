import type { GhPushPayload, GhPullRequestPayload } from '../src/github/payloads.js';

export function pushPayload(over: Partial<GhPushPayload> = {}): GhPushPayload {
  return {
    ref: 'refs/heads/main',
    before: '0'.repeat(40),
    after: 'a'.repeat(40),
    created: false,
    deleted: false,
    forced: false,
    compare: 'https://github.com/nmammadli/ShipLog/compare/abc...def',
    commits: [
      {
        id: 'a1b2c3d4e5f6a7b8c9d0',
        message: 'add webhook verifier\n\nlonger body text',
        url: 'https://github.com/nmammadli/ShipLog/commit/a1b2c3d',
        author: { name: 'Nurlan', username: 'nmammadli' },
        distinct: true,
      },
      {
        id: 'e4f5g6h7i8j9k0l1m2n3',
        message: 'telegram sink',
        url: 'https://github.com/nmammadli/ShipLog/commit/e4f5g6h',
        author: { name: 'Nurlan', username: 'nmammadli' },
        distinct: true,
      },
    ],
    head_commit: null,
    repository: { full_name: 'nmammadli/ShipLog' },
    pusher: { name: 'nmammadli' },
    sender: { login: 'nmammadli', type: 'User' },
    ...over,
  };
}

export function prPayload(
  over: Partial<GhPullRequestPayload> = {},
  prOver: Partial<GhPullRequestPayload['pull_request']> = {},
): GhPullRequestPayload {
  return {
    action: 'opened',
    number: 12,
    pull_request: {
      number: 12,
      title: 'Notion sink',
      html_url: 'https://github.com/nmammadli/ShipLog/pull/12',
      merged: false,
      draft: false,
      user: { login: 'nmammadli', type: 'User' },
      head: { ref: 'feat/notion' },
      base: { ref: 'main' },
      additions: 340,
      deletions: 27,
      changed_files: 8,
      merged_by: null,
      ...prOver,
    },
    repository: { full_name: 'nmammadli/ShipLog' },
    sender: { login: 'nmammadli', type: 'User' },
    ...over,
  };
}

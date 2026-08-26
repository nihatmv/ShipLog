import { describe, expect, it } from 'vitest';
import { normalize, shortRef, isBot } from '../src/github/normalize.js';
import { prPayload, pushPayload } from './fixtures.js';

describe('shortRef', () => {
  it('strips heads and tags prefixes', () => {
    expect(shortRef('refs/heads/main')).toBe('main');
    expect(shortRef('refs/heads/feat/a-b')).toBe('feat/a-b');
    expect(shortRef('refs/tags/v1.0')).toBe('v1.0');
  });
});

describe('isBot', () => {
  it('detects bots by type and login suffix', () => {
    expect(isBot({ login: 'dependabot[bot]' })).toBe(true);
    expect(isBot({ login: 'x', type: 'Bot' })).toBe(true);
    expect(isBot({ login: 'nmammadli', type: 'User' })).toBe(false);
  });
});

describe('normalize push', () => {
  it('maps a normal push', () => {
    const e = normalize('push', pushPayload());
    expect(e).toMatchObject({
      kind: 'push',
      repo: 'nmammadli/ShipLog',
      branch: 'main',
      author: 'nmammadli',
      totalCommits: 2,
      forced: false,
    });
  });

  it('ignores branch deletions, empty pushes, tags and bots', () => {
    expect(normalize('push', pushPayload({ deleted: true }))).toBeNull();
    expect(normalize('push', pushPayload({ commits: [] }))).toBeNull();
    expect(normalize('push', pushPayload({ ref: 'refs/tags/v1.0' }))).toBeNull();
    expect(
      normalize('push', pushPayload({ sender: { login: 'dependabot[bot]' } })),
    ).toBeNull();
  });
});

describe('normalize pull_request', () => {
  it('maps an opened PR', () => {
    expect(normalize('pull_request', prPayload())).toMatchObject({
      kind: 'pr',
      action: 'opened',
      number: 12,
      title: 'Notion sink',
      author: 'nmammadli',
      branch: 'feat/notion',
      baseBranch: 'main',
    });
  });

  it('maps closed+merged to the merged action and credits the merger', () => {
    const e = normalize(
      'pull_request',
      prPayload({ action: 'closed' }, { merged: true, merged_by: { login: 'brother' } }),
    );
    expect(e).toMatchObject({ action: 'merged', author: 'brother' });
  });

  it('maps closed without merge to closed, credited to the PR author', () => {
    const e = normalize('pull_request', prPayload({ action: 'closed' }));
    expect(e).toMatchObject({ action: 'closed', author: 'nmammadli' });
  });

  it('ignores noisy actions and freshly opened drafts', () => {
    expect(normalize('pull_request', prPayload({ action: 'synchronize' }))).toBeNull();
    expect(normalize('pull_request', prPayload({ action: 'labeled' }))).toBeNull();
    expect(normalize('pull_request', prPayload({}, { draft: true }))).toBeNull();
  });

  it('announces a draft once it is marked ready', () => {
    const e = normalize(
      'pull_request',
      prPayload({ action: 'ready_for_review' }, { draft: false }),
    );
    expect(e).toMatchObject({ action: 'ready_for_review' });
  });
});

describe('normalize other events', () => {
  it('returns null for events ShipLog does not handle', () => {
    expect(normalize('issues', {})).toBeNull();
    expect(normalize('star', {})).toBeNull();
  });
});

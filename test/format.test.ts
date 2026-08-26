import { describe, expect, it } from 'vitest';
import { esc, formatEvent, subject } from '../src/format.js';
import { normalize } from '../src/github/normalize.js';
import type { PushEvent, ShipLogEvent } from '../src/types.js';
import { prPayload, pushPayload } from './fixtures.js';

const asEvent = (e: ShipLogEvent | null): ShipLogEvent => {
  if (!e) throw new Error('expected an event');
  return e;
};

describe('esc', () => {
  it('escapes the three HTML entities without double-encoding', () => {
    expect(esc('a & b')).toBe('a &amp; b');
    expect(esc('<script>')).toBe('&lt;script&gt;');
    expect(esc('fix: A<B & C>D')).toBe('fix: A&lt;B &amp; C&gt;D');
  });

  it('leaves dots and markdown punctuation alone (HTML mode, not MarkdownV2)', () => {
    expect(esc('bump v1.2.3 (final) *really*')).toBe('bump v1.2.3 (final) *really*');
  });
});

describe('subject', () => {
  it('takes only the first line', () => {
    expect(subject('title\n\nbody here')).toBe('title');
  });

  it('caps long subjects with an ellipsis', () => {
    const out = subject('x'.repeat(200));
    expect(out.length).toBe(100);
    expect(out.endsWith('…')).toBe(true);
  });
});

describe('formatEvent push', () => {
  it('renders repo, branch, author and commit lines', () => {
    const text = formatEvent(asEvent(normalize('push', pushPayload())));
    expect(text).toContain('🚀 <b>nmammadli/ShipLog</b> · <code>main</code>');
    expect(text).toContain('<b>nmammadli</b> pushed 2 commits');
    expect(text).toContain('add webhook verifier');
    expect(text).not.toContain('longer body text');
    expect(text).toContain('view diff');
  });

  it('uses the singular for one commit', () => {
    const p = pushPayload();
    p.commits = [p.commits[0]!];
    expect(formatEvent(asEvent(normalize('push', p)))).toContain('pushed 1 commit\n');
  });

  it('flags force-pushes', () => {
    const text = formatEvent(asEvent(normalize('push', pushPayload({ forced: true }))));
    expect(text).toContain('force-push');
  });

  it('shows at most 10 commits and counts the rest', () => {
    const base = pushPayload();
    const many = Array.from({ length: 25 }, (_, i) => ({
      ...base.commits[0]!,
      id: `${i}`.padStart(40, '0'),
      message: `commit ${i}`,
    }));
    const text = formatEvent(asEvent(normalize('push', pushPayload({ commits: many }))));
    expect(text.match(/^• /gm)!.length).toBe(10);
    expect(text).toContain('…and 15 more');
  });

  it('escapes hostile commit messages', () => {
    const p = pushPayload();
    p.commits[0]!.message = 'fix <b>bold</b> & things';
    expect(formatEvent(asEvent(normalize('push', p)))).toContain(
      'fix &lt;b&gt;bold&lt;/b&gt; &amp; things',
    );
  });

  it('drops whole lines rather than slicing mid-tag when over the length limit', () => {
    const huge: PushEvent = {
      kind: 'push',
      repo: 'a/b',
      branch: 'main',
      author: 'x',
      totalCommits: 10,
      forced: false,
      compareUrl: 'https://example.com',
      commits: Array.from({ length: 10 }, (_, i) => ({
        sha: `${i}`.repeat(40),
        message: 'y'.repeat(99),
        url: `https://example.com/${'z'.repeat(1000)}`,
        author: 'x',
      })),
    };
    const text = formatEvent(huge);
    expect(text.length).toBeLessThanOrEqual(4096);
    expect(text).toContain('…truncated');
    // Every opened anchor is closed — no tag was cut in half.
    expect((text.match(/<a /g) ?? []).length).toBe((text.match(/<\/a>/g) ?? []).length);
  });
});

describe('formatEvent pull request', () => {
  it('renders an opened PR without a diff stat', () => {
    const text = formatEvent(asEvent(normalize('pull_request', prPayload())));
    expect(text).toContain('🔀 <b>nmammadli/ShipLog</b>');
    expect(text).toContain('opened PR');
    expect(text).toContain('#12 — Notion sink');
    expect(text).toContain('<code>feat/notion</code> → <code>main</code>');
    expect(text).not.toContain('+340');
  });

  it('renders a merged PR with the diff stat', () => {
    const text = formatEvent(
      asEvent(
        normalize(
          'pull_request',
          prPayload({ action: 'closed' }, { merged: true, merged_by: { login: 'brother' } }),
        ),
      ),
    );
    expect(text).toContain('✅');
    expect(text).toContain('<b>brother</b> merged PR');
    expect(text).toContain('(+340 −27)');
  });

  it('renders a closed-unmerged PR', () => {
    const text = formatEvent(asEvent(normalize('pull_request', prPayload({ action: 'closed' }))));
    expect(text).toContain('❌');
    expect(text).toContain('closed PR');
  });

  it('escapes PR titles', () => {
    const text = formatEvent(
      asEvent(normalize('pull_request', prPayload({}, { title: '<img> & co' }))),
    );
    expect(text).toContain('#12 — &lt;img&gt; &amp; co');
  });
});

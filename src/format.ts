import type { PushEvent, PrEvent, ShipLogEvent } from './types.js';

const MAX_COMMITS_SHOWN = 10;
const MAX_SUBJECT_LEN = 100;
const TELEGRAM_MAX_LEN = 4096;

/**
 * Escape for Telegram's `parse_mode: HTML`, which recognises exactly three
 * entities. `&` must be replaced first or the later replacements double-encode.
 */
export function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** First line of a commit message, trimmed and length-capped. */
export function subject(message: string): string {
  const first = message.split('\n', 1)[0]?.trim() ?? '';
  return first.length > MAX_SUBJECT_LEN
    ? `${first.slice(0, MAX_SUBJECT_LEN - 1)}…`
    : first;
}

function link(url: string, text: string): string {
  return `<a href="${esc(url)}">${esc(text)}</a>`;
}

function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

function diffStat(additions?: number, deletions?: number): string {
  if (additions === undefined && deletions === undefined) return '';
  return `  (+${additions ?? 0} −${deletions ?? 0})`;
}

function formatPush(e: PushEvent): string {
  const head = `🚀 <b>${esc(e.repo)}</b> · <code>${esc(e.branch)}</code>`;
  const forced = e.forced ? ' <i>(force-push)</i>' : '';
  const verb = `<b>${esc(e.author)}</b> pushed ${e.totalCommits} ${plural(
    e.totalCommits,
    'commit',
    'commits',
  )}${forced}`;

  const shown = e.commits.slice(0, MAX_COMMITS_SHOWN);
  const lines = shown.map(
    (c) => `• ${link(c.url, c.sha.slice(0, 7))} ${esc(subject(c.message))}`,
  );
  const hidden = e.totalCommits - shown.length;
  if (hidden > 0) {
    lines.push(`<i>…and ${hidden} more</i>`);
  }

  return [head, verb, '', lines.join('\n'), '', link(e.compareUrl, 'view diff')].join('\n');
}

function formatPr(e: PrEvent): string {
  const meta: Record<PrEvent['action'], { emoji: string; verb: string }> = {
    opened: { emoji: '🔀', verb: 'opened PR' },
    merged: { emoji: '✅', verb: 'merged PR' },
    closed: { emoji: '❌', verb: 'closed PR' },
    reopened: { emoji: '🔁', verb: 'reopened PR' },
    ready_for_review: { emoji: '👀', verb: 'marked ready for review' },
  };
  const { emoji, verb } = meta[e.action];

  const head = `${emoji} <b>${esc(e.repo)}</b>`;
  const stat = e.action === 'merged' ? diffStat(e.additions, e.deletions) : '';
  const body = `<b>${esc(e.author)}</b> ${verb} ${link(
    e.url,
    `#${e.number} — ${e.title}`,
  )}${stat}`;
  const branches = `<code>${esc(e.branch)}</code> → <code>${esc(e.baseBranch)}</code>`;

  return [head, body, branches].join('\n');
}

/**
 * Render an event as a Telegram HTML message.
 * Over-long messages drop whole trailing lines rather than slicing mid-tag,
 * which would leave Telegram with unbalanced HTML and a 400 response.
 */
export function formatEvent(e: ShipLogEvent): string {
  const text = e.kind === 'push' ? formatPush(e) : formatPr(e);
  if (text.length <= TELEGRAM_MAX_LEN) return text;

  const lines = text.split('\n');
  const suffix = '\n<i>…truncated</i>';
  while (lines.length > 1 && lines.join('\n').length + suffix.length > TELEGRAM_MAX_LEN) {
    lines.pop();
  }
  return lines.join('\n') + suffix;
}

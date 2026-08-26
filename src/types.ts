/** The one internal shape every source normalizes into and every sink consumes. */

export interface Commit {
  sha: string;
  message: string;
  url: string;
  author: string;
}

export interface PushEvent {
  kind: 'push';
  repo: string;
  branch: string;
  author: string;
  commits: Commit[];
  /** Total commits in the push, which may exceed `commits.length` (GitHub caps at 20). */
  totalCommits: number;
  compareUrl: string;
  forced: boolean;
}

export type PrAction = 'opened' | 'merged' | 'closed' | 'reopened' | 'ready_for_review';

export interface PrEvent {
  kind: 'pr';
  repo: string;
  action: PrAction;
  number: number;
  title: string;
  author: string;
  url: string;
  branch: string;
  baseBranch: string;
  additions?: number;
  deletions?: number;
  changedFiles?: number;
}

export type ShipLogEvent = PushEvent | PrEvent;

export interface Env {
  DEDUPE: KVNamespace;
  GITHUB_WEBHOOK_SECRET: string;
  TELEGRAM_BOT_TOKEN: string;
  TELEGRAM_CHAT_ID: string;
  NOTION_ENABLED?: string;
  NOTION_TOKEN?: string;
  NOTION_DATABASE_ID?: string;
}

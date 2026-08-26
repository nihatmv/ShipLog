/** Narrow structural types for the slices of GitHub payloads ShipLog actually reads. */

export interface GhUser {
  login: string;
  type?: string;
}

export interface GhRepository {
  full_name: string;
}

export interface GhPushCommit {
  id: string;
  message: string;
  url: string;
  author: { name?: string; username?: string };
  distinct: boolean;
}

export interface GhPushPayload {
  ref: string;
  before: string;
  after: string;
  created: boolean;
  deleted: boolean;
  forced: boolean;
  compare: string;
  commits: GhPushCommit[];
  head_commit: GhPushCommit | null;
  repository: GhRepository;
  pusher: { name: string };
  sender: GhUser;
}

export interface GhPullRequestPayload {
  action: string;
  number: number;
  pull_request: {
    number: number;
    title: string;
    html_url: string;
    merged: boolean;
    draft: boolean;
    user: GhUser;
    head: { ref: string };
    base: { ref: string };
    additions?: number;
    deletions?: number;
    changed_files?: number;
    merged_by?: GhUser | null;
  };
  repository: GhRepository;
  sender: GhUser;
}

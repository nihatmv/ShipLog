import type { ShipLogEvent } from '../types.js';
import type { Sink } from './types.js';

/**
 * Placeholder for mirroring events into a Notion database.
 *
 * To finish it: create an internal integration, share a database with it, and
 * POST to https://api.notion.com/v1/pages with `Notion-Version: 2022-06-28`,
 * mapping ShipLogEvent fields onto database properties (Repo, Kind, Author,
 * Title, Link, Date). Then flip NOTION_ENABLED to "1" in wrangler.toml.
 */
export class NotionSink implements Sink {
  readonly name = 'notion';

  constructor(
    private readonly token: string,
    private readonly databaseId: string,
  ) {}

  async send(_event: ShipLogEvent): Promise<void> {
    void this.token;
    void this.databaseId;
    throw new Error('NotionSink is not implemented yet');
  }
}

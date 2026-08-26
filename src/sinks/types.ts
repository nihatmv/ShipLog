import type { ShipLogEvent } from '../types.js';

/**
 * A destination for ShipLog events. Adding Notion, Slack, email, or a database
 * means writing one of these — nothing upstream of the sink changes.
 */
export interface Sink {
  readonly name: string;
  send(event: ShipLogEvent): Promise<void>;
}

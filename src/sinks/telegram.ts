import { formatEvent } from '../format.js';
import type { ShipLogEvent } from '../types.js';
import type { Sink } from './types.js';

export class TelegramSink implements Sink {
  readonly name = 'telegram';

  constructor(
    private readonly token: string,
    private readonly chatId: string,
  ) {}

  async send(event: ShipLogEvent): Promise<void> {
    const res = await fetch(`https://api.telegram.org/bot${this.token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chat_id: this.chatId,
        text: formatEvent(event),
        parse_mode: 'HTML',
        // Repo links would otherwise attach a large preview card to every message.
        link_preview_options: { is_disabled: true },
      }),
    });

    if (!res.ok) {
      // Telegram puts the actual reason (bad chat id, unbalanced HTML) in the body.
      const body = await res.text().catch(() => '<unreadable>');
      throw new Error(`Telegram sendMessage failed: ${res.status} ${body}`);
    }
  }
}

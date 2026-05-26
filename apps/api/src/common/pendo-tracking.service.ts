import { Injectable, Logger } from '@nestjs/common';

const PENDO_TRACK_URL = 'https://data.pendo.io/data/track';
const PENDO_INTEGRATION_KEY = 'a4c755f4-ea2c-4e1b-a5f7-ed76bdebdde6';

@Injectable()
export class PendoTrackingService {
  private readonly logger = new Logger(PendoTrackingService.name);

  async track(
    event: string,
    visitorId: string,
    properties: Record<string, unknown> = {},
  ): Promise<void> {
    try {
      const response = await fetch(PENDO_TRACK_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-pendo-integration-key': PENDO_INTEGRATION_KEY,
        },
        body: JSON.stringify({
          type: 'track',
          event,
          visitorId,
          accountId: 'unsent-app',
          timestamp: Date.now(),
          properties,
        }),
      });

      if (!response.ok) {
        this.logger.warn(
          `Pendo track failed for "${event}": ${response.status}`,
        );
      }
    } catch (error) {
      this.logger.warn(`Pendo track error for "${event}": ${error}`);
    }
  }
}

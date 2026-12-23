import { Service } from '@toeverything/infra';

import type { ServerService } from './server';

export class EventSourceService extends Service {
  constructor(private readonly serverService: ServerService) {
    super();
  }

  eventSource = (url: string, eventSourceInitDict?: EventSourceInit) => {
    if (!this.serverService.server.storageEnabled) {
      throw new Error('This server is disabled in Storage & Sync settings.');
    }
    return new EventSource(
      new URL(url, this.serverService.server.baseUrl),
      eventSourceInitDict
    );
  };
}

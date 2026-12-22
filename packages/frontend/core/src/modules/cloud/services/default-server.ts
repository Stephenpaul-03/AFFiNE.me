import { ServerDeploymentType } from '@affine/graphql';
import { Service } from '@toeverything/infra';

import type { Server } from '../entities/server';
import type { ServersService } from './servers';

export class DefaultServerService extends Service {
  readonly server: Server;

  constructor(private readonly serversService: ServersService) {
    super();

    // Prefer the selected personal server; otherwise use the inert local scope.
    const server =
      this.serversService.servers$.value.find(item => item.storageEnabled) ??
      this.serversService.server$('affine-cloud').value;
    if (!server) {
      throw new Error('No server found');
    }
    this.server = server;
  }

  async waitForSelfhostedServerConfig() {
    if (
      environment.isSelfHosted &&
      this.server.config$.value.type === ServerDeploymentType.Selfhosted
    ) {
      await this.server.waitForConfigRevalidation();
    }
  }
}

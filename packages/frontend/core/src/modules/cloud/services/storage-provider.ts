import { Service } from '@toeverything/infra';
import { skip } from 'rxjs';

import type { GlobalStateService } from '../../storage';
import {
  isOfficialAffineHost,
  restoreStorageProvider,
  type StorageProvider,
  storageProviderServerId,
} from '../storage-provider';
import type { ServerMetadata } from '../types';

const key = 'affine-me:storage-provider';

export class StorageProviderService extends Service {
  private readonly state = this.globalStateService.globalState;

  readonly provider: StorageProvider = this.restoreProvider();

  constructor(private readonly globalStateService: GlobalStateService) {
    super();
    this.state.set(
      'affine-flag:hide_cloud_surfaces',
      this.provider.kind === 'local'
    );
    const subscription = this.state
      .watch<StorageProvider>(key)
      .pipe(skip(1))
      .subscribe(() => window.location.reload());
    this.disposables.push(() => subscription.unsubscribe());
  }

  private restoreProvider(): StorageProvider {
    const saved = this.state.get<StorageProvider | { kind: 'affine-cloud' }>(
      key
    );
    const servers = this.state.get<ServerMetadata[]>('serverList') ?? [];
    const legacyPersonalId = this.state.get<boolean>(
      'affine-flag:hide_cloud_surfaces'
    )
      ? undefined
      : servers.find(server => this.state.get(`${server.id}-auth`))?.id;
    return restoreStorageProvider(
      saved,
      servers,
      environment.isSelfHosted,
      legacyPersonalId
    );
  }

  select(provider: StorageProvider) {
    this.state.set(
      'affine-flag:hide_cloud_surfaces',
      provider.kind === 'local'
    );
    this.state.set(key, provider);
  }

  allows(server: ServerMetadata) {
    if (storageProviderServerId(this.provider) !== server.id) return false;
    const host = new URL(server.baseUrl).hostname.replace(/\.$/, '');
    return host !== 'local.invalid' && !isOfficialAffineHost(host);
  }
}

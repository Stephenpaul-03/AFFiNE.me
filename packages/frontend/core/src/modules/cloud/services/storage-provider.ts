import { Service } from '@toeverything/infra';
import { skip } from 'rxjs';

import type { GlobalStateService } from '../../storage';
import {
  isOfficialAffineHost,
  type StorageProvider,
  storageProviderServerId,
} from '../storage-provider';
import type { ServerMetadata } from '../types';

const key = 'affine-me:storage-provider';

export class StorageProviderService extends Service {
  private readonly state = this.globalStateService.globalState;

  readonly provider: StorageProvider =
    this.state.get<StorageProvider>(key) ?? this.initialProvider();

  constructor(private readonly globalStateService: GlobalStateService) {
    super();
    const subscription = this.state
      .watch<StorageProvider>(key)
      .pipe(skip(1))
      .subscribe(() => window.location.reload());
    this.disposables.push(() => subscription.unsubscribe());
  }

  private initialProvider(): StorageProvider {
    if (environment.isSelfHosted) {
      return { kind: 'personal', serverId: 'affine-cloud' };
    }
    if (this.state.get<boolean>('affine-flag:hide_cloud_surfaces')) {
      return { kind: 'local' };
    }
    if (this.state.get('affine-cloud-auth')) {
      return { kind: 'affine-cloud' };
    }
    const personal = this.state
      .get<ServerMetadata[]>('serverList')
      ?.find(server => this.state.get(`${server.id}-auth`));
    return personal
      ? { kind: 'personal', serverId: personal.id }
      : { kind: 'local' };
  }

  select(provider: StorageProvider) {
    if (provider.kind !== 'local') {
      this.state.set('affine-flag:hide_cloud_surfaces', false);
    }
    this.state.set(key, provider);
  }

  allows(server: ServerMetadata) {
    if (storageProviderServerId(this.provider) !== server.id) return false;
    return (
      this.provider.kind !== 'personal' ||
      !isOfficialAffineHost(new URL(server.baseUrl).hostname.replace(/\.$/, ''))
    );
  }
}

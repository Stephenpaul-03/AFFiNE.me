import type {
  AuthorizePermissionInputV1,
  DomainCommandInputV1,
  DomainCommandOutputV1,
  PermissionEvaluationOutputV1,
} from '../../native';
import { BackendRuntimeCoreOperations } from './operations';
import {
  type AggregateRequestInput,
  encodeAggregateRequest,
  encodeSearchRequest,
  type SearchRequestInput,
} from './search';

export class BackendRuntimeSearchOperations extends BackendRuntimeCoreOperations {
  searchEnabled() {
    return this.runtime.searchEnabled();
  }

  async searchAuthorized(
    actorUserId: string,
    workspaceId: string,
    request: SearchRequestInput
  ) {
    return await this.measured('searchAuthorized', runtime =>
      runtime.searchAuthorized(
        actorUserId,
        workspaceId,
        encodeSearchRequest(request)
      )
    );
  }

  async aggregateAuthorized(
    actorUserId: string,
    workspaceId: string,
    request: AggregateRequestInput
  ) {
    return await this.measured('aggregateAuthorized', runtime =>
      runtime.aggregateAuthorized(
        actorUserId,
        workspaceId,
        encodeAggregateRequest(request)
      )
    );
  }

  async reconcileSearchProjection(limit = 100) {
    return await this.measured('reconcileSearchProjection', runtime =>
      runtime.reconcileSearchProjection(limit)
    );
  }

  async authorizePermissionV1(
    input: AuthorizePermissionInputV1
  ): Promise<PermissionEvaluationOutputV1> {
    return await this.measured('authorizePermissionV1', runtime =>
      this.permissionRuntime(runtime).authorizePermissionV1(input)
    );
  }

  async executeDomainCommandV1(
    input: DomainCommandInputV1
  ): Promise<DomainCommandOutputV1> {
    return await this.measured('executeDomainCommandV1', runtime =>
      this.permissionRuntime(runtime).executeDomainCommandV1(input)
    );
  }

  async searchStatus() {
    return await this.measured('searchStatus', runtime =>
      runtime.searchStatus()
    );
  }

  async cleanupExpiredSnapshotHistories(limit: number) {
    return await this.measured('cleanupExpiredSnapshotHistories', runtime =>
      runtime.cleanupExpiredSnapshotHistories(limit)
    );
  }
}

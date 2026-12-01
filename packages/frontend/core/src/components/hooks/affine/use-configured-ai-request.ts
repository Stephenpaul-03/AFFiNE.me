import { LocalAIRequest } from '@affine/core/blocksuite/ai/runtime/request/local';
import {
  type AIRequestRuntime,
  createAIRequestService,
} from '@affine/core/blocksuite/ai/runtime/request/service';
import {
  AIProviderSettingsService,
  isLocalModel,
} from '@affine/core/modules/ai-provider/settings';
import { EventSourceService, GraphQLService } from '@affine/core/modules/cloud';
import { NbstoreService } from '@affine/core/modules/storage';
import { WorkspaceService } from '@affine/core/modules/workspace';
import { useLiveData, useService } from '@toeverything/infra';
import { useMemo } from 'react';

export function useConfiguredAIRequest(): AIRequestRuntime {
  const providers = useService(AIProviderSettingsService);
  const settings = useLiveData(providers.settings$);
  const graphql = useService(GraphQLService);
  const events = useService(EventSourceService);
  const nbstore = useService(NbstoreService);
  const workspace = useService(WorkspaceService).workspace;
  return useMemo(() => {
    if (isLocalModel(settings)) return new LocalAIRequest(providers, settings);
    const assertOfficialAI = () => {
      if (providers.settings$.value.kind !== 'affine-ai') {
        throw new Error('AFFiNE AI is disabled in AI & Intelligence settings.');
      }
    };
    return createAIRequestService(
      async options => {
        assertOfficialAI();
        return await graphql.gql(options);
      },
      (url, options) => {
        assertOfficialAI();
        return events.eventSource(url, options);
      },
      {
        request: (...args) => {
          assertOfficialAI();
          return nbstore.realtime.request(...args);
        },
      },
      async ids => {
        assertOfficialAI();
        await Promise.all(
          [workspace.id, 'db$docProperties', ...ids].map(id =>
            workspace.engine.doc.waitForSynced(id)
          )
        );
      }
    );
  }, [events, graphql, nbstore, providers, settings, workspace]);
}

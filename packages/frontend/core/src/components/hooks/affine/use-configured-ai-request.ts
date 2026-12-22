import { LocalAIRequest } from '@affine/core/blocksuite/ai/runtime/request/local';
import {
  type AIRequestRuntime,
  createAIRequestService,
} from '@affine/core/blocksuite/ai/runtime/request/service';
import {
  AIProviderSettingsService,
  isLocalModel,
} from '@affine/core/modules/ai-provider/settings';
import { useLiveData, useService } from '@toeverything/infra';
import { useMemo } from 'react';

function disabled(): never {
  throw new Error(
    'Configure Ollama or LM Studio in AI & Intelligence settings.'
  );
}

export function useConfiguredAIRequest(): AIRequestRuntime {
  const providers = useService(AIProviderSettingsService);
  const settings = useLiveData(providers.settings$);
  return useMemo(() => {
    if (isLocalModel(settings)) return new LocalAIRequest(providers, settings);
    // Compatibility with the editor request interface, with no network transport.
    return createAIRequestService(
      async () => disabled(),
      disabled,
      { request: async () => disabled() },
      async () => disabled()
    );
  }, [providers, settings]);
}

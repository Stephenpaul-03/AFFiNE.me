import {
  AIProviderSettingsService,
  isLocalModel,
} from '@affine/core/modules/ai-provider/settings';
import { ServerService } from '@affine/core/modules/cloud';
import { useLiveData, useService } from '@toeverything/infra';

export function useEnableOfficialAI() {
  const settings = useLiveData(useService(AIProviderSettingsService).settings$);
  const server = useService(ServerService).server;
  const features = useLiveData(server.features$);
  return (
    settings.kind === 'affine-ai' && server.storageEnabled && !!features.copilot
  );
}

export function useEnableAI() {
  const settings = useLiveData(useService(AIProviderSettingsService).settings$);
  const official = useEnableOfficialAI();
  return (
    official ||
    (isLocalModel(settings) && !!settings.endpoint && !!settings.model)
  );
}

import {
  AIProviderSettingsService,
  isLocalModel,
} from '@affine/core/modules/ai-provider/settings';
import { useLiveData, useService } from '@toeverything/infra';

export function useEnableOfficialAI() {
  return false;
}

export function useEnableAI() {
  const settings = useLiveData(useService(AIProviderSettingsService).settings$);
  return isLocalModel(settings) && !!settings.endpoint && !!settings.model;
}

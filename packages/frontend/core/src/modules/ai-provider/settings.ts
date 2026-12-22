import { LiveData, Service } from '@toeverything/infra';

import type { GlobalStateService } from '../storage';
import type { LocalAIProvider, ModelConnection } from './endpoint';

export type AISettings =
  | { kind: 'disabled' }
  | ({ kind: LocalAIProvider } & ModelConnection);

export type LocalAISettings = Extract<AISettings, ModelConnection>;

export function isLocalModel(
  settings: AISettings
): settings is LocalAISettings {
  return (
    (settings.kind === 'ollama' || settings.kind === 'lm-studio') &&
    'endpoint' in settings
  );
}

const key = 'affine-me:ai-provider';

export class AIProviderSettingsService extends Service {
  private readonly state = this.globalStateService.globalState;
  private readonly defaultSettings: AISettings = { kind: 'disabled' };
  readonly settings$ = LiveData.from(
    this.state.watch<AISettings>(key),
    this.state.get<AISettings>(key)
  ).map(settings =>
    settings && isLocalModel(settings) ? settings : this.defaultSettings
  );

  private credential = '';
  private activeController = new AbortController();

  constructor(private readonly globalStateService: GlobalStateService) {
    super();
    const subscription = this.settings$.subscribe(() => {
      this.credential = '';
      this.activeController.abort();
      this.activeController = new AbortController();
    });
    this.disposables.push(() => {
      subscription.unsubscribe();
      this.activeController.abort();
      this.credential = '';
    });
  }

  set(settings: AISettings, credential = '') {
    this.state.set(key, settings);
    this.credential = credential;
  }

  connection(settings: LocalAISettings) {
    const current = this.settings$.value;
    if (
      !isLocalModel(current) ||
      current.kind !== settings.kind ||
      current.endpoint !== settings.endpoint ||
      current.model !== settings.model
    ) {
      throw new Error('The model provider has changed. Start a new request.');
    }
    return { apiKey: this.credential, signal: this.activeController.signal };
  }
}

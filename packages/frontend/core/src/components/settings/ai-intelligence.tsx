import { Button, RowInput } from '@affine/component';
import {
  SettingHeader,
  SettingRow,
  SettingWrapper,
} from '@affine/component/setting-components';
import {
  listLocalModels,
  type LocalAIProvider,
  modelEndpoints,
  normalizeModelEndpoint,
} from '@affine/core/modules/ai-provider/endpoint';
import {
  AIProviderSettingsService,
  type AISettings,
  isLocalModel,
} from '@affine/core/modules/ai-provider/settings';
import { useLiveData, useService } from '@toeverything/infra';
import { useState } from 'react';

export function AIIntelligenceSettings() {
  const service = useService(AIProviderSettingsService);
  const saved = useLiveData(service.settings$);
  const [kind, setKind] = useState(saved.kind);
  const [address, setAddress] = useState(
    isLocalModel(saved) ? saved.endpoint : ''
  );
  const [model, setModel] = useState(isLocalModel(saved) ? saved.model : '');
  const [credential, setCredential] = useState('');
  const [models, setModels] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const local = kind !== 'disabled' && kind !== 'affine-ai';

  function choose(value: AISettings['kind']) {
    setKind(value);
    setAddress(
      value in modelEndpoints ? modelEndpoints[value as LocalAIProvider] : ''
    );
    setModel('');
    setCredential('');
    setModels([]);
    setMessage('');
  }

  async function test() {
    setBusy(true);
    setMessage('');
    try {
      const choices = await listLocalModels(address, credential.trim());
      setModels(choices);
      if (!model && choices[0]) setModel(choices[0]);
      setMessage(
        choices.length
          ? 'Connected. Select a model.'
          : 'Connected. The server reported no models.'
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Connection failed.');
    } finally {
      setBusy(false);
    }
  }

  function apply() {
    try {
      const apiKey = local ? credential.trim() : '';
      service.set(
        local
          ? {
              kind,
              endpoint: normalizeModelEndpoint(address, apiKey),
              model: model.trim(),
            }
          : { kind },
        apiKey
      );
      setCredential('');
      setMessage('AI settings saved.');
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Invalid provider settings.'
      );
    }
  }

  return (
    <>
      <SettingHeader title="AI & Intelligence" />
      <SettingWrapper title="AI provider">
        <SettingRow
          name="Provider"
          desc="A configured model receives the text you submit to AI. Storage and synchronization use their own setting."
        >
          <select
            aria-label="AI provider"
            value={kind}
            disabled={busy}
            onChange={event =>
              choose(event.currentTarget.value as AISettings['kind'])
            }
          >
            <option value="disabled">Disabled</option>
            <option value="affine-ai">AFFiNE AI</option>
            <option value="ollama">Ollama</option>
            <option value="lm-studio">LM Studio</option>
            <option value="custom">OpenAI-compatible server</option>
          </select>
        </SettingRow>
        {kind === 'affine-ai' && (
          <SettingRow
            name="Requirements"
            desc="The workspace server must support AFFiNE AI. Upstream account, workspace and plan requirements apply."
          />
        )}
        {local && (
          <>
            <SettingRow
              name="API address"
              desc="Include the API path, usually /v1."
            >
              <RowInput
                aria-label="API address"
                placeholder="http://localhost:11434/v1"
                value={address}
                disabled={busy}
                onChange={value => {
                  setAddress(value);
                  setModels([]);
                  setMessage('');
                }}
              />
            </SettingRow>
            <SettingRow
              name="API key"
              desc="Optional. An entered key is kept in memory until the app closes or the settings change."
            >
              <RowInput
                aria-label="API key"
                type="password"
                autoComplete="off"
                value={credential}
                disabled={busy}
                onChange={setCredential}
              />
            </SettingRow>
            <SettingRow name="Model">
              <RowInput
                aria-label="Model identifier"
                list="affine-local-models"
                value={model}
                disabled={busy}
                onChange={setModel}
              />
              <datalist id="affine-local-models">
                {models.map(name => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <Button
                disabled={busy || !address.trim()}
                onClick={() => void test()}
              >
                Test connection
              </Button>
            </SettingRow>
          </>
        )}
        <SettingRow name="Save settings">
          <Button
            variant="primary"
            disabled={busy || (local && (!address.trim() || !model.trim()))}
            onClick={apply}
          >
            Save
          </Button>
        </SettingRow>
        {message && <p role="status">{message}</p>}
      </SettingWrapper>
    </>
  );
}

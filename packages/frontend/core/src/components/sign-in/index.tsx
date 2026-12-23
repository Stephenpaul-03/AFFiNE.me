import { SignInDisabledModal } from '@affine/core/components/affine/auth/sign-in-disabled';
import {
  DefaultServerService,
  type Server,
  ServersService,
  StorageProviderService,
} from '@affine/core/modules/cloud';
import type { AuthSessionStatus } from '@affine/core/modules/cloud/entities/session';
import { storageProviderServerId } from '@affine/core/modules/cloud/storage-provider';
import { FrameworkScope, useLiveData, useService } from '@toeverything/infra';
import { useState } from 'react';

import { AddSelfhostedStep } from './add-selfhosted';
import { SignInStep } from './sign-in';
import { SignInWithEmailStep } from './sign-in-with-email';
import { SignInWithPasswordStep } from './sign-in-with-password';

export type SignInStep =
  | 'signIn'
  | 'signInWithPassword'
  | 'signInWithEmail'
  | 'addSelfhosted';

export interface SignInState {
  step: SignInStep;
  server?: Server;
  initialServerBaseUrl?: string;
  email?: string;
  hasPassword?: boolean;
  redirectUrl?: string;
}

export const SignInPanel = ({
  onSkip,
  server: initialServerBaseUrl,
  initStep,
  onAuthenticated,
  redirectUrl,
}: {
  onAuthenticated?: (status: AuthSessionStatus) => void;
  onSkip: () => void;
  server?: string;
  initStep?: SignInStep | undefined;
  redirectUrl?: string;
}) => {
  const serversService = useService(ServersService);
  const storage = useService(StorageProviderService);
  const defaultServerService = useService(DefaultServerService);
  const servers = useLiveData(serversService.servers$);
  const activeServer = servers.find(
    server => server.id === storageProviderServerId(storage.provider)
  );
  const initialServer = initialServerBaseUrl
    ? servers.find(server => server.baseUrl === initialServerBaseUrl)
    : (activeServer ?? defaultServerService.server);
  const [state, setState] = useState<SignInState>({
    step: initStep
      ? initStep
      : initialServerBaseUrl && !initialServer
        ? 'addSelfhosted'
        : 'signIn',
    server: initialServer,
    initialServerBaseUrl: initialServerBaseUrl,
    redirectUrl,
  });

  const step = state.step;
  const server = state.server ?? defaultServerService.server;

  if (step !== 'addSelfhosted' && !server.storageEnabled) {
    return <SignInDisabledModal onClose={onSkip} />;
  }

  return (
    <FrameworkScope scope={server.scope}>
      {step === 'signIn' ? (
        <SignInStep
          state={state}
          changeState={setState}
          onSkip={onSkip}
          onAuthenticated={onAuthenticated}
        />
      ) : step === 'signInWithEmail' ? (
        <SignInWithEmailStep
          state={state}
          changeState={setState}
          onAuthenticated={onAuthenticated}
        />
      ) : step === 'signInWithPassword' ? (
        <SignInWithPasswordStep
          state={state}
          changeState={setState}
          onAuthenticated={onAuthenticated}
        />
      ) : step === 'addSelfhosted' ? (
        <AddSelfhostedStep state={state} changeState={setState} />
      ) : null}
    </FrameworkScope>
  );
};

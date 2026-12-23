import { ServerDeploymentType, ServerFeature } from '@affine/graphql';

import { DEFAULT_SELF_HOSTED_SERVER_NAME } from './server-name';
import type { ServerConfig, ServerMetadata } from './types';

// Keep the legacy identifier for cached workspace metadata and DI scopes.
// Outside a self-hosted web deployment this is an inert local placeholder.
export const BUILD_IN_SERVERS: (ServerMetadata & { config: ServerConfig })[] = [
  {
    id: 'affine-cloud',
    baseUrl: environment.isSelfHosted
      ? location.origin
      : 'https://local.invalid',
    config: {
      serverName: environment.isSelfHosted
        ? DEFAULT_SELF_HOSTED_SERVER_NAME
        : 'Local Only',
      features: [ServerFeature.LocalWorkspace],
      oauthProviders: [],
      type: ServerDeploymentType.Selfhosted,
      credentialsRequirement: {
        password: { minLength: 8, maxLength: 32 },
      },
    },
  },
];

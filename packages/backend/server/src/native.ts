import serverNativeModule, {
  type AssertSafeUrlRequest,
  type BackendRuntimeHealth,
  type ContentPolicyScanInput,
  type ContentPolicyScanResult,
  type ImageInspection,
  type ImageInspectionOptions,
  type PermissionActionCatalogV1,
  type RemoteAttachmentFetchRequest,
  type RemoteAttachmentFetchResponse,
  type RemoteMimeTypeRequest,
  type ResolvedEntitlement,
  type ResolveEntitlementInput,
  type RuntimeAggregateRequest,
  type RuntimeBlobMetadataBackfillResult,
  type RuntimeDocBlobRefsResult,
  type RuntimeDocCompactionResult,
  type RuntimeMultipartUploadInit,
  type RuntimeMultipartUploadPart,
  type RuntimeObjectGetResult,
  type RuntimeObjectMetadata,
  type RuntimeObjectStoragePutOptions,
  type RuntimePresignedObjectRequest,
  type RuntimeSearchQuery,
  type RuntimeSearchRequest,
  type RuntimeUserQuotaState,
  type RuntimeWorkspaceInviteLinkRecord,
  type RuntimeWorkspaceQuotaState,
  type SafeFetchRequest,
  type SafeFetchResponse,
  type StorageProviderCapabilities,
  type StorageRuntimeHealth,
} from '@affine/server-native';

export type {
  AppConfigCommand,
  CanonicalDocumentIdentity,
} from '@affine/server-native';

export type {
  AssertSafeUrlRequest,
  BackendRuntimeHealth,
  ContentPolicyScanInput,
  ContentPolicyScanResult,
  ImageInspection,
  ImageInspectionOptions,
  RemoteAttachmentFetchRequest,
  RemoteAttachmentFetchResponse,
  RemoteMimeTypeRequest,
  ResolvedEntitlement,
  ResolveEntitlementInput,
  RuntimeAggregateRequest,
  RuntimeBlobMetadataBackfillResult,
  RuntimeDocBlobRefsResult,
  RuntimeDocCompactionResult,
  RuntimeMultipartUploadInit,
  RuntimeMultipartUploadPart,
  RuntimeObjectGetResult,
  RuntimeObjectMetadata,
  RuntimeObjectStoragePutOptions,
  RuntimePresignedObjectRequest,
  RuntimeSearchQuery,
  RuntimeSearchRequest,
  RuntimeUserQuotaState,
  RuntimeWorkspaceInviteLinkRecord,
  RuntimeWorkspaceQuotaState,
  SafeFetchRequest,
  SafeFetchResponse,
  StorageProviderCapabilities,
  StorageRuntimeHealth,
};

export const mergeUpdatesInApplyWay = serverNativeModule.mergeUpdatesInApplyWay;
export const authorizeReservedDocSubject =
  serverNativeModule.authorizeReservedDocSubject;
export const canonicalizeDocumentIdentity =
  serverNativeModule.canonicalizeDocumentIdentity;
export const buildSafeCallbackUrl = serverNativeModule.buildSafeCallbackUrl;
export const evaluateRedirectUri = serverNativeModule.evaluateRedirectUri;
export const evaluateLocalRedirect = serverNativeModule.evaluateLocalRedirect;

export async function validateDocUpdate(
  update: Buffer,
  options: { signal?: AbortSignal; timeoutMs?: number } = {}
): Promise<boolean> {
  const signals = [];
  if (options.signal) {
    signals.push(options.signal);
  }
  if (options.timeoutMs !== undefined) {
    signals.push(AbortSignal.timeout(options.timeoutMs));
  }
  const signal =
    signals.length === 0
      ? undefined
      : signals.length === 1
        ? signals[0]
        : AbortSignal.any(signals);

  if (signal?.aborted) {
    throw signal.reason;
  }

  return await new Promise<boolean>((resolve, reject) => {
    let settled = false;
    const settle = (callback: () => void) => {
      if (settled) return;
      settled = true;
      callback();
    };
    const onAbort = () => {
      settle(() =>
        reject(
          signal?.reason instanceof Error
            ? signal.reason
            : new Error('Doc update validation aborted')
        )
      );
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    serverNativeModule
      .validateDocUpdate(update)
      .then(
        result => settle(() => resolve(result)),
        error => settle(() => reject(error))
      )
      .finally(() => {
        signal?.removeEventListener('abort', onAbort);
      });
  });
}

export const verifyChallengeResponse = async (
  response: any,
  bits: number,
  resource: string
) => {
  if (typeof response !== 'string' || !response || !resource) return false;
  return serverNativeModule.verifyChallengeResponse(response, bits, resource);
};

export const mintChallengeResponse = async (resource: string, bits: number) => {
  if (!resource) return null;
  return serverNativeModule.mintChallengeResponse(resource, bits);
};

export const splitTranscriptAudio = serverNativeModule.splitTranscriptAudio;
export const getMime = serverNativeModule.getMime;
export const inspectImageForProxy = serverNativeModule.inspectImageForProxy;
export const fetchRemoteAttachment = serverNativeModule.fetchRemoteAttachment;
export const inferRemoteMimeType = serverNativeModule.inferRemoteMimeType;
export const assertSafeUrl = serverNativeModule.assertSafeUrl;
export const scanContentPolicyV1 = serverNativeModule.scanContentPolicyV1;
export const safeFetch: typeof serverNativeModule.safeFetch = (...args) =>
  serverNativeModule.safeFetch(...args);
export const parseDoc = serverNativeModule.parseDoc;
export const htmlSanitize = serverNativeModule.htmlSanitize;
export const processImage = serverNativeModule.processImage;
export const projectDocCanvasFromBinary =
  serverNativeModule.projectDocCanvasFromBinary;
export const projectWorkspaceRootFromBinary =
  serverNativeModule.projectWorkspaceRootFromBinary;

export const projectDocSearchFromBinary =
  serverNativeModule.projectDocSearchFromBinary;
export const parseYDocToMarkdown = serverNativeModule.parseDocToMarkdown;
export const parsePageDocFromBinary = serverNativeModule.parsePageDoc;
export const parseWorkspaceDocFromBinary = serverNativeModule.parseWorkspaceDoc;
export const readAllDocIdsFromRootDoc =
  serverNativeModule.readAllDocIdsFromRootDoc;
export const AFFINE_PRO_PUBLIC_KEY = serverNativeModule.AFFINE_PRO_PUBLIC_KEY;
export const BackendRuntime = serverNativeModule.BackendRuntime;
export const ServerConfigHandle = serverNativeModule.ServerConfigHandle;
export type ServerConfigHandle = InstanceType<typeof ServerConfigHandle>;
export const StorageRuntime = serverNativeModule.StorageRuntime;

export type PermissionWorkspaceRole = 'external' | 'member' | 'admin' | 'owner';
export type PermissionDocRole =
  | 'none'
  | 'external'
  | 'reader'
  | 'commenter'
  | 'editor'
  | 'manager'
  | 'owner';

export type AuthorizePermissionInputV1 = {
  version: 1;
  workspaceId: string;
  actorUserId?: string;
  workspaceActions?: string[];
  docs?: Array<{
    docId: string;
    actions?: string[];
  }>;
};

export type PermissionDecisionV1 = {
  action: string;
  allowed: boolean;
};

export type DocPreviewExposure =
  | 'denied'
  | 'metadata_no_index'
  | 'public_indexable';

export type DocPreviewBasis =
  | 'missing'
  | 'sharing_disabled'
  | 'public'
  | 'document'
  | 'workspace'
  | 'disabled';

export type PermissionEvaluationOutputV1 = {
  version: 1;
  workspace: {
    effectiveRole?: PermissionWorkspaceRole;
    previewExposure?: DocPreviewExposure;
    previewBasis?: DocPreviewBasis;
    decisions: PermissionDecisionV1[];
  };
  docs: Array<{
    docId: string;
    effectiveRole?: PermissionDocRole;
    previewExposure?: DocPreviewExposure;
    previewBasis?: DocPreviewBasis;
    decisions: PermissionDecisionV1[];
  }>;
};

export type DomainCommandInputV1 =
  | {
      command: 'create_comment';
      actorUserId: string;
      workspaceId: string;
      docId: string;
      content: unknown;
      docTitle: string;
      docMode: string;
      mentions: string[];
    }
  | {
      command: 'update_comment';
      actorUserId: string;
      id: string;
      content: unknown;
    }
  | {
      command: 'resolve_comment';
      actorUserId: string;
      id: string;
      resolved: boolean;
    }
  | { command: 'delete_comment'; actorUserId: string; id: string }
  | {
      command: 'create_reply';
      actorUserId: string;
      commentId: string;
      content: unknown;
      docTitle: string;
      docMode: string;
      mentions: string[];
    }
  | {
      command: 'update_reply';
      actorUserId: string;
      id: string;
      content: unknown;
    }
  | { command: 'delete_reply'; actorUserId: string; id: string }
  | {
      command: 'publish_doc';
      actorUserId: string;
      workspaceId: string;
      docId: string;
      mode: number;
    }
  | {
      command: 'unpublish_doc';
      actorUserId: string;
      workspaceId: string;
      docId: string;
    }
  | {
      command: 'apply_doc_lifecycle';
      actorUserId: string;
      workspaceId: string;
      docId: string;
      lifecycle: 'trash' | 'restore' | 'delete';
    }
  | {
      command: 'append_root_update';
      actorUserId: string;
      workspaceId: string;
      update: string;
      assertPermission: boolean;
      expectedPermissionGeneration?: number;
    }
  | {
      command: 'recover_doc';
      actorUserId: string;
      workspaceId: string;
      docId: string;
      timestamp: string;
    }
  | {
      command: 'transition_workspace_role';
      actorUserId: string;
      workspaceId: string;
      targetUserId: string;
      newRole: 'member' | 'admin' | 'owner';
    }
  | {
      command: 'transition_doc_role';
      actorUserId: string;
      workspaceId: string;
      docId: string;
      targetUserId: string;
      newRole?: 'reader' | 'commenter' | 'editor' | 'manager' | 'owner';
    }
  | {
      command: 'grant_doc_roles';
      actorUserId: string;
      workspaceId: string;
      docId: string;
      targetUserIds: string[];
      newRole: 'reader' | 'commenter' | 'editor' | 'manager';
    }
  | {
      command: 'set_doc_default_role';
      actorUserId: string;
      workspaceId: string;
      docId: string;
      newRole: 'none' | 'reader' | 'commenter' | 'editor' | 'manager';
    }
  | {
      command: 'revoke_workspace_member';
      actorUserId: string;
      workspaceId: string;
      targetUserId: string;
    }
  | {
      command: 'leave_workspace';
      actorUserId: string;
      workspaceId: string;
    };

export type DomainCommandOutputV1 = Record<string, unknown>;

export const resolveEntitlementV1 = (
  input: ResolveEntitlementInput
): ResolvedEntitlement => serverNativeModule.resolveEntitlementV1(input);

export const permissionActionCatalogV1 = (): PermissionActionCatalogV1 =>
  serverNativeModule.permissionActionCatalogV1();

// MCP write tools exports
export const createDocWithMarkdown = serverNativeModule.createDocWithMarkdown;
export const updateDocWithMarkdown = serverNativeModule.updateDocWithMarkdown;
export const addDocToRootDoc = serverNativeModule.addDocToRootDoc;
export const buildPublicRootDoc = serverNativeModule.buildPublicRootDoc;
export const updateDocTitle = serverNativeModule.updateDocTitle;
export const updateDocProperties = serverNativeModule.updateDocProperties;
export const updateRootDocMetaTitle = serverNativeModule.updateRootDocMetaTitle;

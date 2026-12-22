import { ExcalidrawEmbedConfig } from './excalidraw';
import { GenericEmbedConfig } from './generic';
import { GoogleDocsEmbedConfig } from './google-docs';
import { GoogleDriveEmbedConfig } from './google-drive';

export const EmbedIframeConfigExtensions = [
  GoogleDriveEmbedConfig,
  ExcalidrawEmbedConfig,
  GoogleDocsEmbedConfig,
  GenericEmbedConfig,
];

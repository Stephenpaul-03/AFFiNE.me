import type {
  EmbedLoomBlockUrlData,
  EmbedLoomModel,
} from '@blocksuite/affine-model';

import type { EmbedLoomBlockComponent } from './embed-loom-block.js';

// Preserve old snapshots without refreshing or erasing their metadata.
export async function queryEmbedLoomData(
  model: EmbedLoomModel,
  _signal?: AbortSignal
): Promise<Partial<EmbedLoomBlockUrlData>> {
  const { title, description, image } = model.props;
  return { title, description, image };
}
export async function queryLoomOEmbedData(
  _url: string,
  _signal?: AbortSignal
): Promise<Partial<EmbedLoomBlockUrlData>> {
  return {};
}
export async function refreshEmbedLoomUrlData(
  _element: EmbedLoomBlockComponent,
  _signal?: AbortSignal
) {}

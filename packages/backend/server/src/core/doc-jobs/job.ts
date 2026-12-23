import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaClient } from '@prisma/client';

import { EventBus, metrics } from '../../base';
import { Models } from '../../models';
import {
  BackendRuntimeProvider,
} from '../backend-runtime';
import { DatabaseDocReader, DocStorageOptions } from '../doc';
import { StorageRuntimeProvider } from '../storage-runtime';

const DOC_BATCH_SIZE = 100;
const WORKSPACE_BATCH_SIZE = 100;

@Injectable()
export class DocJobRunner {
  private readonly logger = new Logger(DocJobRunner.name);
  private summaryWorkspaceCursor = 0;

  constructor(
    private readonly docReader: DatabaseDocReader,
    private readonly prisma: PrismaClient,
    private readonly models: Models,
    private readonly runtime: BackendRuntimeProvider,
    private readonly storageRuntime: StorageRuntimeProvider,
    private readonly options: DocStorageOptions,
    private readonly event: EventBus
  ) {}

  @Cron(CronExpression.EVERY_30_SECONDS, { waitForCompletion: true })
  async run() {
    await Promise.allSettled([
      this.compactPendingDocUpdates(),
      this.recordPendingDocUpdatesCount(),
      this.fixEmptySummaries(),
    ]).then(results => {
      for (const result of results) {
        if (result.status === 'rejected') {
          this.logger.error('document maintenance shard failed', result.reason);
        }
      }
    });
  }

  async compactPendingDocUpdates() {
    const groups = await this.models.doc.groupedUpdatesCount(DOC_BATCH_SIZE);
    let merged = 0;
    for (const group of groups) {
      const historyMaxAgeMs = await this.options.historyMaxAge(
        group.workspaceId
      );
      try {
        const result = await this.runtime.compactPendingDocUpdates(
          group.workspaceId,
          group.id,
          DOC_BATCH_SIZE,
          this.options.historyMinInterval(group.workspaceId),
          Math.floor(historyMaxAgeMs / 1000)
        );
        if (!result.merged) continue;
        merged += Number(result.updatesMerged);
        const snapshot = await this.models.doc.getSnapshot(
          group.workspaceId,
          group.id,
          { select: { blob: true, updatedAt: true } }
        );
        if (snapshot) {
          await this.storageRuntime.rebuildDocBlobRefs(
            group.workspaceId,
            group.id,
            snapshot.updatedAt.getTime()
          );
          await this.event.emitAsync('doc.snapshot.updated', {
            workspaceId: group.workspaceId,
            docId: group.id,
            blob: Buffer.from(snapshot.blob),
          });
        }
      } catch (error) {
        this.logger.error('document compaction failed', {
          workspaceId: group.workspaceId,
          docId: group.id,
          error,
        });
      }
    }
    return { scanned: groups.length, merged };
  }

  async recordPendingDocUpdatesCount() {
    const count = await this.prisma.update.count();
    metrics.doc.gauge('pending_updates').record(count);
    return count;
  }

  async fixEmptySummaries() {
    let workspaces = await this.models.workspace.list(
      { sid: { gt: this.summaryWorkspaceCursor } },
      { id: true, sid: true },
      WORKSPACE_BATCH_SIZE
    );
    if (!workspaces.length && this.summaryWorkspaceCursor !== 0) {
      this.summaryWorkspaceCursor = 0;
      workspaces = await this.models.workspace.list(
        { sid: { gt: 0 } },
        { id: true, sid: true },
        WORKSPACE_BATCH_SIZE
      );
    }
    let fixed = 0;
    for (const workspace of workspaces) {
      const docIds = await this.models.doc.findEmptySummaryDocIds(workspace.id);
      for (const docId of docIds) {
        if (docId === workspace.id) continue;
        try {
          const content = await this.docReader.getDocContent(
            workspace.id,
            docId
          );
          if (!content) continue;
          await this.models.doc.upsertMeta(workspace.id, docId, content);
          fixed++;
        } catch (error) {
          this.logger.error('document summary repair failed', {
            workspaceId: workspace.id,
            docId,
            error,
          });
        }
      }
    }
    this.summaryWorkspaceCursor =
      workspaces.length < WORKSPACE_BATCH_SIZE
        ? 0
        : (workspaces.at(-1)?.sid ?? this.summaryWorkspaceCursor);
    return { scanned: workspaces.length, fixed };
  }
}

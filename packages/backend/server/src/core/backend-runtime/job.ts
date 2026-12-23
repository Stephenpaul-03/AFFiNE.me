import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

import { metrics } from '../../base';
import { BackendRuntimeProvider } from './provider';

const HOUSEKEEPING_BATCH_SIZE = 1000;
const HOUSEKEEPING_MAX_BATCHES = 100;

@Injectable()
export class BackendRuntimeHousekeepingJob {
  private readonly logger = new Logger(BackendRuntimeHousekeepingJob.name);

  constructor(private readonly rt: BackendRuntimeProvider) {}

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async cleanExpiredRuntimeHousekeeping() {
    const states = await this.cleanBatches(() =>
      this.rt.cleanupExpiredRuntimeStates(HOUSEKEEPING_BATCH_SIZE)
    );
    const gates = await this.cleanBatches(() =>
      this.rt.cleanupExpiredRuntimeGates(HOUSEKEEPING_BATCH_SIZE)
    );
    const rollingQuota = await this.cleanBatches(() =>
      this.rt.cleanupExpiredRollingQuota(HOUSEKEEPING_BATCH_SIZE)
    );
    this.logger.log(
      `cleaned runtime housekeeping states=${states} gates=${gates} rollingQuota=${rollingQuota}`
    );
  }

  private async cleanBatches(fn: () => Promise<number>) {
    let total = 0;
    for (let batch = 0; batch < HOUSEKEEPING_MAX_BATCHES; batch++) {
      const count = Number(await fn());
      total += count;
      if (count < HOUSEKEEPING_BATCH_SIZE) {
        break;
      }
    }
    return total;
  }
}

@Injectable()
export class BackendRuntimeSearchJob {
  constructor(private readonly rt: BackendRuntimeProvider) {}

  @Cron(CronExpression.EVERY_30_SECONDS)
  async reconcileProjection(limit = 100) {
    if (!this.rt.searchEnabled()) return 0;
    const startedAt = performance.now();
    try {
      const reconciled = await this.rt.reconcileSearchProjection(limit);
      const status = (await this.rt.searchStatus()) as {
        ready?: boolean;
        state?: string;
        metrics?: {
          scanCursor?: number;
          scanHighWater?: number;
          pendingPublications?: number;
          gcBacklog?: number;
          providerRequests?: number;
          providerLatencyMicrosAvg?: number;
          generationGcFailures?: number;
          filterDrops?: {
            missingPublished?: number;
            projectionMismatch?: number;
            canonicalPermission?: number;
          };
        };
      };
      metrics.search.counter('reconcile_runs').add(1);
      metrics.search.gauge('reconciled_workspaces').record(reconciled);
      metrics.search.gauge('generation_ready').record(status.ready ? 1 : 0, {
        state: status.state ?? 'unknown',
      });
      metrics.search
        .histogram('reconcile_latency_ms')
        .record(performance.now() - startedAt);
      const projection = status.metrics;
      if (projection) {
        metrics.search.gauge('scan_cursor').record(projection.scanCursor ?? 0);
        metrics.search
          .gauge('scan_high_water')
          .record(projection.scanHighWater ?? 0);
        metrics.search
          .gauge('pending_publications')
          .record(projection.pendingPublications ?? 0);
        metrics.search.gauge('gc_backlog').record(projection.gcBacklog ?? 0);
        metrics.search
          .gauge('provider_requests')
          .record(projection.providerRequests ?? 0);
        metrics.search
          .gauge('provider_latency_micros_avg')
          .record(projection.providerLatencyMicrosAvg ?? 0);
        metrics.search
          .gauge('generation_gc_failures')
          .record(projection.generationGcFailures ?? 0);
        metrics.search
          .gauge('filter_drops')
          .record(projection.filterDrops?.missingPublished ?? 0, {
            reason: 'missing_published',
          });
        metrics.search
          .gauge('filter_drops')
          .record(projection.filterDrops?.projectionMismatch ?? 0, {
            reason: 'projection_mismatch',
          });
        metrics.search
          .gauge('filter_drops')
          .record(projection.filterDrops?.canonicalPermission ?? 0, {
            reason: 'canonical_permission',
          });
      }
      return reconciled;
    } catch (error) {
      metrics.search.counter('reconcile_failures').add(1);
      throw error;
    }
  }
}

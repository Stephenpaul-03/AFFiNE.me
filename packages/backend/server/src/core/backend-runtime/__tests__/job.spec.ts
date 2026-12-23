import { ScheduleModule } from '@nestjs/schedule';
import ava, { TestFn } from 'ava';
import Sinon from 'sinon';
import {
  createTestingModule,
  type TestingModule,
} from '../../../__tests__/utils';
import {
  BackendRuntimeModule,
  BackendRuntimeProvider,
  BackendRuntimeWorkerModule,
} from '../index';
import {
  BackendRuntimeHousekeepingJob,
  BackendRuntimeSearchJob,
} from '../job';

interface Context {
  module: TestingModule;
  job: BackendRuntimeHousekeepingJob;
  searchJob: BackendRuntimeSearchJob;
  runtime: {
    nodeCryptoPrivateKey: Sinon.SinonStub;
    cleanupExpiredRuntimeStates: Sinon.SinonStub;
    cleanupExpiredRuntimeGates: Sinon.SinonStub;
    cleanupExpiredRollingQuota: Sinon.SinonStub;
    executeAuthSessionCommandV1: Sinon.SinonStub;
    searchEnabled: Sinon.SinonStub;
    reconcileSearchProjection: Sinon.SinonStub;
    searchStatus: Sinon.SinonStub;
  };
}

const test = ava as TestFn<Context>;

test.before(async t => {
  t.context.runtime = {
    nodeCryptoPrivateKey: Sinon.stub().returns(''),
    cleanupExpiredRuntimeStates: Sinon.stub(),
    cleanupExpiredRuntimeGates: Sinon.stub(),
    cleanupExpiredRollingQuota: Sinon.stub(),
    executeAuthSessionCommandV1: Sinon.stub().resolves({}),
    searchEnabled: Sinon.stub().returns(false),
    reconcileSearchProjection: Sinon.stub().resolves(2),
    searchStatus: Sinon.stub().resolves({ ready: true, state: 'active' }),
  };
  t.context.module = await createTestingModule({
    imports: [
      ScheduleModule.forRoot(),
      BackendRuntimeModule,
      BackendRuntimeWorkerModule,
    ],
    tapModule: builder => {
      builder
        .overrideProvider(BackendRuntimeProvider)
        .useValue(t.context.runtime);
    },
  });
  t.context.job = t.context.module.get(BackendRuntimeHousekeepingJob);
  t.context.searchJob = t.context.module.get(BackendRuntimeSearchJob);
});

test.after.always(async t => {
  await t.context.module?.close();
});

test('backend-runtime jobs clean runtime state and reconcile search', async t => {
  t.context.runtime.cleanupExpiredRuntimeStates.onCall(0).resolves(1000);
  t.context.runtime.cleanupExpiredRuntimeStates.onCall(1).resolves(2);
  t.context.runtime.cleanupExpiredRuntimeGates.resolves(1);
  t.context.runtime.cleanupExpiredRollingQuota.resolves(1);

  await t.context.job.cleanExpiredRuntimeHousekeeping();

  t.is(t.context.runtime.cleanupExpiredRuntimeStates.callCount, 2);
  t.is(t.context.runtime.cleanupExpiredRuntimeGates.callCount, 1);
  t.is(t.context.runtime.cleanupExpiredRollingQuota.callCount, 1);

  t.is(await t.context.searchJob.reconcileProjection(7), 0);
  t.false(t.context.runtime.reconcileSearchProjection.called);
  t.context.runtime.searchEnabled.returns(true);
  t.is(await t.context.searchJob.reconcileProjection(7), 2);
  t.true(t.context.runtime.reconcileSearchProjection.calledOnceWithExactly(7));
});

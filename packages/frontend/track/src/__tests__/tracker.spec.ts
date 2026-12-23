/**
 * @vitest-environment happy-dom
 */
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { resetTrackerState } from '../state';
import { tracker } from '../tracker';

const { sendTelemetryEvent, setTelemetryContext } = vi.hoisted(() => ({
  sendTelemetryEvent: vi.fn().mockResolvedValue({ queued: true }),
  setTelemetryContext: vi.fn(),
}));

vi.mock('../telemetry', () => ({
  sendTelemetryEvent,
  setTelemetryContext,
}));

const buildConfig = {
  appVersion: '0.0.0',
  appBuildType: 'stable',
  editorVersion: '0.0.0',
  isElectron: false,
  isMobileEdition: false,
  distribution: 'test',
};

beforeEach(() => {
  (globalThis as any).BUILD_CONFIG = buildConfig;
  localStorage.clear();
  sessionStorage.clear();
  sendTelemetryEvent.mockClear();
  setTelemetryContext.mockClear();
  vi.useRealTimers();
  resetTrackerState();
});

describe('personal fork telemetry', () => {
  test('does not dispatch events before or after opt-in', () => {
    tracker.track('test_event');
    tracker.opt_in_tracking();
    tracker.track('event_a');
    tracker.track_pageview();
    expect(tracker.has_opted_out_tracking()).toBe(true);
    expect(sendTelemetryEvent).not.toHaveBeenCalled();
  });
});

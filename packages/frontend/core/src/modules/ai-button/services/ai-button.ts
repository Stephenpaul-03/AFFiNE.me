import { DebugLogger } from '@affine/debug';
import {
  effect,
  exhaustMapWithTrailing,
  fromPromise,
  Service,
} from '@toeverything/infra';
import { catchError, distinctUntilChanged, EMPTY, throttleTime } from 'rxjs';

import type { AIButtonProvider } from '../provider/ai-button';

const logger = new DebugLogger('AIButtonService');

export class AIButtonService extends Service {
  constructor(private readonly aiButtonProvider?: AIButtonProvider) {
    super();
  }

  presentAIButton = effect(
    distinctUntilChanged(),
    throttleTime<boolean>(1000), // throttle time to avoid frequent calls
    exhaustMapWithTrailing((_present: boolean) => {
      return fromPromise(async () => {
        if (!this.aiButtonProvider) {
          return;
        }
        // Native AI opened the upstream Copilot UI; local models use the editor.
        await this.aiButtonProvider.dismissAIButton();
        return;
      }).pipe(
        catchError(err => {
          logger.error('presentAIButton error', err);
          return EMPTY;
        })
      );
    })
  );
}

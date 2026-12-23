import './config';

import { Global, Module } from '@nestjs/common';

import {
  OpentelemetryOptionsFactory,
} from './opentelemetry';

@Global()
@Module({
  providers: [OpentelemetryOptionsFactory],
  exports: [OpentelemetryOptionsFactory],
})
export class MetricsModule {}

export * from './metrics';
export * from './utils';
export { OpentelemetryOptionsFactory };

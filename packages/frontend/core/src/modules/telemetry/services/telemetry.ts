import { Service } from '@toeverything/infra';

// Retain the service token for upstream dependency injection, without collection.
export class TelemetryService extends Service {}

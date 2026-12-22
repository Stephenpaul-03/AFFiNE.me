import { LiveData, Service } from '@toeverything/infra';
import { CalendarIntegration } from '../entities/calendar';
import { IntegrationWriter } from '../entities/writer';
export class IntegrationService extends Service {
  writer = this.framework.createEntity(IntegrationWriter);
  calendar = this.framework.createEntity(CalendarIntegration);
  importing$ = new LiveData(false);
}

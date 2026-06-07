import { Injectable } from '@nestjs/common';
import { deriveHeadline } from './state-machine';
import type { OrderStatus } from '@somba/contracts';

@Injectable()
export class OrderEngineService {
  deriveHeadline(itemStatuses: string[]): OrderStatus {
    return deriveHeadline(itemStatuses);
  }
}

import { Injectable, Inject, Logger } from '@nestjs/common';
import { REPO } from '../../config/constants';
import type { IUserRepository } from '../../datasource/interfaces/user.repository.interface';
import type { IDeliveryTaskRepository, DeliveryTask } from '../../datasource/interfaces/delivery-task.repository.interface';
import type { IDispatchBatchRepository, DispatchBatch } from '../../datasource/interfaces/dispatch-batch.repository.interface';
import type { IZoneRepository } from '../../datasource/interfaces/zone.repository.interface';
import type { IWarehouseRepository } from '../../datasource/interfaces/warehouse.repository.interface';
import { OrderEngineService } from '../../engine/order-engine.service';
import { NotificationService } from '../notifications/notification.service';

@Injectable()
export class RiderAssignmentService {
  private readonly logger = new Logger(RiderAssignmentService.name);

  constructor(
    @Inject(REPO.USER) private readonly userRepo: IUserRepository,
    @Inject(REPO.DELIVERY_TASK) private readonly taskRepo: IDeliveryTaskRepository,
    @Inject(REPO.DISPATCH_BATCH) private readonly batchRepo: IDispatchBatchRepository,
    @Inject(REPO.ZONE) private readonly zoneRepo: IZoneRepository,
    @Inject(REPO.WAREHOUSE) private readonly warehouseRepo: IWarehouseRepository,
    private readonly orderEngine: OrderEngineService,
    private readonly notificationService: NotificationService,
  ) {}

  /**
   * Auto-assign a rider to a pickup task (§2.3).
   * "Nearest" in mock = first online rider in the seller's city sorted by id asc.
   * If no rider found, task stays unassigned and a notification is emitted.
   */
  async autoAssign(task: DeliveryTask, sellerCity: string, orderItemId: string): Promise<DeliveryTask> {
    const { rows: allRiders } = await this.userRepo.findMany({ role: 'rider', status: 'active' } as never);

    // Filter: online and matching city (riderOnline field on user row)
    const available = allRiders
      .filter((u) => (u as unknown as Record<string, unknown>)['riderOnline'] === true)
      .filter((u) => {
        // Riders may not have a city field on the user row directly;
        // city matching uses a best-effort check on any city field present
        const userRecord = u as unknown as Record<string, unknown>;
        const userCity = userRecord['city'] as string | undefined;
        return !userCity || userCity === sellerCity;
      })
      .sort((a, b) => (a.id < b.id ? -1 : 1));

    if (available.length === 0) {
      // Non-fatal: emit notification to warehouse users
      const { rows: warehouseUsers } = await this.userRepo.findMany({ role: 'warehouse', status: 'active' } as never);
      await this.notificationService.notifyMany(
        warehouseUsers.map((u) => u.id),
        'no_rider_available',
        { taskId: task.id, orderItemId },
        'in_app',
      );
      this.logger.warn(`[RiderAssignment] No online rider available in city=${sellerCity} for task=${task.id}`);
      return task;
    }

    const rider = available[0];
    const updated = await this.taskRepo.update(task.id, {
      riderId: rider.id,
      status: 'assigned',
      assignedAt: new Date().toISOString(),
    } as never);

    // Advance item status: READY_FOR_PICKUP → RIDER_ASSIGNED
    await this.orderEngine.transition(orderItemId, 'RIDER_ASSIGNED', { actorId: rider.id });

    // Notify the assigned rider (push)
    await this.notificationService.notify(
      rider.id,
      'task_assigned',
      { taskId: task.id, orderItemId },
      'push',
    );

    return updated;
  }

  /**
   * Auto-assign a rider to a dispatch batch (§2.3, delivery-zone based).
   * Zone → city → first online rider in that city sorted by id asc.
   */
  async autoAssignBatch(batch: DispatchBatch): Promise<DispatchBatch> {
    // Resolve city from zone by fetching all zones and matching by id
    let city: string | null = null;
    if (batch.zoneId) {
      const { rows: allZones } = await this.zoneRepo.findMany({} as never);
      const zone = allZones.find((z) => z.id === batch.zoneId);
      if (zone) city = zone.city;
    }

    const { rows: allRiders } = await this.userRepo.findMany({ role: 'rider', status: 'active' } as never);
    const available = allRiders
      .filter((u) => (u as unknown as Record<string, unknown>)['riderOnline'] === true)
      .filter((u) => {
        if (!city) return true;
        const userRecord = u as unknown as Record<string, unknown>;
        const userCity = userRecord['city'] as string | undefined;
        return !userCity || userCity === city;
      })
      .sort((a, b) => (a.id < b.id ? -1 : 1));

    if (available.length === 0) {
      this.logger.warn(`[RiderAssignment] No online rider for batch=${batch.id} zone=${batch.zoneId}`);
      return batch;
    }

    const rider = available[0];
    const updated = await this.batchRepo.update(batch.id, {
      riderId: rider.id,
    } as never);

    await this.notificationService.notify(
      rider.id,
      'task_assigned',
      { batchId: batch.id },
      'push',
    );

    return updated;
  }
}

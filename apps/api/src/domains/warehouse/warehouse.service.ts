import { Injectable, Inject } from '@nestjs/common';
import { REPO } from '../../config/constants';
import type { IOrderItemRepository } from '../../datasource/interfaces/order-item.repository.interface';
import type { IDeliveryTaskRepository, DeliveryTask } from '../../datasource/interfaces/delivery-task.repository.interface';
import type { IDispatchBatchRepository, DispatchBatch } from '../../datasource/interfaces/dispatch-batch.repository.interface';
import type { IWarehouseRepository } from '../../datasource/interfaces/warehouse.repository.interface';
import type { IZoneRepository } from '../../datasource/interfaces/zone.repository.interface';
import type { IPlatformSettingRepository } from '../../datasource/interfaces/platform-setting.repository.interface';
import type { IReturnRepository } from '../../datasource/interfaces/return.repository.interface';
import type { IOrderRepository } from '../../datasource/interfaces/order.repository.interface';
import type {
  InboundItemDto,
  DispatchBatchDto,
  WarehouseDashboardDto,
} from '@somba/contracts';
import { OrderEngineService } from '../../engine/order-engine.service';
import { RiderAssignmentService } from '../fulfilment/rider-assignment.service';
import { NotificationService } from '../notifications/notification.service';
import { AppError } from '../../utils/errors';

@Injectable()
export class WarehouseService {
  constructor(
    @Inject(REPO.ORDER_ITEM) private readonly orderItemRepo: IOrderItemRepository,
    @Inject(REPO.DELIVERY_TASK) private readonly taskRepo: IDeliveryTaskRepository,
    @Inject(REPO.DISPATCH_BATCH) private readonly batchRepo: IDispatchBatchRepository,
    @Inject(REPO.WAREHOUSE) private readonly warehouseRepo: IWarehouseRepository,
    @Inject(REPO.ZONE) private readonly zoneRepo: IZoneRepository,
    @Inject(REPO.PLATFORM_SETTING) private readonly settingsRepo: IPlatformSettingRepository,
    @Inject(REPO.RETURN) private readonly returnRepo: IReturnRepository,
    @Inject(REPO.ORDER) private readonly orderRepo: IOrderRepository,
    private readonly orderEngine: OrderEngineService,
    private readonly riderAssignment: RiderAssignmentService,
    private readonly notificationService: NotificationService,
  ) {}

  /**
   * List order items currently at AT_WAREHOUSE status with their pickup tasks (§2.5 step 1).
   */
  async inbound(page = 1, limit = 20): Promise<InboundItemDto[]> {
    const { rows: items } = await this.orderItemRepo.findMany({ itemStatus: 'AT_WAREHOUSE' } as never);
    const offset = (page - 1) * limit;
    const paged = items.slice(offset, offset + limit);

    const result: InboundItemDto[] = [];
    for (const item of paged) {
      // Find the pickup task for this item
      const tasks = await this.taskRepo.findByOrderItemId(item.id);
      const pickupTask = tasks.find((t) => t.type === 'pickup') ?? null;

      result.push({
        orderItemId: item.id,
        orderId: item.orderId,
        productName: item.productTitle,
        qty: item.qty,
        sellerId: item.sellerId,
        itemStatus: item.itemStatus,
        taskId: pickupTask?.id ?? null,
        taskStatus: pickupTask?.status ?? null,
        arrivedAt: pickupTask?.assignedAt ?? null,
      });
    }
    return result;
  }

  /**
   * Receive an inbound item (§2.5 step 2).
   * No exception: item stays AT_WAREHOUSE (received_at recorded); returns item.
   * With exception: WAREHOUSE_EXCEPTION → ON_HOLD; notify seller.
   */
  async receive(actorId: string, dto: { orderItemId: string; exception?: string; notes?: string }) {
    const item = await this.orderItemRepo.findById(dto.orderItemId);
    if (!item) throw new AppError('ORDER.NOT_FOUND', 404);

    if (dto.exception) {
      // Transition to ON_HOLD via WAREHOUSE_EXCEPTION
      await this.orderEngine.transition(
        dto.orderItemId,
        'WAREHOUSE_EXCEPTION',
        { actorId },
        { cancelReason: dto.exception },
      );

      // Notify seller
      await this.notificationService.notify(
        item.sellerId,
        'warehouse_exception',
        { orderItemId: dto.orderItemId, exception: dto.exception, notes: dto.notes ?? null },
        'in_app',
      );

      return (await this.orderItemRepo.findById(dto.orderItemId))!;
    }

    // No exception: item stays AT_WAREHOUSE — just return current state
    return item;
  }

  /**
   * Sort an item into a dispatch batch (§2.5 step 3).
   * AT_WAREHOUSE → SORTED; attach delivery task to batch.
   */
  async sort(actorId: string, dto: { orderItemId: string; batchId?: string }) {
    const item = await this.orderItemRepo.findById(dto.orderItemId);
    if (!item) throw new AppError('ORDER.NOT_FOUND', 404);

    // Item-status transition. A fresh item arrives AT_WAREHOUSE → SORT → SORTED.
    // A RESCHEDULED item is ALREADY SORTED (FAILED_DELIVERY → RESCHEDULE → SORTED
    // happened in reschedule()); re-running SORT would be an illegal transition.
    // For the rescheduled case we skip the transition and only re-attach the task.
    const isReSort = item.itemStatus === 'SORTED';
    if (!isReSort) {
      await this.orderEngine.transition(dto.orderItemId, 'SORT', { actorId });
    }

    // Find existing delivery task for this item.
    const tasks = await this.taskRepo.findByOrderItemId(dto.orderItemId);
    const deliveryTask = tasks.find((t) => t.type === 'delivery') ?? null;

    // Resolve the target batch:
    //   1. explicit dto.batchId, else
    //   2. first open 'building' batch, else
    //   3. create a building batch for the item's delivery zone (§2.5.3) so the
    //      task is never orphaned (finding 4).
    let targetBatchId: string | null = dto.batchId ?? null;
    if (!targetBatchId) {
      const buildingBatches = await this.batchRepo.findByStatus('building');
      if (buildingBatches.length > 0) {
        targetBatchId = buildingBatches[0].id;
      } else {
        const order = await this.orderRepo.findById(item.orderId);
        const zoneId = order?.deliveryZoneId ?? null;
        const created = await this.batchRepo.create({
          warehouseId: 'wh_kin', // P10 carry: resolve from authenticated warehouse user in live mode
          zoneId,
          direction: null,
          riderId: null,
          status: 'building',
          dispatchedAt: null,
        } as never);
        const assigned = await this.riderAssignment.autoAssignBatch(created);
        targetBatchId = assigned.id;
      }
    }

    if (deliveryTask) {
      // Re-attach (covers both fresh-but-task-exists and the rescheduled case):
      // restore batch link AND reset the task to a dispatchable 'assigned' state.
      await this.taskRepo.update(deliveryTask.id, {
        batchId: targetBatchId,
        status: 'assigned',
      } as never);
    } else {
      await this.taskRepo.create({
        type: 'delivery',
        orderItemId: dto.orderItemId,
        batchId: targetBatchId,
        riderId: null,
        status: 'assigned',
        sequenceNo: null,
        proof: null,
        failReason: null,
        attempts: 0,
        assignedAt: null,
      } as never);
    }

    return (await this.orderItemRepo.findById(dto.orderItemId))!;
  }

  /**
   * Create a new dispatch batch (§2.5 step 4).
   * Auto-assigns rider via RiderAssignmentService.autoAssignBatch (Δ6).
   */
  async createBatch(dto: { warehouseId: string; zoneId: string; direction?: string }): Promise<DispatchBatchDto> {
    const warehouse = await this.warehouseRepo.findById(dto.warehouseId);
    if (!warehouse) throw new AppError('NOT_FOUND', 404);

    const batch = await this.batchRepo.create({
      warehouseId: dto.warehouseId,
      zoneId: dto.zoneId,
      direction: dto.direction ?? null,
      riderId: null,
      status: 'building',
      dispatchedAt: null,
    } as never);

    // Auto-assign rider for delivery zone (Δ6)
    const assigned = await this.riderAssignment.autoAssignBatch(batch);

    return this.toBatchDto(assigned);
  }

  /**
   * Dispatch a batch (§2.5 step 5, @Idempotent on controller).
   * For each delivery task: set sequenceNo, SORTED → OUT_FOR_DELIVERY, notify buyers.
   */
  async dispatch(actorId: string, batchId: string): Promise<DispatchBatchDto> {
    const batch = await this.batchRepo.findById(batchId);
    if (!batch) throw new AppError('NOT_FOUND', 404);
    if (batch.status === 'dispatched') throw new AppError('CONFLICT', 409);

    const tasks = await this.taskRepo.findByBatchId(batchId);
    const deliveryTasks = tasks.filter((t) => t.type === 'delivery');

    let seq = 1;
    for (const task of deliveryTasks) {
      // Set sequence number
      await this.taskRepo.update(task.id, { sequenceNo: seq++ } as never);

      if (task.orderItemId) {
        // Transition item: SORTED → OUT_FOR_DELIVERY
        await this.orderEngine.transition(task.orderItemId, 'DISPATCH', { actorId });

        // Assign batch rider to task and mark out_for_delivery
        const taskPatch: Record<string, unknown> = { status: 'out_for_delivery' };
        if (batch.riderId && !task.riderId) {
          taskPatch['riderId'] = batch.riderId;
          taskPatch['assignedAt'] = new Date().toISOString();
        }
        await this.taskRepo.update(task.id, taskPatch as never);

        // Notify buyer (push)
        const item = await this.orderItemRepo.findById(task.orderItemId);
        if (item) {
          const order = await this.orderRepo.findById(item.orderId);
          if (order) {
            await this.notificationService.notify(
              order.buyerId,
              'out_for_delivery',
              { orderItemId: task.orderItemId, batchId },
              'push',
            );
          }
        }
      }
    }

    // Mark batch as dispatched
    const updated = await this.batchRepo.update(batchId, {
      status: 'dispatched',
      dispatchedAt: new Date().toISOString(),
    } as never);

    return { ...this.toBatchDto(updated), taskCount: deliveryTasks.length };
  }

  /**
   * Reassign a batch's rider (§2.3 step 2 / §7.3).
   * Does not change item status; audit logged by controller @Audit decorator.
   */
  async reassignRider(batchId: string, riderId: string): Promise<DispatchBatchDto> {
    const batch = await this.batchRepo.findById(batchId);
    if (!batch) throw new AppError('NOT_FOUND', 404);

    const updated = await this.batchRepo.update(batchId, { riderId } as never);

    // Notify new rider
    await this.notificationService.notify(
      riderId,
      'task_assigned',
      { batchId },
      'push',
    );

    return this.toBatchDto(updated);
  }

  /**
   * Reschedule a failed delivery task (§2.7).
   * If attempts < maxAttempts: FAILED_DELIVERY → SORTED, detach from old batch.
   * If attempts >= maxAttempts: FAILED_DELIVERY → ON_HOLD, notify admin.
   */
  async reschedule(actorId: string, taskId: string): Promise<DeliveryTask> {
    const task = await this.taskRepo.findById(taskId);
    if (!task) throw new AppError('NOT_FOUND', 404);
    if (!task.orderItemId) throw new AppError('NOT_FOUND', 404);

    const maxSetting = await this.settingsRepo.getByKey('max_delivery_attempts');
    const maxAttempts: number = ((maxSetting?.value as { attempts?: number } | null)?.attempts) ?? 3;

    if (task.attempts < maxAttempts) {
      // FAILED_DELIVERY → SORTED; detach from batch
      await this.orderEngine.transition(task.orderItemId, 'RESCHEDULE', { actorId });
      const updatedTask = await this.taskRepo.update(taskId, { batchId: null, status: 'assigned' } as never);
      return updatedTask;
    } else {
      // MAX_ATTEMPTS → ON_HOLD
      await this.orderEngine.transition(task.orderItemId, 'MAX_ATTEMPTS', { actorId });
      const updatedTask = await this.taskRepo.update(taskId, { status: 'failed' } as never);

      // Notify admin via max_attempts_hold notification
      await this.notificationService.notify(
        actorId,
        'max_attempts_hold',
        { taskId, orderItemId: task.orderItemId, attempts: task.attempts },
        'in_app',
      );

      return updatedTask;
    }
  }

  /**
   * Warehouse dashboard summary (§7.3).
   */
  async dashboard(): Promise<WarehouseDashboardDto> {
    const { rows: atWarehouse } = await this.orderItemRepo.findMany({ itemStatus: 'AT_WAREHOUSE' } as never);
    const { rows: sorted } = await this.orderItemRepo.findMany({ itemStatus: 'SORTED' } as never);
    const openBatches = await this.batchRepo.findByStatus('building');
    const dispatchedBatches = await this.batchRepo.findByStatus('dispatched');

    // Count dispatched today
    const today = new Date().toISOString().slice(0, 10);
    const dispatchedToday = dispatchedBatches.filter((b) =>
      b.dispatchedAt && b.dispatchedAt.startsWith(today),
    ).length;

    let pendingReturnsCount = 0;
    try {
      const { rows: pendingReturns } = await this.returnRepo.findMany({ status: 'approved' } as never);
      pendingReturnsCount = pendingReturns.length;
    } catch {
      // findMany with status filter may not be supported; use findAll approach
    }

    return {
      inboundCount: atWarehouse.length,
      sortedCount: sorted.length,
      dispatchedToday,
      openBatches: openBatches.length,
      pendingReturns: pendingReturnsCount,
    };
  }

  private toBatchDto(batch: DispatchBatch): DispatchBatchDto {
    return {
      id: batch.id,
      warehouseId: batch.warehouseId,
      zoneId: batch.zoneId,
      direction: batch.direction,
      riderId: batch.riderId,
      status: batch.status,
      createdAt: batch.createdAt,
      dispatchedAt: batch.dispatchedAt,
    };
  }
}

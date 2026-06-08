import { Injectable, Inject } from '@nestjs/common';
import { REPO } from '../../config/constants';
import type { IUserRepository } from '../../datasource/interfaces/user.repository.interface';
import type { IDeliveryTaskRepository, DeliveryTask } from '../../datasource/interfaces/delivery-task.repository.interface';
import type { IOrderItemRepository } from '../../datasource/interfaces/order-item.repository.interface';
import type { IPaymentRepository } from '../../datasource/interfaces/payment.repository.interface';
import type { ISellerEarningRepository } from '../../datasource/interfaces/seller-earning.repository.interface';
import type { IRiderEarningRepository } from '../../datasource/interfaces/rider-earning.repository.interface';
import type { IOrderRepository } from '../../datasource/interfaces/order.repository.interface';
import type { IPlatformSettingRepository } from '../../datasource/interfaces/platform-setting.repository.interface';
import type { PodReq, RiderTaskDto, CodSummaryDto, RiderEarningsDto } from '@somba/contracts';
import { OrderEngineService } from '../../engine/order-engine.service';
import { NotificationService } from '../notifications/notification.service';
import { AppError } from '../../utils/errors';
import { isoWeek } from '../../utils/iso-week';

@Injectable()
export class RiderService {
  constructor(
    @Inject(REPO.USER) private readonly userRepo: IUserRepository,
    @Inject(REPO.DELIVERY_TASK) private readonly taskRepo: IDeliveryTaskRepository,
    @Inject(REPO.ORDER_ITEM) private readonly orderItemRepo: IOrderItemRepository,
    @Inject(REPO.PAYMENT) private readonly paymentRepo: IPaymentRepository,
    @Inject(REPO.SELLER_EARNING) private readonly sellerEarningRepo: ISellerEarningRepository,
    @Inject(REPO.RIDER_EARNING) private readonly riderEarningRepo: IRiderEarningRepository,
    @Inject(REPO.ORDER) private readonly orderRepo: IOrderRepository,
    @Inject(REPO.PLATFORM_SETTING) private readonly settingsRepo: IPlatformSettingRepository,
    private readonly orderEngine: OrderEngineService,
    private readonly notificationService: NotificationService,
  ) {}

  /**
   * Toggle rider online/offline availability (§2.3a).
   * Persists riderOnline field on the users row.
   */
  async setAvailability(riderId: string, online: boolean): Promise<{ online: boolean }> {
    await this.userRepo.update(riderId, { riderOnline: online } as never);
    return { online };
  }

  /**
   * List tasks assigned to this rider (§2.4 step 1).
   */
  async listTasks(riderId: string, statusFilter?: string): Promise<RiderTaskDto[]> {
    const tasks = await this.taskRepo.findByRiderId(riderId);
    const filtered = statusFilter
      ? tasks.filter((t) => t.status === statusFilter)
      : tasks;
    // Sort by sequenceNo asc, then createdAt asc
    filtered.sort((a, b) => {
      const seqDiff = (a.sequenceNo ?? 9999) - (b.sequenceNo ?? 9999);
      if (seqDiff !== 0) return seqDiff;
      return a.createdAt < b.createdAt ? -1 : 1;
    });
    return filtered.map(this.toTaskDto);
  }

  /**
   * Get a single task — must be assigned to the calling rider.
   */
  async getTask(riderId: string, taskId: string): Promise<RiderTaskDto> {
    const task = await this.taskRepo.findById(taskId);
    if (!task) throw new AppError('NOT_FOUND', 404);
    if (task.riderId !== riderId) throw new AppError('FULFILMENT.TASK_NOT_YOURS', 403);
    return this.toTaskDto(task);
  }

  /**
   * Accept a task (§2.4 step 2). No item status change; task moves to 'accepted'.
   */
  async acceptTask(riderId: string, taskId: string): Promise<RiderTaskDto> {
    const task = await this.taskRepo.findById(taskId);
    if (!task) throw new AppError('NOT_FOUND', 404);
    if (task.riderId !== riderId) throw new AppError('FULFILMENT.TASK_NOT_YOURS', 403);
    if (task.status === 'accepted') throw new AppError('CONFLICT', 409);

    const updated = await this.taskRepo.update(taskId, { status: 'accepted' } as never);
    return this.toTaskDto(updated);
  }

  /**
   * Update task status based on an event (§2.4 steps 3-4, §2.6 step 1).
   * Events: collected → at_warehouse → out_for_delivery (idempotent).
   */
  async updateStatus(riderId: string, taskId: string, event: string): Promise<RiderTaskDto> {
    const task = await this.taskRepo.findById(taskId);
    if (!task) throw new AppError('NOT_FOUND', 404);
    if (task.riderId !== riderId) throw new AppError('FULFILMENT.TASK_NOT_YOURS', 403);

    // Map event → task status + item engine event
    const EVENT_MAP: Record<string, { taskStatus: string; itemEvent?: string }> = {
      collected: { taskStatus: 'collected', itemEvent: 'RIDER_COLLECTED' },
      at_warehouse: { taskStatus: 'at_warehouse', itemEvent: 'ARRIVE_WAREHOUSE' },
      out_for_delivery: { taskStatus: 'out_for_delivery' }, // idempotent; item already OUT_FOR_DELIVERY from DISPATCH
    };

    const mapping = EVENT_MAP[event];
    if (!mapping) throw new AppError('STATE.ILLEGAL_TRANSITION', 409);

    const updated = await this.taskRepo.update(taskId, { status: mapping.taskStatus } as never);

    if (mapping.itemEvent && task.orderItemId) {
      await this.orderEngine.transition(task.orderItemId, mapping.itemEvent, { actorId: riderId });

      if (mapping.itemEvent === 'RIDER_COLLECTED') {
        const item = await this.orderItemRepo.findById(task.orderItemId);
        if (item) {
          const order = await this.orderRepo.findById(item.orderId);
          if (order) {
            await this.notificationService.notify(
              order.buyerId,
              'item_picked_up',
              { orderItemId: task.orderItemId, taskId },
              'in_app',
            );
          }
        }
      }
    }

    return this.toTaskDto(updated);
  }

  /**
   * Capture proof of delivery (§2.6 step 2).
   * Validates proof, handles COD, transitions item to DELIVERED, accrues earnings.
   */
  async capturePod(riderId: string, taskId: string, dto: PodReq): Promise<RiderTaskDto> {
    const task = await this.taskRepo.findById(taskId);
    if (!task) throw new AppError('NOT_FOUND', 404);
    if (task.riderId !== riderId) throw new AppError('FULFILMENT.TASK_NOT_YOURS', 403);

    // Validate proof per method (§6)
    // OTP: any 4-digit string accepted in mock; empty → invalid
    // Photo/signature: value must be non-empty (already guaranteed by zod min(1))
    if (dto.method === 'otp') {
      if (!/^\d{4}$/.test(dto.value)) {
        throw new AppError('FULFILMENT.INVALID_POD', 422);
      }
    } else {
      // photo / signature: value is required (min(1) in schema) — nothing extra to check
    }

    if (!task.orderItemId) throw new AppError('NOT_FOUND', 404);
    const item = await this.orderItemRepo.findById(task.orderItemId);
    if (!item) throw new AppError('NOT_FOUND', 404);

    // COD: record collected amount + rider on payment (§2.6 step 2)
    const payment = await this.paymentRepo.findByOrderId(item.orderId);
    if (payment && payment.provider === 'cod') {
      await this.paymentRepo.update(payment.id, {
        collectedByRiderId: riderId,
        codCollectedAt: new Date().toISOString(),
        // Persist rider-collected amount; default to full payment.amount when the
        // rider omits it (door-collected the exact due). Variance vs amount is
        // computed later at remittance reconcile — POD is never blocked (§6).
        codAmountCollected: dto.codAmountCollected ?? payment.amount,
      } as never);
    }

    // Write proof and advance task status
    const proofRecord = {
      method: dto.method,
      value: dto.value,
      recipient: dto.recipient,
      notes: dto.notes ?? null,
      receivedAt: new Date().toISOString(),
    };
    await this.taskRepo.update(taskId, {
      status: 'delivered',
      proof: proofRecord,
    } as never);

    // Transition item: OUT_FOR_DELIVERY → DELIVERED
    await this.orderEngine.transition(task.orderItemId, 'POD_CAPTURED', { actorId: riderId });

    // Accrue seller_earnings (placeholder — gross only; commission/net=gross in P3, P4 recomputes)
    const isCodPayment = payment?.provider === 'cod';
    await this.sellerEarningRepo.create({
      sellerId: item.sellerId,
      orderItemId: task.orderItemId,
      gross: item.qty * item.unitPrice,
      commission: 0,
      net: item.qty * item.unitPrice,
      status: 'pending',
      codGated: isCodPayment,
      clearedAt: null,
      payoutId: null,
    } as never);

    // Accrue rider_earnings (flat per-task fee from settings)
    const feeSetting = await this.settingsRepo.getByKey('rider_task_fee');
    const riderFee: number = ((feeSetting?.value as { usd?: number } | null)?.usd) ?? 1.5;
    await this.riderEarningRepo.create({
      riderId,
      taskId,
      amount: riderFee,
      status: 'accrued',
      period: isoWeek(new Date()),
    } as never);

    // Notify buyer: delivered + review prompt
    const order = await this.orderRepo.findById(item.orderId);
    if (order) {
      await this.notificationService.notify(
        order.buyerId,
        'delivered',
        { orderItemId: task.orderItemId, taskId },
        'push',
      );
      await this.notificationService.notify(
        order.buyerId,
        'review_prompt',
        { orderItemId: task.orderItemId, orderId: item.orderId },
        'in_app',
      );
    }

    const updatedTask = await this.taskRepo.findById(taskId);
    return this.toTaskDto(updatedTask!);
  }

  /**
   * Mark a task as failed (§2.6 step 3).
   * OUT_FOR_DELIVERY → FAILED_DELIVERY; task status = 'failed'.
   */
  async failTask(riderId: string, taskId: string, reason: string): Promise<RiderTaskDto> {
    const task = await this.taskRepo.findById(taskId);
    if (!task) throw new AppError('NOT_FOUND', 404);
    if (task.riderId !== riderId) throw new AppError('FULFILMENT.TASK_NOT_YOURS', 403);

    const updated = await this.taskRepo.update(taskId, {
      status: 'failed',
      failReason: reason,
      attempts: task.attempts + 1,
    } as never);

    if (task.orderItemId) {
      await this.orderEngine.transition(
        task.orderItemId,
        'DELIVERY_FAIL',
        { actorId: riderId },
      );

      const item = await this.orderItemRepo.findById(task.orderItemId);
      const order = item ? await this.orderRepo.findById(item.orderId) : null;
      if (order) {
        await this.notificationService.notify(
          order.buyerId,
          'delivery_failed',
          { orderItemId: task.orderItemId, taskId, reason },
          'in_app',
        );
      }
      // Notify warehouse
      const { rows: warehouseUsers } = await this.userRepo.findMany({ role: 'warehouse', status: 'active' } as never);
      await this.notificationService.notifyMany(
        warehouseUsers.map((u) => u.id),
        'delivery_failed',
        { orderItemId: task.orderItemId, taskId, reason },
        'in_app',
      );
    }

    return this.toTaskDto(updated);
  }

  /**
   * COD summary for the rider's shift (§2.6 step 4).
   * Returns sum of COD payments where collectedByRiderId=riderId AND codReconciledAt IS NULL.
   */
  async codSummary(riderId: string): Promise<CodSummaryDto> {
    const today = new Date().toISOString().slice(0, 10);

    // Find all delivery tasks by this rider that are delivered
    const tasks = await this.taskRepo.findByRiderId(riderId);
    const deliveredTasks = tasks.filter((t) => t.type === 'delivery' && t.orderItemId);

    const deliveries: CodSummaryDto['deliveries'] = [];
    let amountExpected = 0;

    for (const t of deliveredTasks) {
      if (!t.orderItemId) continue;
      const item = await this.orderItemRepo.findById(t.orderItemId);
      if (!item) continue;
      const payment = await this.paymentRepo.findByOrderId(item.orderId);
      if (!payment) continue;
      if (payment.provider !== 'cod') continue;
      if (payment.collectedByRiderId !== riderId) continue;
      if (payment.codReconciledAt !== null) continue;

      amountExpected += payment.amount;
      deliveries.push({
        taskId: t.id,
        orderItemId: t.orderItemId,
        amountExpected: payment.amount,
        amountCollected: payment.codAmountCollected,
      });
    }

    return {
      shiftDate: today,
      amountExpected,
      deliveries,
    };
  }

  /**
   * List rider earnings, optionally filtered by period (§7.2).
   */
  async earnings(riderId: string, period?: string): Promise<RiderEarningsDto> {
    const allRows = await this.riderEarningRepo.findByRider(riderId);
    const rows = period ? allRows.filter((r) => r.period === period) : allRows;
    const total = rows.reduce((sum, r) => sum + r.amount, 0);
    return {
      riderId,
      period: period ?? null,
      total,
      rows: rows.map((r) => ({
        id: r.id,
        taskId: r.taskId,
        amount: r.amount,
        status: r.status,
        period: r.period,
        createdAt: r.createdAt,
      })),
    };
  }

  private toTaskDto(task: DeliveryTask): RiderTaskDto {
    return {
      id: task.id,
      type: task.type,
      orderItemId: task.orderItemId,
      batchId: task.batchId,
      riderId: task.riderId,
      status: task.status,
      sequenceNo: task.sequenceNo,
      proof: task.proof,
      failReason: task.failReason,
      attempts: task.attempts,
      assignedAt: task.assignedAt,
      createdAt: task.createdAt,
    };
  }
}

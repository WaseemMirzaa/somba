import { Controller, Get, Post, Param, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  zReceiveReq,
  zSortReq,
  zCreateBatchReq,
  zReassignReq,
  zDispositionReq,
  zCreateRemittanceReq,
  zReconcileReq,
  type ReceiveReq,
  type SortReq,
  type CreateBatchReq,
  type ReassignReq,
  type DispositionReq,
  type CreateRemittanceReq,
  type ReconcileReq,
  type PublicUser,
} from '@somba/contracts';
import { WarehouseService } from './warehouse.service';
import { ReturnService } from '../fulfilment/return.service';
import { CodReconciliationService } from '../finance/cod-reconciliation.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { Capabilities } from '../../common/decorators/capabilities.decorator';
import { Audit } from '../../common/decorators/audit.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZBody, ZParam, ZQuery } from '../../common/decorators/zod-param.decorator';
import { Idempotent } from '../../common/decorators/idempotent.decorator';
import { z } from 'zod';

@SkipThrottle({ auth: true, otp: true })
@Controller()
export class WarehouseController {
  constructor(
    private readonly warehouseService: WarehouseService,
    private readonly returnService: ReturnService,
    private readonly codReconciliation: CodReconciliationService,
  ) {}

  // ── STATIC routes FIRST (before any :id param routes) ──────────────────────

  @Get('warehouse/inbound')
  @Roles('warehouse')
  inbound(
    @ZQuery(z.object({ page: z.coerce.number().int().positive().optional(), limit: z.coerce.number().int().positive().optional() }))
    query: { page?: number; limit?: number },
  ) {
    return this.warehouseService.inbound(query.page, query.limit);
  }

  @Get('warehouse/dashboard')
  @Roles('warehouse')
  dashboard() {
    return this.warehouseService.dashboard();
  }

  @Post('warehouse/receive')
  @HttpCode(HttpStatus.OK)
  @Capabilities('warehouse_ops')
  receive(
    @CurrentUser() user: PublicUser,
    @ZBody(zReceiveReq) body: ReceiveReq,
  ) {
    return this.warehouseService.receive(user.id, body);
  }

  @Post('warehouse/sort')
  @HttpCode(HttpStatus.OK)
  @Capabilities('warehouse_ops')
  sort(
    @CurrentUser() user: PublicUser,
    @ZBody(zSortReq) body: SortReq,
  ) {
    return this.warehouseService.sort(user.id, body);
  }

  @Post('warehouse/batches')
  @Capabilities('warehouse_ops')
  createBatch(
    @ZBody(zCreateBatchReq) body: CreateBatchReq,
  ) {
    return this.warehouseService.createBatch(body);
  }

  // ── PARAM batch routes ──────────────────────────────────────────────────────

  @Post('warehouse/batches/:id/dispatch')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  @Capabilities('warehouse_ops')
  dispatch(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
  ) {
    return this.warehouseService.dispatch(user.id, params.id);
  }

  @Post('warehouse/batches/:id/reassign-rider')
  @HttpCode(HttpStatus.OK)
  @Capabilities('warehouse_ops')
  @Audit('reassign_rider', 'dispatch_batch')
  reassignRider(
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(zReassignReq) body: ReassignReq,
  ) {
    return this.warehouseService.reassignRider(params.id, body.riderId);
  }

  @Post('warehouse/tasks/:id/reschedule')
  @HttpCode(HttpStatus.OK)
  @Capabilities('warehouse_ops')
  reschedule(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
  ) {
    return this.warehouseService.reschedule(user.id, params.id);
  }

  // ── Returns (warehouse) — static collection before :id ─────────────────────

  @Get('warehouse/returns')
  @Roles('warehouse')
  listReturns(
    @ZQuery(z.object({
      page: z.coerce.number().int().positive().optional(),
      limit: z.coerce.number().int().positive().optional(),
    }))
    query: { page?: number; limit?: number },
  ) {
    return this.returnService.warehouseListReturns(query);
  }

  @Post('warehouse/returns/:id/disposition')
  @HttpCode(HttpStatus.OK)
  @Capabilities('warehouse_ops')
  @Audit('return_intake', 'return')
  warehouseDisposition(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(zDispositionReq) body: DispositionReq,
  ) {
    return this.returnService.warehouseDisposition(user.id, params.id, body);
  }

  // ── COD Remittances (warehouse) — static collection before :id ─────────────

  @Get('warehouse/cod/remittances')
  @Capabilities('reconcile_cod')
  listCodRemittances(
    @ZQuery(z.object({
      status: z.string().optional(),
      page: z.coerce.number().int().positive().optional(),
      limit: z.coerce.number().int().positive().optional(),
    }))
    query: { status?: string; page?: number; limit?: number },
  ) {
    return this.codReconciliation.listRemittances(query);
  }

  @Post('warehouse/cod/remittances')
  @Capabilities('reconcile_cod')
  createCodRemittance(
    @CurrentUser() user: PublicUser,
    @ZBody(zCreateRemittanceReq) body: CreateRemittanceReq,
  ) {
    return this.codReconciliation.createRemittance(user.id, body);
  }

  @Post('warehouse/cod/remittances/:id/reconcile')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  @Capabilities('reconcile_cod')
  @Audit('reconcile_cod', 'cod_remittance')
  reconcileCod(
    @CurrentUser() user: PublicUser,
    @ZParam(z.object({ id: z.string().min(1) })) params: { id: string },
    @ZBody(zReconcileReq) body: ReconcileReq,
  ) {
    return this.codReconciliation.reconcile(user.id, params.id, body);
  }
}

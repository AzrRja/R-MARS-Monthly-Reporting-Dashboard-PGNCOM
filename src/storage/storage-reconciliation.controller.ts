import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { StorageReconciliationService } from './storage-reconciliation.service';

/**
 * Read-only storage reconciliation endpoint.
 *
 * ADMIN-only: it inspects the whole storage root across all reports, so it must
 * not be exposed to PIC/VIEWER. The underlying service performs no writes — no
 * file is moved/deleted and no row is modified. Absolute server paths are never
 * returned; findings carry relative keys only.
 */
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('storage')
export class StorageReconciliationController {
  constructor(private readonly svc: StorageReconciliationService) {}

  @Get('reconciliation')
  @Roles('ADMIN')
  reconcile() {
    return this.svc.reconcile();
  }
}

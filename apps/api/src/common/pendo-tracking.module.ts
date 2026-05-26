import { Global, Module } from '@nestjs/common';
import { PendoTrackingService } from './pendo-tracking.service';

@Global()
@Module({
  providers: [PendoTrackingService],
  exports: [PendoTrackingService],
})
export class PendoTrackingModule {}

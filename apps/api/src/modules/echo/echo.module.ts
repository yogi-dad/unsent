import { Module } from '@nestjs/common';
import { EchoController } from './echo.controller';
import { EchoService } from './echo.service';
import { EchoGateway } from './echo.gateway';

@Module({
  controllers: [EchoController],
  providers: [EchoService, EchoGateway],
})
export class EchoModule {}

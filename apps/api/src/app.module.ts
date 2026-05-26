import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { PrismaModule } from './prisma/prisma.module';
import { PendoTrackingModule } from './common/pendo-tracking.module';
import { SessionModule } from './modules/session/session.module';
import { LetterModule } from './modules/letter/letter.module';
import { EchoModule } from './modules/echo/echo.module';
import { MirrorModule } from './modules/mirror/mirror.module';
import { SafetyModule } from './modules/safety/safety.module';
import { AuthModule } from './modules/auth/auth.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ name: 'global', ttl: 60000, limit: 100 }]),
    PrismaModule,
    PendoTrackingModule,
    SessionModule,
    LetterModule,
    EchoModule,
    MirrorModule,
    SafetyModule,
    AuthModule,
  ],
  controllers: [AppController],
})
export class AppModule {}

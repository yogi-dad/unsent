import { Controller, Post, Req, UseGuards } from '@nestjs/common';
import { SessionService } from './session.service';
import { FirebaseAuthGuard } from '../auth/auth.guard';

@Controller('session')
export class SessionController {
  constructor(private readonly sessionService: SessionService) {}

  @Post('start')
  @UseGuards(FirebaseAuthGuard)
  async start(@Req() req: { hashedUid: string }) {
    return this.sessionService.startSession(req.hashedUid);
  }
}

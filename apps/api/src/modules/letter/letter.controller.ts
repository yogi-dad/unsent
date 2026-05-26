import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { LetterService } from './letter.service';
import { ReleaseLetterDto } from './dto/release-letter.dto';
import { FirebaseAuthGuard } from '../auth/auth.guard';

@Controller('letter')
export class LetterController {
  constructor(private readonly letterService: LetterService) {}

  @Post('release')
  @UseGuards(FirebaseAuthGuard)
  async release(
    @Req() req: { hashedUid: string },
    @Body() dto: ReleaseLetterDto,
  ) {
    return this.letterService.logEntry(req.hashedUid, dto);
  }
}

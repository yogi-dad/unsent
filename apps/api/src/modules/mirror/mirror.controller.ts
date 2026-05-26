import { Controller } from '@nestjs/common';
import { MirrorService } from './mirror.service';

@Controller('mirror')
export class MirrorController {
  constructor(private readonly mirrorService: MirrorService) {}
}

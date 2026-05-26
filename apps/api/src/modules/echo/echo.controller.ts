import { Controller } from '@nestjs/common';
import { EchoService } from './echo.service';

@Controller('echo')
export class EchoController {
  constructor(private readonly echoService: EchoService) {}
}

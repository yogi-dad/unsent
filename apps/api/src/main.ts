import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { SecureLogger } from './common/logger/secure-logger';

async function bootstrap(): Promise<void> {
  const logger = new SecureLogger();
  const app = await NestFactory.create(AppModule, { logger });

  // Strip IP address before it reaches any service
  app.set('trust proxy', 1);
  app.use((req: Record<string, unknown>, _res: unknown, next: () => void) => {
    delete req.ip;
    delete req.ips;
    (req.headers as Record<string, unknown>)['x-forwarded-for'] = undefined;
    next();
  });

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'", ...(process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173').split(',')],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          objectSrc: ["'none'"],
        },
      },
      hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
      referrerPolicy: { policy: 'no-referrer' },
      xFrameOptions: { action: 'deny' },
    }),
  );

  app.enableCors({
    origin: (process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173').split(','),
    methods: ['GET', 'POST', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false,
    maxAge: 86400,
  });

  app.setGlobalPrefix(process.env.API_PREFIX ?? 'api/v1');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  const port = Number(process.env.PORT) || 5000;
  await app.listen(port);
  logger.log(`API listening on port ${port}`, 'Bootstrap');
}

bootstrap();

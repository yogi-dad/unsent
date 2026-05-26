import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';
import * as crypto from 'crypto';

@Injectable()
export class FirebaseAuthGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: this.config.get<string>('FIREBASE_PROJECT_ID'),
          clientEmail: this.config.get<string>('FIREBASE_CLIENT_EMAIL'),
          privateKey: this.config
            .get<string>('FIREBASE_PRIVATE_KEY')
            ?.replace(/\\n/g, '\n'),
        }),
      });
    }
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Record<string, unknown>>();
    const token = this.extractToken(req);
    if (!token) throw new UnauthorizedException();

    const decoded = await admin.auth().verifyIdToken(token).catch(() => {
      throw new UnauthorizedException();
    });

    const pepper = this.config.get<string>('UID_PEPPER') ?? '';
    (req as Record<string, unknown>).hashedUid = crypto
      .createHash('sha256')
      .update(decoded.uid + pepper)
      .digest('hex');

    return true;
  }

  private extractToken(req: Record<string, unknown>): string | null {
    const headers = req.headers as Record<string, string> | undefined;
    const auth = headers?.['authorization'] ?? '';
    if (!auth.startsWith('Bearer ')) return null;
    return auth.slice(7);
  }
}

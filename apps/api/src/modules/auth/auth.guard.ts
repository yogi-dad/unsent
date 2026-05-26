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
  private readonly pepper: string;

  constructor(private readonly config: ConfigService) {
    const projectId = this.config.get<string>('FIREBASE_PROJECT_ID');
    const clientEmail = this.config.get<string>('FIREBASE_CLIENT_EMAIL');
    const privateKey = this.config.get<string>('FIREBASE_PRIVATE_KEY')?.replace(/\\n/g, '\n');
    const pepper = this.config.get<string>('UID_PEPPER');

    if (!projectId || !clientEmail || !privateKey) {
      throw new Error(
        'Missing required Firebase env vars: FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY',
      );
    }
    if (!pepper) {
      throw new Error('Missing required env var: UID_PEPPER');
    }

    this.pepper = pepper;

    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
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

    req.hashedUid = crypto
      .createHash('sha256')
      .update(decoded.uid + this.pepper)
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

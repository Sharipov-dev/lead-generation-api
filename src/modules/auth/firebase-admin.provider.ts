import { FactoryProvider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { Auth, getAuth } from 'firebase-admin/auth';
import type { AppConfig } from '../../config/configuration.js';

export const FIREBASE_AUTH = Symbol('FIREBASE_AUTH');

const APP_NAME = 'lead-generation';

/** Firebase Admin Auth instance. Inject with `@Inject(FIREBASE_AUTH) auth: Auth`. */
export const firebaseAuthProvider: FactoryProvider<Auth> = {
  provide: FIREBASE_AUTH,
  inject: [ConfigService],
  useFactory: (config: ConfigService<AppConfig, true>) => {
    const { projectId, serviceAccount } = config.get('firebase', {
      infer: true,
    });

    const app =
      getApps().find((a) => a.name === APP_NAME) ??
      initializeApp(
        {
          projectId,
          ...(serviceAccount && {
            credential: cert({ projectId, ...serviceAccount }),
          }),
        },
        APP_NAME,
      );

    return getAuth(app);
  },
};

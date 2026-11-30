import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
  type AppCheck,
} from 'firebase/app-check';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import { getFirebaseConfigStatus, readFirebaseEnvConfig } from './config';

export interface FirebaseRuntimeServices {
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
  appCheck: AppCheck | null;
  googleProvider: GoogleAuthProvider | null;
  initError: string | null;
}

export interface FirestoreConnectivityResult {
  connected: boolean;
  checkedAtMs: number;
  errorMessage?: string;
}

declare global {
  interface Window {
    FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string;
  }
}

let cachedServices: FirebaseRuntimeServices | null = null;

export function getFirebaseServices(): FirebaseRuntimeServices {
  if (cachedServices) {
    return cachedServices;
  }

  const status = getFirebaseConfigStatus();
  if (!status.isConfigured) {
    cachedServices = {
      app: null,
      auth: null,
      db: null,
      appCheck: null,
      googleProvider: null,
      initError: `Missing Firebase environment configuration: ${status.missingRequiredKeys.join(', ')}`,
    };
    return cachedServices;
  }

  const envConfig = readFirebaseEnvConfig();

  try {
    const existingApps = getApps();
    const app =
      existingApps.length > 0
        ? existingApps[0]
        : initializeApp({
            apiKey: envConfig.apiKey,
            authDomain: envConfig.authDomain,
            projectId: envConfig.projectId,
            storageBucket: envConfig.storageBucket || undefined,
            messagingSenderId: envConfig.messagingSenderId || undefined,
            appId: envConfig.appId,
          });

    let appCheck: AppCheck | null = null;
    if (typeof window !== 'undefined' && envConfig.appCheckSiteKey) {
      if (import.meta.env.DEV && envConfig.appCheckDebug) {
        window.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
      }

      const provider =
        envConfig.appCheckProvider === 'recaptcha-v3'
          ? new ReCaptchaV3Provider(envConfig.appCheckSiteKey)
          : new ReCaptchaEnterpriseProvider(envConfig.appCheckSiteKey);

      appCheck = initializeAppCheck(app, {
        provider,
        isTokenAutoRefreshEnabled: true,
      });
    }

    const auth = getAuth(app);
    const db = envConfig.firestoreDatabaseId
      ? getFirestore(app, envConfig.firestoreDatabaseId)
      : getFirestore(app);

    const googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });

    cachedServices = {
      app,
      auth,
      db,
      appCheck,
      googleProvider,
      initError: null,
    };
    return cachedServices;
  } catch (error) {
    cachedServices = {
      app: null,
      auth: null,
      db: null,
      appCheck: null,
      googleProvider: null,
      initError: error instanceof Error ? error.message : 'Failed to initialize Firebase SDK.',
    };
    return cachedServices;
  }
}

export async function testFirestoreConnection(): Promise<FirestoreConnectivityResult> {
  const { db } = getFirebaseServices();
  const checkedAtMs = Date.now();

  if (!db) {
    return {
      connected: false,
      checkedAtMs,
      errorMessage: 'Firestore is not initialized because Firebase configuration is incomplete.',
    };
  }

  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return {
      connected: true,
      checkedAtMs,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Permission-denied on the probe doc still confirms the Firestore endpoint is reachable
    if (message.includes('Missing or insufficient permissions') || message.includes('permission-denied')) {
      return {
        connected: true,
        checkedAtMs,
      };
    }
    return {
      connected: false,
      checkedAtMs,
      errorMessage: message.includes('the client is offline')
        ? 'Firestore client is offline or configuration could not reach the database.'
        : message,
    };
  }
}

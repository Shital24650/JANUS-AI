import type { FirebaseConfigStatus, FirebaseEnvConfig } from '../../types/janus';

const PLACEHOLDER_MARKERS = [
  'YOUR_FIREBASE_',
  'YOUR_PROJECT_ID',
  'YOUR_MESSAGING_',
  'YOUR_RECAPTCHA_',
  'MY_GEMINI_',
  'MY_APP_URL',
  'remixed-project-id',
];

export function isRealEnvValue(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return false;
  }
  return !PLACEHOLDER_MARKERS.some((marker) => trimmed.includes(marker));
}

export interface EnvSource {
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_STORAGE_BUCKET?: string;
  VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  VITE_FIREBASE_APP_ID?: string;
  VITE_FIREBASE_FIRESTORE_DATABASE_ID?: string;
  VITE_FIREBASE_APPCHECK_SITE_KEY?: string;
  VITE_FIREBASE_APPCHECK_PROVIDER?: string;
  VITE_FIREBASE_APPCHECK_DEBUG?: string;
  VITE_FIREBASE_AI_CLOUD_MODEL?: string;
}

function getViteEnv(): EnvSource {
  if (typeof import.meta !== 'undefined' && import.meta.env) {
    return import.meta.env as unknown as EnvSource;
  }
  return {};
}

export const REQUIRED_FIREBASE_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

export const RECOMMENDED_FIREBASE_ENV_KEYS = [
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APPCHECK_SITE_KEY',
] as const;

export const DEFAULT_CLOUD_MODEL = 'gemini-3.8-flash';

export function readFirebaseEnvConfig(envSource: EnvSource = getViteEnv()): FirebaseEnvConfig {
  const providerRaw = envSource.VITE_FIREBASE_APPCHECK_PROVIDER?.trim();
  const appCheckProvider =
    providerRaw === 'recaptcha-v3' ? 'recaptcha-v3' : 'recaptcha-enterprise';

  const cloudModel = isRealEnvValue(envSource.VITE_FIREBASE_AI_CLOUD_MODEL)
    ? envSource.VITE_FIREBASE_AI_CLOUD_MODEL.trim()
    : DEFAULT_CLOUD_MODEL;

  return {
    apiKey: isRealEnvValue(envSource.VITE_FIREBASE_API_KEY)
      ? envSource.VITE_FIREBASE_API_KEY.trim()
      : '',
    authDomain: isRealEnvValue(envSource.VITE_FIREBASE_AUTH_DOMAIN)
      ? envSource.VITE_FIREBASE_AUTH_DOMAIN.trim()
      : '',
    projectId: isRealEnvValue(envSource.VITE_FIREBASE_PROJECT_ID)
      ? envSource.VITE_FIREBASE_PROJECT_ID.trim()
      : '',
    storageBucket: isRealEnvValue(envSource.VITE_FIREBASE_STORAGE_BUCKET)
      ? envSource.VITE_FIREBASE_STORAGE_BUCKET.trim()
      : '',
    messagingSenderId: isRealEnvValue(envSource.VITE_FIREBASE_MESSAGING_SENDER_ID)
      ? envSource.VITE_FIREBASE_MESSAGING_SENDER_ID.trim()
      : '',
    appId: isRealEnvValue(envSource.VITE_FIREBASE_APP_ID)
      ? envSource.VITE_FIREBASE_APP_ID.trim()
      : '',
    firestoreDatabaseId: isRealEnvValue(envSource.VITE_FIREBASE_FIRESTORE_DATABASE_ID)
      ? envSource.VITE_FIREBASE_FIRESTORE_DATABASE_ID.trim()
      : undefined,
    appCheckSiteKey: isRealEnvValue(envSource.VITE_FIREBASE_APPCHECK_SITE_KEY)
      ? envSource.VITE_FIREBASE_APPCHECK_SITE_KEY.trim()
      : undefined,
    appCheckProvider,
    appCheckDebug: envSource.VITE_FIREBASE_APPCHECK_DEBUG?.trim().toLowerCase() === 'true',
    cloudModel,
  };
}

export function getFirebaseConfigStatus(envSource: EnvSource = getViteEnv()): FirebaseConfigStatus {
  const config = readFirebaseEnvConfig(envSource);
  const missingRequiredKeys: string[] = [];

  if (!config.apiKey) missingRequiredKeys.push('VITE_FIREBASE_API_KEY');
  if (!config.authDomain) missingRequiredKeys.push('VITE_FIREBASE_AUTH_DOMAIN');
  if (!config.projectId) missingRequiredKeys.push('VITE_FIREBASE_PROJECT_ID');
  if (!config.appId) missingRequiredKeys.push('VITE_FIREBASE_APP_ID');

  const missingOptionalKeys: string[] = [];
  if (!config.storageBucket) missingOptionalKeys.push('VITE_FIREBASE_STORAGE_BUCKET');
  if (!config.messagingSenderId) missingOptionalKeys.push('VITE_FIREBASE_MESSAGING_SENDER_ID');
  if (!config.appCheckSiteKey) missingOptionalKeys.push('VITE_FIREBASE_APPCHECK_SITE_KEY');

  return {
    isConfigured: missingRequiredKeys.length === 0,
    isAppCheckConfigured: Boolean(config.appCheckSiteKey),
    missingRequiredKeys,
    missingOptionalKeys,
    projectId: config.projectId || null,
    cloudModel: config.cloudModel,
    appCheckProvider: config.appCheckProvider,
  };
}

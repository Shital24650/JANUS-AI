import { describe, expect, it } from 'vitest';
import { getFirebaseConfigStatus, isRealEnvValue, readFirebaseEnvConfig } from '../config';

describe('Firebase Environment Config Validation', () => {
  it('rejects empty strings and template placeholders', () => {
    expect(isRealEnvValue('')).toBe(false);
    expect(isRealEnvValue('   ')).toBe(false);
    expect(isRealEnvValue('YOUR_FIREBASE_API_KEY')).toBe(false);
    expect(isRealEnvValue('YOUR_PROJECT_ID.firebaseapp.com')).toBe(false);
    expect(isRealEnvValue('remixed-project-id')).toBe(false);
    expect(isRealEnvValue('AIzaSyRealKey123')).toBe(true);
  });

  it('reports missing required keys honestly when unconfigured', () => {
    const status = getFirebaseConfigStatus({
      VITE_FIREBASE_API_KEY: 'YOUR_FIREBASE_API_KEY',
      VITE_FIREBASE_PROJECT_ID: '',
    });

    expect(status.isConfigured).toBe(false);
    expect(status.isAppCheckConfigured).toBe(false);
    expect(status.projectId).toBeNull();
    expect(status.missingRequiredKeys).toEqual([
      'VITE_FIREBASE_API_KEY',
      'VITE_FIREBASE_AUTH_DOMAIN',
      'VITE_FIREBASE_PROJECT_ID',
      'VITE_FIREBASE_APP_ID',
    ]);
  });

  it('recognizes valid Firebase, Firestore (default), and App Check Enterprise config', () => {
    const env = {
      VITE_FIREBASE_API_KEY: 'AIzaSyTestKeyValue',
      VITE_FIREBASE_AUTH_DOMAIN: 'janus-ai-9421d.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'janus-ai-9421d',
      VITE_FIREBASE_STORAGE_BUCKET: 'janus-ai-9421d.firebasestorage.app',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '1234567890',
      VITE_FIREBASE_APP_ID: '1:1234567890:web:abc123',
      VITE_FIREBASE_FIRESTORE_DATABASE_ID: '(default)',
      VITE_FIREBASE_APPCHECK_SITE_KEY: '6LeTestSiteKey',
      VITE_FIREBASE_APPCHECK_PROVIDER: 'recaptcha-enterprise',
      VITE_FIREBASE_APPCHECK_DEBUG: 'true',
      VITE_FIREBASE_AI_CLOUD_MODEL: 'gemini-3.8-flash',
    };

    const status = getFirebaseConfigStatus(env);
    const parsed = readFirebaseEnvConfig(env);

    expect(status.isConfigured).toBe(true);
    expect(status.isAppCheckConfigured).toBe(true);
    expect(status.missingRequiredKeys).toHaveLength(0);
    expect(status.projectId).toBe('janus-ai-9421d');
    expect(status.appCheckProvider).toBe('recaptcha-enterprise');
    expect(parsed.firestoreDatabaseId).toBe('(default)');
    expect(parsed.appCheckDebug).toBe(true);
    expect(parsed.cloudModel).toBe('gemini-3.8-flash');
  });
});

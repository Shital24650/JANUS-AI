import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Cpu,
  Download,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  XCircle,
} from 'lucide-react';
import { useJanus } from '../context/JanusContext';
import {
  RECOMMENDED_FIREBASE_ENV_KEYS,
  REQUIRED_FIREBASE_ENV_KEYS,
} from '../services/firebase/config';
import type { InferenceModeOption, InferenceRouteStatus } from '../types/janus';
import { InferenceStatusBadge } from './InferenceStatusBadge';

const CLOUD_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-2.5-pro',
];

function formatOnDeviceLabel(
  availability: string,
  progress: number | null
): 'Available' | 'Downloading' | 'Initializing' | 'Unavailable' {
  if (progress !== null && progress > 0 && progress < 100) return 'Downloading';
  if (availability === 'downloading') return 'Downloading';
  if (availability === 'available') return 'Available';
  if (availability === 'downloadable') return 'Initializing';
  return 'Unavailable';
}

function formatRouteLabel(status: InferenceRouteStatus | undefined): string {
  if (!status) return 'Awaiting Execution';
  if (status === 'on_device') return 'On-Device (Gemini Nano)';
  if (status === 'in_cloud') return 'Cloud (Firebase AI Logic)';
  if (status === 'unavailable') return 'Unavailable';
  return 'Failed';
}

export function SettingsView() {
  const {
    theme,
    setTheme,
    configStatus,
    firestoreConnectivity,
    user,
    userProfile,
    authError,
    signInWithGoogle,
    signOutUser,
    updateDisplayName,
    isSigningIn,
    capabilityReport,
    refreshCapabilities,
    inferenceMode,
    setInferenceMode,
    cloudModel,
    setCloudModel,
    lastInferenceResult,
    deviceDownloadProgress,
    deviceInitMessage,
    triggerDeviceModelInit,
  } = useJanus();

  const [displayNameDraft, setDisplayNameDraft] = useState('');
  const [nameSaved, setNameSaved] = useState(false);

  useEffect(() => {
    setDisplayNameDraft(
      userProfile?.displayName || user?.displayName || ''
    );
  }, [userProfile?.displayName, user?.displayName]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayNameDraft.trim()) return;
    await updateDisplayName(displayNameDraft);
    setNameSaved(true);
    setTimeout(() => setNameSaved(false), 2000);
  };

  const allEnvKeys = [
    ...REQUIRED_FIREBASE_ENV_KEYS.map((key) => ({
      key,
      required: true,
      configured: !configStatus.missingRequiredKeys.includes(key),
    })),
    ...RECOMMENDED_FIREBASE_ENV_KEYS.map((key) => ({
      key,
      required: false,
      configured: !configStatus.missingOptionalKeys.includes(key),
    })),
  ];

  const aiLogicStatus = !capabilityReport.browserOnline
    ? 'Offline'
    : configStatus.isConfigured
      ? 'Connected'
      : 'Unavailable';

  const appCheckStatus = !configStatus.isAppCheckConfigured
    ? 'Unavailable'
    : lastInferenceResult?.errorCategory === 'auth-or-appcheck'
      ? 'Failed (Origin Mismatch)'
      : 'Connected';

  const onDeviceLabel = formatOnDeviceLabel(
    capabilityReport.onDeviceAvailability,
    deviceDownloadProgress
  );

  const lastRequestStatus = !lastInferenceResult
    ? 'Initializing / Standby'
    : lastInferenceResult.routeStatus === 'on_device' ||
        lastInferenceResult.routeStatus === 'in_cloud'
      ? 'Connected / Succeeded'
      : lastInferenceResult.routeStatus === 'unavailable'
        ? 'Unavailable'
        : 'Failed';

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50 tracking-tight">
            Settings & Hybrid AI Transparency
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Inspect Firebase AI Logic routing, App Check attestation, model readiness, and workspace appearance.
          </p>
        </div>

        {/* Appearance Theme Switcher */}
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/80 dark:bg-[#0C1324] border border-slate-300 dark:border-slate-800 shrink-0 self-start">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              theme === 'light'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Sun className="w-3.5 h-3.5 text-amber-500" />
            <span>Light</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              theme === 'dark'
                ? 'bg-violet-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span>Dark</span>
          </button>
        </div>
      </div>

      {/* Section 1: Comprehensive Hybrid AI Transparency Dashboard */}
      <section className="bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Activity className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Hybrid AI Transparency Dashboard
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time telemetry from Firebase AI Logic, App Check, and browser Prompt API probes.
              </p>
            </div>
          </div>
          {lastInferenceResult ? (
            <InferenceStatusBadge
              compact
              status={lastInferenceResult.routeStatus}
              modelName={lastInferenceResult.modelName}
              latencyMs={lastInferenceResult.latencyMs}
            />
          ) : (
            <InferenceStatusBadge compact status="standby" />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800/80 rounded-lg space-y-1">
            <div className="text-slate-500 dark:text-slate-400">Firebase AI Logic</div>
            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
              {aiLogicStatus}
            </div>
            <div className="text-slate-500 truncate">Backend: GoogleAIBackend</div>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800/80 rounded-lg space-y-1">
            <div className="text-slate-500 dark:text-slate-400">App Check Status</div>
            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
              {appCheckStatus}
            </div>
            <div className="text-slate-500 truncate">
              Provider: {configStatus.appCheckProvider}
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800/80 rounded-lg space-y-1">
            <div className="text-slate-500 dark:text-slate-400">Auth Status</div>
            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
              {user ? 'Available (Signed In)' : 'Unavailable (Signed Out)'}
            </div>
            <div className="text-slate-500 truncate">
              {user ? user.email ?? user.uid : 'Sign in for Firestore sync'}
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800/80 rounded-lg space-y-1">
            <div className="text-slate-500 dark:text-slate-400">Cloud Model</div>
            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
              {capabilityReport.browserOnline && configStatus.isConfigured
                ? `Available (${cloudModel})`
                : 'Unavailable'}
            </div>
            <div className="text-slate-500">inCloudParams.model</div>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800/80 rounded-lg space-y-1">
            <div className="text-slate-500 dark:text-slate-400">On-Device Model</div>
            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
              {onDeviceLabel}
            </div>
            <div className="text-slate-500 truncate">
              SDK state: {capabilityReport.onDeviceAvailability}
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800/80 rounded-lg space-y-1">
            <div className="text-slate-500 dark:text-slate-400">Download Progress</div>
            <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {deviceDownloadProgress !== null
                ? `${deviceDownloadProgress}%`
                : capabilityReport.onDeviceAvailability === 'available'
                  ? '100% Ready'
                  : 'Idle'}
            </div>
            <div className="text-slate-500 truncate">
              {capabilityReport.onDeviceApiDetected ? 'Prompt API present' : 'No Prompt API'}
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800/80 rounded-lg space-y-1">
            <div className="text-slate-500 dark:text-slate-400">Last Actual Source</div>
            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
              {formatRouteLabel(lastInferenceResult?.routeStatus)}
            </div>
            <div className="text-slate-500 tabular-nums">
              {lastInferenceResult?.latencyMs
                ? `Latency: ${lastInferenceResult.latencyMs} ms`
                : 'No inference run yet'}
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800/80 rounded-lg space-y-1">
            <div className="text-slate-500 dark:text-slate-400">Last Request Status</div>
            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
              {lastRequestStatus}
            </div>
            <div className="text-slate-500 truncate">
              Policy: {inferenceMode}
            </div>
          </div>
        </div>

        {/* Last Error & Recovery Guidance */}
        {lastInferenceResult?.errorMessage && (
          <div className="p-4 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs space-y-1">
            <div className="font-semibold text-amber-900 dark:text-amber-200">
              Last Error ({lastInferenceResult.errorCategory ?? 'diagnostic'}):{' '}
              {lastInferenceResult.errorMessage}
            </div>
            {lastInferenceResult.recoveryHint && (
              <div className="text-amber-800 dark:text-amber-300">
                Recovery Hint: {lastInferenceResult.recoveryHint}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Section 2: Hybrid Inference Policy Controls */}
      <section className="bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Inference Routing Policy & Model Selection
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Controls how `getGenerativeModel` routes prompts between Chrome on-device Gemini Nano and Firebase cloud models.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="space-y-1.5">
            <label
              htmlFor="settings-inference-mode"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Default InferenceMode
            </label>
            <select
              id="settings-inference-mode"
              value={inferenceMode}
              onChange={(e) =>
                void setInferenceMode(e.target.value as InferenceModeOption)
              }
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 focus:border-violet-500 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
            >
              <option value="prefer_on_device">
                PREFER_ON_DEVICE — Local first, cloud fallback
              </option>
              <option value="prefer_in_cloud">
                PREFER_IN_CLOUD — Cloud first, local offline fallback
              </option>
              <option value="only_on_device">
                ONLY_ON_DEVICE — Strict local execution only
              </option>
              <option value="only_in_cloud">
                ONLY_IN_CLOUD — Strict Firebase cloud execution
              </option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-cloud-model"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Cloud Model (`inCloudParams.model`)
            </label>
            <select
              id="settings-cloud-model"
              value={cloudModel}
              onChange={(e) => void setCloudModel(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 focus:border-violet-500 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
            >
              {CLOUD_MODELS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Section 3: On-Device Capability Probe & Compatibility */}
      <section className="bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              On-Device Model Diagnostics & Browser Compatibility
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshCapabilities()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#070B16] hover:bg-slate-200 dark:hover:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Re-check Capability</span>
            </button>

            <button
              type="button"
              onClick={() => void triggerDeviceModelInit()}
              disabled={!configStatus.isConfigured || !capabilityReport.onDeviceApiDetected}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Initialize Device Model</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800/80 rounded-lg space-y-1">
            <div className="text-slate-500 dark:text-slate-400">Detected Platform</div>
            <div className="font-mono font-medium text-slate-900 dark:text-slate-100">
              {capabilityReport.platformCategory}
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800/80 rounded-lg space-y-1">
            <div className="text-slate-500 dark:text-slate-400">Browser LanguageModel API</div>
            <div className="font-mono font-medium text-slate-900 dark:text-slate-100">
              {capabilityReport.onDeviceApiDetected ? 'Detected' : 'Not Detected'}
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800/80 rounded-lg space-y-1">
            <div className="text-slate-500 dark:text-slate-400">Network State</div>
            <div className="font-mono font-medium text-slate-900 dark:text-slate-100">
              {capabilityReport.browserOnline ? 'Online' : 'Offline'}
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          {capabilityReport.diagnosticNote}
        </p>

        <div className="p-3.5 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800/70 rounded-lg text-xs text-slate-600 dark:text-slate-400 leading-relaxed space-y-1">
          <div className="font-medium text-slate-800 dark:text-slate-200">
            Web vs. Android Native Hybrid Compatibility
          </div>
          <p>
            The Firebase AI Logic Web SDK executes on-device inference only in Chrome on Desktop (v139+) via the browser Prompt API (`window.LanguageModel`). Android Chrome does not support web on-device inference and routes via Cloud Inference (or reports Model Unavailable in `ONLY_ON_DEVICE` mode). Native Android on-device inference requires the native Android Firebase AI Logic SDK with Google Play Services AICore.
          </p>
        </div>

        {deviceDownloadProgress !== null && (
          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
              <span>Device model download</span>
              <span>{deviceDownloadProgress}%</span>
            </div>
            <div className="w-full h-2 bg-slate-200 dark:bg-slate-900 rounded-full overflow-hidden">
              <div
                className="h-full bg-violet-500 transition-all duration-200"
                style={{ width: `${deviceDownloadProgress}%` }}
              />
            </div>
          </div>
        )}

        {deviceInitMessage && (
          <p className="text-xs text-slate-700 dark:text-slate-300">{deviceInitMessage}</p>
        )}
      </section>

      {/* Section 4: Firebase Security, Auth & Environment Status */}
      <section className="bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Firebase Security & Environment Status
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800/80 rounded-lg space-y-1.5">
            <div className="text-slate-500 dark:text-slate-400">Firebase Project</div>
            <div className="font-mono text-slate-900 dark:text-slate-100 truncate">
              {configStatus.projectId ?? 'Not Configured'}
            </div>
            <div className="text-slate-500">
              {configStatus.isConfigured
                ? 'Core client config loaded from env'
                : 'Supply VITE_FIREBASE_* env vars'}
            </div>
          </div>

          <div className="p-4 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800/80 rounded-lg space-y-1.5">
            <div className="text-slate-500 dark:text-slate-400">Cloud Firestore Probe</div>
            <div className="font-mono text-slate-900 dark:text-slate-100">
              {firestoreConnectivity?.connected ? 'Reachable' : 'Disconnected'}
            </div>
            <div className="text-slate-500 truncate">
              {firestoreConnectivity?.errorMessage ?? 'getDocFromServer verified'}
            </div>
          </div>

          <div className="p-4 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800/80 rounded-lg space-y-1.5">
            <div className="text-slate-500 dark:text-slate-400">Firebase App Check</div>
            <div className="font-mono text-slate-900 dark:text-slate-100">
              {configStatus.isAppCheckConfigured
                ? `Active (${configStatus.appCheckProvider})`
                : 'Site Key Missing'}
            </div>
            <div className="text-slate-500">
              Production domain: janus-ai-9421d.firebaseapp.com
            </div>
          </div>
        </div>

        {/* Env Keys Table (Names & presence only — never exposes values) */}
        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800/80 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#070B16] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800/80">
              <tr>
                <th className="px-4 py-2.5 font-medium">Environment Variable</th>
                <th className="px-4 py-2.5 font-medium">Requirement</th>
                <th className="px-4 py-2.5 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/60">
              {allEnvKeys.map((row) => (
                <tr key={row.key}>
                  <td className="px-4 py-2.5 font-mono text-slate-800 dark:text-slate-200">
                    {row.key}
                  </td>
                  <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400">
                    {row.required ? 'Required' : 'Recommended'}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <span
                      className={`inline-flex items-center gap-1.5 font-medium ${
                        row.configured
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {row.configured ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Configured</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Missing</span>
                        </>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Auth Session & Display Name Profile Row */}
        <div className="pt-4 space-y-4 border-t border-slate-200 dark:border-slate-800/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5 text-xs">
              <div className="font-medium text-slate-800 dark:text-slate-200">
                {user
                  ? `Authenticated as ${userProfile?.displayName ?? user.displayName ?? user.email ?? user.uid}`
                  : 'Not signed in'}
              </div>
              <div className="text-slate-500 dark:text-slate-400">
                Firestore security rules isolate every document strictly to `/users/{'{uid}'}` with `email_verified == true`.
              </div>
              {authError && (
                <div className="text-rose-600 dark:text-rose-400 pt-1">{authError}</div>
              )}
            </div>

            {configStatus.isConfigured && (
              <div>
                {user ? (
                  <button
                    type="button"
                    onClick={() => void signOutUser()}
                    className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 rounded-lg whitespace-nowrap shrink-0"
                  >
                    Sign Out
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    disabled={isSigningIn}
                    className="px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    {isSigningIn ? 'Signing In...' : 'Sign In with Google'}
                  </button>
                )}
              </div>
            )}
          </div>

          {user && (
            <form
              onSubmit={handleSaveName}
              className="flex flex-col sm:flex-row sm:items-end gap-3 p-3.5 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800/80 rounded-lg"
            >
              <div className="flex-1 space-y-1">
                <label
                  htmlFor="profile-display-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Workspace Display Name
                </label>
                <input
                  id="profile-display-name"
                  type="text"
                  maxLength={120}
                  value={displayNameDraft}
                  onChange={(e) => setDisplayNameDraft(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white dark:bg-[#0C1324] border border-slate-300 dark:border-slate-800 focus:border-violet-500 rounded-md text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {nameSaved ? 'Saved' : 'Update Name'}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}

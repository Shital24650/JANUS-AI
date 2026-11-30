import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  GraduationCap,
  MessageSquareCode,
  Plus,
  Settings,
} from 'lucide-react';
import { useState } from 'react';
import { useJanus } from '../context/JanusContext';
import { InferenceStatusBadge } from './InferenceStatusBadge';

const HERO_BANNER_SRC = '/src/assets/images/janus_prism_banner_1796021987405.jpg';

export function DashboardView() {
  const {
    materials,
    conversations,
    studySets,
    capabilityReport,
    configStatus,
    firestoreConnectivity,
    lastInferenceResult,
    inferenceMode,
    setActiveView,
    setActiveConversationId,
    setIsCreateMaterialOpen,
    user,
    isCloudSynced,
  } = useJanus();

  const [bannerError, setBannerError] = useState(false);

  const masteredCount = materials.filter((m) => m.masteryStatus === 'mastered').length;
  const reviewedCount = materials.filter((m) => m.masteryStatus === 'reviewed').length;
  const capturedCount = materials.filter((m) => m.masteryStatus === 'captured').length;
  const pinnedCount = materials.filter((m) => m.pinned).length;

  const totalMaterials = materials.length;
  const masteryPercent =
    totalMaterials > 0
      ? Math.round(((masteredCount + reviewedCount * 0.5) / totalMaterials) * 100)
      : 0;

  const recentMaterials = [...materials]
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.updatedAtMs - a.updatedAtMs)
    .slice(0, 4);

  const recentConversations = conversations.slice(0, 3);

  const modeLabels: Record<typeof inferenceMode, string> = {
    prefer_on_device: 'Prefer On-Device',
    prefer_in_cloud: 'Prefer Cloud',
    only_on_device: 'Only On-Device',
    only_in_cloud: 'Only Cloud',
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Honest Firebase / Configuration Banner */}
      {(!configStatus.isConfigured || !isCloudSynced) && (
        <div className="bg-white dark:bg-[#0C1324] border border-amber-500/40 dark:border-amber-500/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {!configStatus.isConfigured
                  ? 'Firebase Configuration Required for Live Inference & Cloud Sync'
                  : 'Sign In to Sync Your Knowledge Vault to Cloud Firestore'}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {!configStatus.isConfigured
                  ? `Missing environment variables: ${configStatus.missingRequiredKeys.join(', ')}. Firebase AI Logic and Cloud Firestore remain disconnected until configured.`
                  : firestoreConnectivity && !firestoreConnectivity.connected
                    ? `Firestore probe reported: ${firestoreConnectivity.errorMessage ?? 'disconnected'}`
                    : 'Your Firebase project is configured. Sign in with Google in the header to unlock user-isolated Firestore persistence.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveView('settings')}
            className="px-3.5 py-2 text-xs font-medium text-amber-800 dark:text-amber-200 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            Inspect Setup
          </button>
        </div>
      )}

      {/* Welcome Hero */}
      <section className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1120]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="text-xs font-medium text-violet-600 dark:text-violet-400 tracking-wide">
                JANUS AI · Hybrid Intelligence Companion
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-50 tracking-tight leading-tight text-balance">
                Your knowledge. Your intelligence. Always within reach.
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                Capture structured notes, query your Knowledge Vault through Firebase AI Logic
                hybrid inference, and transform saved material into active study sessions.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveView('assistant')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <span>Open AI Assistant</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsCreateMaterialOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/70 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700/70 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Capture Material</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[200px] lg:min-h-full bg-slate-950 dark:bg-[#070B16] border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800/70">
            {!bannerError ? (
              <>
                <img
                  src={HERO_BANNER_SRC}
                  alt="JANUS AI architectural dark glass prism refracting indigo and electric blue light"
                  referrerPolicy="no-referrer"
                  onError={() => setBannerError(true)}
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-r from-[#0B1120]/70 via-transparent to-transparent lg:block hidden"
                  aria-hidden="true"
                />
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center p-6 bg-gradient-to-br from-[#0B1120] via-[#101935] to-[#080D1A]">
                <div className="text-center space-y-1">
                  <div className="font-display text-sm font-semibold text-slate-200">
                    Dual-Path Hybrid Engine
                  </div>
                  <div className="text-xs text-slate-400">
                    On-Device Gemini Nano + Cloud Gemini Fallback
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section
        aria-label="Workspace overview metrics"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Saved Materials</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {totalMaterials}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {pinnedCount} pinned · {isCloudSynced ? 'Firestore synced' : 'Local session'}
          </div>
        </div>

        <div className="bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Mastery Progress</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {masteryPercent}%
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {masteredCount} mastered · {reviewedCount} reviewed
          </div>
        </div>

        <div className="bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Study Artifacts</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {studySets.length}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {conversations.length} assistant threads
          </div>
        </div>

        <div className="bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-5 space-y-1.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Inference Policy</div>
          <div className="text-base font-semibold text-slate-900 dark:text-slate-50 pt-1 truncate">
            {modeLabels[inferenceMode]}
          </div>
          <div className="text-xs text-slate-500">
            On-device: {capabilityReport.onDeviceAvailability}
          </div>
        </div>
      </section>

      {/* Main Content Split: Recent Activity + AI Inference Status & Learning Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Knowledge Activity */}
        <section className="lg:col-span-7 bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Recent Knowledge Activity
            </h2>
            <button
              type="button"
              onClick={() => setActiveView('vault')}
              className="text-xs font-medium text-violet-600 hover:text-violet-500 dark:text-violet-400 dark:hover:text-violet-300 whitespace-nowrap shrink-0"
            >
              View Vault
            </button>
          </div>

          {recentMaterials.length === 0 ? (
            <div className="py-8 text-center space-y-3 border-t border-slate-200 dark:border-slate-800/60">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Your Knowledge Vault is empty. Capture notes, architecture specs, or reading
                excerpts to ground AI Assistant queries and generate study sets.
              </p>
              <button
                type="button"
                onClick={() => setIsCreateMaterialOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add First Material</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800/60 border-t border-slate-200 dark:border-slate-800/60">
              {recentMaterials.map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.pinned ? 'Pinned · ' : ''}
                      {item.title}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{item.wordCount} words</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{item.masteryStatus}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveView('studio')}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-slate-100 border border-slate-300 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    Study
                  </button>
                </div>
              ))}
            </div>
          )}

          {recentConversations.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800/60 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Recent Assistant Sessions
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveView('assistant')}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Open Assistant
                </button>
              </div>
              <div className="space-y-1.5">
                {recentConversations.map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setActiveConversationId(conv.id);
                      setActiveView('assistant');
                    }}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-[#070B16] dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-800/70 text-left text-xs transition-colors"
                  >
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {conv.title}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 shrink-0">
                      {conv.messageCount} msgs
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* AI Inference Status + Learning Progress */}
        <section className="lg:col-span-5 bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-6 space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Hybrid AI Inference Status
              </h2>
              <button
                type="button"
                onClick={() => setActiveView('settings')}
                className="text-xs font-medium text-blue-600 hover:text-blue-500 dark:text-blue-400 dark:hover:text-blue-300 whitespace-nowrap shrink-0"
              >
                Diagnostics
              </button>
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800/60">
              {lastInferenceResult ? (
                <InferenceStatusBadge
                  status={lastInferenceResult.routeStatus}
                  modelName={lastInferenceResult.modelName}
                  latencyMs={lastInferenceResult.latencyMs}
                />
              ) : (
                <InferenceStatusBadge status="standby" />
              )}
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-1">
              {capabilityReport.diagnosticNote}
            </div>
          </div>

          <div className="pt-5 border-t border-slate-200 dark:border-slate-800/60 space-y-3">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Learning Progress Breakdown
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                <span>Captured</span>
                <span className="font-mono tabular-nums">{capturedCount}</span>
              </div>
              <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                <span>Reviewed</span>
                <span className="font-mono tabular-nums">{reviewedCount}</span>
              </div>
              <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                <span>Mastered</span>
                <span className="font-mono tabular-nums">{masteredCount}</span>
              </div>
              <div className="w-full h-2 bg-slate-200 dark:bg-slate-900 rounded-full overflow-hidden mt-2">
                <div
                  className="h-full bg-gradient-to-r from-violet-500 to-blue-500 transition-all duration-300"
                  style={{ width: `${masteryPercent}%` }}
                />
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Quick Actions */}
      <section className="space-y-3">
        <h2 className="font-display text-sm font-semibold text-slate-700 dark:text-slate-300">
          Quick Actions
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => setIsCreateMaterialOpen(true)}
            className="flex items-center gap-3 p-4 bg-white hover:bg-slate-50 dark:bg-[#0C1324] dark:hover:bg-[#111A30] border border-slate-200 dark:border-slate-800/80 rounded-xl text-left transition-colors"
          >
            <BookOpen className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Add Knowledge
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Save notes or articles
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('assistant')}
            className="flex items-center gap-3 p-4 bg-white hover:bg-slate-50 dark:bg-[#0C1324] dark:hover:bg-[#111A30] border border-slate-200 dark:border-slate-800/80 rounded-xl text-left transition-colors"
          >
            <MessageSquareCode className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Query Assistant
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Source-grounded hybrid Q&A
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('studio')}
            className="flex items-center gap-3 p-4 bg-white hover:bg-slate-50 dark:bg-[#0C1324] dark:hover:bg-[#111A30] border border-slate-200 dark:border-slate-800/80 rounded-xl text-left transition-colors"
          >
            <GraduationCap className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Learning Studio
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Summaries, plans, flashcards, quizzes
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('settings')}
            className="flex items-center gap-3 p-4 bg-white hover:bg-slate-50 dark:bg-[#0C1324] dark:hover:bg-[#111A30] border border-slate-200 dark:border-slate-800/80 rounded-xl text-left transition-colors"
          >
            <Settings className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                System Diagnostics
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {user ? 'Signed in · Transparency view' : 'Firebase & device setup'}
              </div>
            </div>
          </button>
        </div>
      </section>
    </div>
  );
}

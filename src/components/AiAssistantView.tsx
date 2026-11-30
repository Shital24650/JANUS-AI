import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  BookOpen,
  Check,
  Copy,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  Send,
  Square,
  Trash2,
} from 'lucide-react';
import { useJanus } from '../context/JanusContext';
import type { InferenceModeOption } from '../types/janus';
import { InferenceStatusBadge } from './InferenceStatusBadge';

const MODE_OPTIONS: Array<{
  value: InferenceModeOption;
  label: string;
  description: string;
}> = [
  {
    value: 'prefer_on_device',
    label: 'Prefer On-Device',
    description: 'Try local Gemini Nano first; fall back to cloud Gemini if unavailable.',
  },
  {
    value: 'prefer_in_cloud',
    label: 'Prefer Cloud',
    description: 'Use cloud Gemini when online; fall back on-device if offline.',
  },
  {
    value: 'only_on_device',
    label: 'Only On-Device',
    description: 'Strict local execution; fails as unavailable if local model is absent.',
  },
  {
    value: 'only_in_cloud',
    label: 'Only Cloud',
    description: 'Route strictly to Firebase AI Logic cloud backend.',
  },
];

export function AiAssistantView() {
  const {
    materials,
    conversations,
    activeConversationId,
    setActiveConversationId,
    messages,
    selectedSourceIds,
    setSelectedSourceIds,
    inferenceMode,
    setInferenceMode,
    isInferring,
    sendAssistantPrompt,
    regenerateLastResponse,
    cancelActiveInference,
    startNewConversation,
    clearConversation,
    saveAssistantReplyToVault,
    lastInferenceResult,
    setIsCreateMaterialOpen,
  } = useJanus();

  const [promptInput, setPromptInput] = useState('');
  const [composerError, setComposerError] = useState<string | null>(null);
  const [composerHint, setComposerHint] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [savedMsgId, setSavedMsgId] = useState<string | null>(null);
  const [confirmClearId, setConfirmClearId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isInferring]);

  const toggleSource = (id: string) => {
    if (selectedSourceIds.includes(id)) {
      setSelectedSourceIds(selectedSourceIds.filter((item) => item !== id));
    } else if (selectedSourceIds.length < 10) {
      setSelectedSourceIds([...selectedSourceIds, id]);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setComposerError(null);
    setComposerHint(null);

    if (!promptInput.trim() || isInferring) {
      return;
    }

    const promptText = promptInput;
    setPromptInput('');
    const result = await sendAssistantPrompt(promptText);
    if (result.routeStatus === 'unavailable' || result.routeStatus === 'failed') {
      setComposerError(
        result.errorMessage ?? 'Firebase AI Logic request did not complete.'
      );
      setComposerHint(result.recoveryHint ?? null);
    }
  };

  const handleRegenerate = async () => {
    if (isInferring) return;
    setComposerError(null);
    setComposerHint(null);
    const result = await regenerateLastResponse();
    if (result && (result.routeStatus === 'unavailable' || result.routeStatus === 'failed')) {
      setComposerError(
        result.errorMessage ?? 'Firebase AI Logic request did not complete.'
      );
      setComposerHint(result.recoveryHint ?? null);
    }
  };

  const handleCopy = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(msgId);
      setTimeout(() => setCopiedMsgId((curr) => (curr === msgId ? null : curr)), 1800);
    } catch {
      // Clipboard unavailable in some restricted contexts
    }
  };

  const handleSaveToVault = async (msgId: string, text: string) => {
    const firstLine = text.split('\n')[0]?.replace(/[#*`]/g, '').trim() || '';
    const title = firstLine.slice(0, 64) || 'AI Assistant Synthesis';
    await saveAssistantReplyToVault(title, text);
    setSavedMsgId(msgId);
    setTimeout(() => setSavedMsgId((curr) => (curr === msgId ? null : curr)), 2500);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const getSourceTitles = (ids: string[]) => {
    const map = new Map(materials.map((m) => [m.id, m.title]));
    return ids.map((id) => map.get(id)).filter((t): t is string => Boolean(t));
  };

  const hasUserPromptToRegenerate = messages.some((m) => m.role === 'user');

  return (
    <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Conversations & Knowledge Source Selection */}
      <aside className="lg:col-span-4 space-y-5">
        {/* Threads */}
        <div className="bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Conversations
            </h2>
            <button
              type="button"
              onClick={() => void startNewConversation()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-violet-700 dark:text-violet-300 bg-violet-500/12 hover:bg-violet-500/20 border border-violet-500/30 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>New Thread</span>
            </button>
          </div>

          {conversations.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              No saved threads yet. Ask a question to begin a new session.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {conversations.map((thread) => {
                const active = thread.id === activeConversationId;
                const confirming = confirmClearId === thread.id;
                return (
                  <div
                    key={thread.id}
                    className={`rounded-lg border transition-colors ${
                      active
                        ? 'bg-violet-600/12 dark:bg-violet-600/20 border-violet-500/35 dark:border-violet-500/30'
                        : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 px-3 py-2">
                      <button
                        type="button"
                        onClick={() => setActiveConversationId(thread.id)}
                        className="flex-1 min-w-0 text-left"
                      >
                        <div
                          className={`text-xs font-medium truncate ${
                            active
                              ? 'text-slate-950 dark:text-slate-100'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {thread.title}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {thread.messageCount} messages
                        </div>
                      </button>

                      {!confirming ? (
                        <button
                          type="button"
                          onClick={() => setConfirmClearId(thread.id)}
                          aria-label={`Delete thread ${thread.title}`}
                          title="Delete thread"
                          className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              void clearConversation(thread.id);
                              setConfirmClearId(null);
                            }}
                            className="px-2 py-0.5 text-[11px] font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmClearId(null)}
                            className="px-1.5 py-0.5 text-[11px] text-slate-500 hover:underline"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Knowledge Vault Source Selection */}
        <div className="bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Knowledge Sources
            </h2>
            <div className="flex items-center gap-2">
              {selectedSourceIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedSourceIds([])}
                  className="text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  Clear
                </button>
              )}
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {selectedSourceIds.length}/10 selected
              </span>
            </div>
          </div>

          {materials.length === 0 ? (
            <div className="py-3 space-y-2.5">
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Save materials in your Knowledge Vault to ground AI Assistant responses in
                your own notes.
              </p>
              <button
                type="button"
                onClick={() => setIsCreateMaterialOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-600 hover:text-violet-500 dark:text-violet-400 dark:hover:text-violet-300"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Capture a material</span>
              </button>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {materials.map((mat) => {
                const checked = selectedSourceIds.includes(mat.id);
                return (
                  <label
                    key={mat.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-blue-500/10 border-blue-500/35 dark:border-blue-500/30'
                        : 'bg-slate-50 dark:bg-[#070B16] border-slate-200 dark:border-slate-800/70 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSource(mat.id)}
                      className="mt-0.5 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-violet-600 focus:ring-violet-500"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                        {mat.title}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {mat.category} · <span className="font-mono tabular-nums">{mat.wordCount}w</span>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* Main Conversational Workspace */}
      <section className="lg:col-span-8 bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl flex flex-col min-h-[620px] overflow-hidden">
        {/* Top Mode & Route Bar */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 dark:bg-[#090F1E]">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Hybrid AI Workspace
            </div>
            <div>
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
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {hasUserPromptToRegenerate && !isInferring && (
              <button
                type="button"
                onClick={() => void handleRegenerate()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 hover:border-violet-500/50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Regenerate</span>
              </button>
            )}

            <label
              htmlFor="assistant-mode-select"
              className="text-xs text-slate-600 dark:text-slate-400"
            >
              Route Policy
            </label>
            <select
              id="assistant-mode-select"
              value={inferenceMode}
              onChange={(e) =>
                void setInferenceMode(e.target.value as InferenceModeOption)
              }
              className="px-3 py-1.5 bg-white dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 focus:border-violet-500 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none"
            >
              {MODE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Message History */}
        <div className="flex-1 p-5 space-y-5 overflow-y-auto max-h-[460px]">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Ask across your Knowledge Vault
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md leading-relaxed">
                Select one or more Knowledge Vault materials on the left and enter a question
                below. JANUS AI executes through Firebase AI Logic and verifies whether the
                answer ran on-device or in the cloud.
              </p>
              <div className="text-xs text-slate-500 max-w-md">
                {MODE_OPTIONS.find((m) => m.value === inferenceMode)?.description}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const sourceTitles = getSourceTitles(msg.sourceMaterialIds);
              const isSuccessReply =
                msg.role === 'assistant' &&
                (msg.routeStatus === 'on_device' || msg.routeStatus === 'in_cloud');
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col space-y-2 ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-violet-600/12 dark:bg-violet-600/20 border border-violet-500/30 text-slate-900 dark:text-slate-100'
                        : 'bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800/90 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                  </div>

                  {msg.role === 'assistant' && msg.routeStatus !== 'user_input' && (
                    <div className="pl-1 flex flex-col gap-1.5 max-w-[88%]">
                      <div className="flex flex-wrap items-center gap-3">
                        <InferenceStatusBadge
                          compact
                          status={msg.routeStatus}
                          modelName={msg.modelName}
                          latencyMs={msg.latencyMs}
                        />

                        {isSuccessReply && (
                          <div className="inline-flex items-center gap-2 text-[11px]">
                            <button
                              type="button"
                              onClick={() => void handleCopy(msg.id, msg.content)}
                              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
                            >
                              {copiedMsgId === msg.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-500" />
                                  <span className="text-emerald-600 dark:text-emerald-400">
                                    Copied
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleSaveToVault(msg.id, msg.content)}
                              className="inline-flex items-center gap-1 text-slate-500 hover:text-violet-600 dark:hover:text-violet-300 transition-colors"
                            >
                              {savedMsgId === msg.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-500" />
                                  <span className="text-emerald-600 dark:text-emerald-400">
                                    Saved to Vault
                                  </span>
                                </>
                              ) : (
                                <>
                                  <BookmarkPlus className="w-3 h-3" />
                                  <span>Save to Vault</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {sourceTitles.length > 0
                          ? `Grounded in ${sourceTitles.length} Vault source(s): ${sourceTitles.join(', ')}`
                          : 'General model knowledge · No Vault sources attached'}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}

          {isInferring && (
            <div className="flex items-center justify-between gap-3 text-xs text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-3 w-fit">
              <div className="flex items-center gap-2.5">
                <Loader2 className="w-4 h-4 text-violet-600 dark:text-violet-400 animate-spin" />
                <span>Running Firebase AI Logic hybrid inference...</span>
              </div>
              <button
                type="button"
                onClick={cancelActiveInference}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-rose-700 dark:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 rounded"
              >
                <Square className="w-3 h-3" />
                <span>Cancel</span>
              </button>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Error Alert */}
        {composerError && (
          <div className="mx-5 mb-3 p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div>{composerError}</div>
              {composerHint && (
                <div className="text-amber-700 dark:text-amber-300/90">
                  Recovery: {composerHint}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Prompt Input */}
        <form
          onSubmit={handleSend}
          className="p-4 border-t border-slate-200 dark:border-slate-800/70 bg-slate-50 dark:bg-[#090F1E] flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
        >
          <textarea
            rows={2}
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              selectedSourceIds.length > 0
                ? `Ask a question grounded in ${selectedSourceIds.length} selected source(s)...`
                : 'Ask a question or synthesize concepts...'
            }
            aria-label="Prompt input"
            className="flex-1 px-3.5 py-2.5 bg-white dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 focus:border-violet-500 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none resize-none"
          />
          {isInferring ? (
            <button
              type="button"
              onClick={cancelActiveInference}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Square className="w-4 h-4" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!promptInput.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>Send</span>
            </button>
          )}
        </form>
      </section>
    </div>
  );
}

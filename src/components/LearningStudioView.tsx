import {
  AlertCircle,
  BookmarkCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Plus,
  RotateCcw,
  RotateCw,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useJanus } from '../context/JanusContext';
import type {
  ExplanationDepth,
  LearningPlanSession,
  StudioMode,
  StudySet,
  SummaryDepth,
} from '../types/janus';
import { InferenceStatusBadge } from './InferenceStatusBadge';

const STUDIO_MODES: Array<{ id: StudioMode; label: string }> = [
  { id: 'summary', label: 'AI Summary' },
  { id: 'explanation', label: 'Explanation' },
  { id: 'flashcards', label: 'Flashcards' },
  { id: 'quiz', label: 'Quiz' },
  { id: 'learning_plan', label: 'Learning Plan' },
];

export function LearningStudioView() {
  const {
    materials,
    studySets,
    isGeneratingStudy,
    lastStudyOutcome,
    createStudioArtifact,
    updateStudySetProgress,
    saveSummaryToMaterial,
    setIsCreateMaterialOpen,
  } = useJanus();

  const [selectedMaterialId, setSelectedMaterialId] = useState<string>('');
  const [studioMode, setStudioMode] = useState<StudioMode>('summary');
  const [summaryDepth, setSummaryDepth] = useState<SummaryDepth>('concise');
  const [explanationDepth, setExplanationDepth] = useState<ExplanationDepth>('beginner');
  const [activeSet, setActiveSet] = useState<StudySet | null>(null);
  const [summarySavedToast, setSummarySavedToast] = useState(false);

  // Flashcard state
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);

  // Quiz state
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  useEffect(() => {
    if (!selectedMaterialId && materials.length > 0) {
      setSelectedMaterialId(materials[0].id);
    }
  }, [materials, selectedMaterialId]);

  useEffect(() => {
    if (!activeSet && studySets.length > 0) {
      setActiveSet(studySets[0]);
    } else if (activeSet && activeSet.id !== 'latest_preview') {
      const updated = studySets.find((s) => s.id === activeSet.id);
      if (updated && updated.updatedAtMs !== activeSet.updatedAtMs) {
        setActiveSet(updated);
      }
    }
  }, [studySets, activeSet]);

  const handleGenerate = async () => {
    if (!selectedMaterialId || isGeneratingStudy) return;
    setCardIndex(0);
    setCardFlipped(false);
    setQuizAnswers({});
    setQuizSubmitted(false);
    setSummarySavedToast(false);

    const outcome = await createStudioArtifact(selectedMaterialId, studioMode, {
      summaryDepth,
      explanationDepth,
    });
    if (
      (outcome.inference.routeStatus === 'on_device' ||
        outcome.inference.routeStatus === 'in_cloud') &&
      !outcome.parseError
    ) {
      const mat = materials.find((m) => m.id === selectedMaterialId);
      setActiveSet({
        id: 'latest_preview',
        ownerId: 'active',
        materialId: selectedMaterialId,
        materialTitle: mat?.title ?? 'Material',
        mode: studioMode,
        routeStatus: outcome.inference.routeStatus,
        summaryText: outcome.summaryText,
        explanationText: outcome.explanationText,
        flashcards: outcome.flashcards,
        quizQuestions: outcome.quizQuestions,
        learningPlan: outcome.learningPlan,
        completedCount: 0,
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      });
    }
  };

  const handleSelectSavedSet = (set: StudySet) => {
    setActiveSet(set);
    setStudioMode(set.mode);
    setCardIndex(0);
    setCardFlipped(false);
    setQuizAnswers({});
    setQuizSubmitted(false);
    setSummarySavedToast(false);
  };

  const handleSubmitQuiz = async () => {
    if (!activeSet?.quizQuestions || activeSet.quizQuestions.length === 0) return;
    const total = activeSet.quizQuestions.length;
    let correct = 0;
    activeSet.quizQuestions.forEach((q, idx) => {
      if (quizAnswers[idx] === q.correctIndex) {
        correct += 1;
      }
    });
    const score = Math.round((correct / total) * 100);
    setQuizSubmitted(true);

    if (activeSet.id !== 'latest_preview') {
      await updateStudySetProgress(
        activeSet.id,
        activeSet.completedCount + 1,
        score
      );
    } else {
      setActiveSet((prev) =>
        prev
          ? { ...prev, completedCount: prev.completedCount + 1, lastScorePercent: score }
          : prev
      );
    }
  };

  const handleRetakeQuiz = () => {
    setQuizAnswers({});
    setQuizSubmitted(false);
  };

  const handleCompleteFlashcards = async () => {
    if (!activeSet) return;
    if (activeSet.id !== 'latest_preview') {
      await updateStudySetProgress(activeSet.id, activeSet.completedCount + 1);
    } else {
      setActiveSet((prev) =>
        prev ? { ...prev, completedCount: prev.completedCount + 1 } : prev
      );
    }
  };

  const handleTogglePlanSession = async (sessionIdx: number) => {
    if (!activeSet?.learningPlan) return;
    const updatedPlan: LearningPlanSession[] = activeSet.learningPlan.map((sess, idx) =>
      idx === sessionIdx ? { ...sess, completed: !sess.completed } : sess
    );
    const completedSessions = updatedPlan.filter((s) => s.completed).length;
    const percent = Math.round((completedSessions / updatedPlan.length) * 100);

    setActiveSet((prev) =>
      prev
        ? {
            ...prev,
            learningPlan: updatedPlan,
            completedCount: completedSessions,
            lastScorePercent: percent,
          }
        : prev
    );

    if (activeSet.id !== 'latest_preview') {
      await updateStudySetProgress(activeSet.id, completedSessions, percent, updatedPlan);
    }
  };

  const handleSaveSummaryToMaterial = async () => {
    if (!activeSet?.summaryText || !activeSet.materialId) return;
    await saveSummaryToMaterial(activeSet.materialId, activeSet.summaryText);
    setSummarySavedToast(true);
    setTimeout(() => setSummarySavedToast(false), 2500);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-50 tracking-tight">
            Learning Studio
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Transform saved knowledge into summaries, tailored explanations, flashcards, quizzes, and learning plans.
          </p>
        </div>
      </div>

      {/* Studio Generator Controls */}
      {materials.length === 0 ? (
        <div className="bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-8 text-center space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Capture Knowledge First
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
            Add at least one material to your Knowledge Vault to generate AI summaries,
            flashcards, quizzes, and structured learning plans in Learning Studio.
          </p>
          <button
            type="button"
            onClick={() => setIsCreateMaterialOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Material</span>
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-5 space-y-4">
          <div className="flex flex-col lg:flex-row gap-4 lg:items-end justify-between">
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="studio-material-select"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Source Material
              </label>
              <select
                id="studio-material-select"
                value={selectedMaterialId}
                onChange={(e) => setSelectedMaterialId(e.target.value)}
                className="w-full px-3.5 py-2 bg-slate-50 dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 focus:border-violet-500 rounded-lg text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
              >
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title} ({m.category})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Study Format
              </div>
              <div className="flex flex-wrap items-center gap-1.5" role="tablist">
                {STUDIO_MODES.map((m) => {
                  const active = studioMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setStudioMode(m.id)}
                      className={`px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-violet-600 text-white'
                          : 'bg-slate-100 dark:bg-[#070B16] text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-100 border border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => void handleGenerate()}
                disabled={isGeneratingStudy || !selectedMaterialId}
                className="w-full lg:w-auto inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {isGeneratingStudy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Generating...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Generate Study Set</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Depth Selectors for Summary & Explanation */}
          {studioMode === 'summary' && (
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200 dark:border-slate-800/60 text-xs">
              <span className="font-medium text-slate-600 dark:text-slate-400">
                Summary Depth:
              </span>
              {(['concise', 'detailed'] as const).map((depth) => (
                <button
                  key={depth}
                  type="button"
                  onClick={() => setSummaryDepth(depth)}
                  className={`px-2.5 py-1 rounded-md capitalize font-medium border transition-colors ${
                    summaryDepth === depth
                      ? 'bg-violet-600/15 border-violet-500/40 text-violet-700 dark:text-violet-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {depth}
                </button>
              ))}
            </div>
          )}

          {studioMode === 'explanation' && (
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200 dark:border-slate-800/60 text-xs">
              <span className="font-medium text-slate-600 dark:text-slate-400">
                Explanation Level:
              </span>
              {(['beginner', 'advanced'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setExplanationDepth(level)}
                  className={`px-2.5 py-1 rounded-md capitalize font-medium border transition-colors ${
                    explanationDepth === level
                      ? 'bg-violet-600/15 border-violet-500/40 text-violet-700 dark:text-violet-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          )}

          {/* Honest Inference Outcome / Error Alert */}
          {lastStudyOutcome &&
            (lastStudyOutcome.inference.routeStatus === 'unavailable' ||
              lastStudyOutcome.inference.routeStatus === 'failed' ||
              lastStudyOutcome.parseError) && (
              <div className="p-4 rounded-lg border border-amber-500/40 bg-amber-500/10 space-y-2">
                <InferenceStatusBadge
                  compact
                  status={lastStudyOutcome.inference.routeStatus}
                  modelName={lastStudyOutcome.inference.modelName}
                  latencyMs={lastStudyOutcome.inference.latencyMs}
                />
                <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div>
                      {lastStudyOutcome.parseError ??
                        lastStudyOutcome.inference.errorMessage}
                    </div>
                    {lastStudyOutcome.inference.recoveryHint && (
                      <div className="text-amber-700 dark:text-amber-300/90">
                        Recovery: {lastStudyOutcome.inference.recoveryHint}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
        </div>
      )}

      {/* Active Study Stage + History Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive Study Stage */}
        <section className="lg:col-span-8 bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-6 space-y-5 min-h-[380px]">
          {!activeSet ? (
            <div className="py-16 text-center space-y-2">
              <h2 className="font-display text-base font-semibold text-slate-800 dark:text-slate-200">
                No Study Artifact Selected
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                Choose a Knowledge Vault material and generate an AI Summary, Explanation,
                Flashcards deck, Quiz, or Learning Plan.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800/70">
                <div>
                  <div className="text-xs text-violet-600 dark:text-violet-400 font-medium capitalize">
                    {activeSet.mode.replace('_', ' ')}
                  </div>
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {activeSet.materialTitle}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {activeSet.mode === 'summary' && activeSet.summaryText && (
                    <button
                      type="button"
                      onClick={() => void handleSaveSummaryToMaterial()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-violet-700 dark:text-violet-300 bg-violet-500/12 hover:bg-violet-500/20 border border-violet-500/30 rounded-lg transition-colors"
                    >
                      <BookmarkCheck className="w-3.5 h-3.5" />
                      <span>{summarySavedToast ? 'Saved to Material' : 'Save Summary'}</span>
                    </button>
                  )}
                  <InferenceStatusBadge compact status={activeSet.routeStatus} />
                </div>
              </div>

              {/* Mode: Summary */}
              {activeSet.mode === 'summary' && (
                <div className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap max-w-3xl">
                  {activeSet.summaryText}
                </div>
              )}

              {/* Mode: Explanation */}
              {activeSet.mode === 'explanation' && (
                <div className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap max-w-3xl">
                  {activeSet.explanationText}
                </div>
              )}

              {/* Mode: Flashcards */}
              {activeSet.mode === 'flashcards' && activeSet.flashcards && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono tabular-nums">
                      Card {cardIndex + 1} of {activeSet.flashcards.length}
                    </span>
                    <span>Click card to flip</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCardFlipped((f) => !f)}
                    className="w-full min-h-[210px] p-8 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800 hover:border-violet-500/50 rounded-xl flex flex-col items-center justify-center text-center space-y-3 transition-colors"
                  >
                    <div className="text-xs font-medium text-violet-600 dark:text-violet-400">
                      {cardFlipped ? 'Answer' : 'Prompt'}
                    </div>
                    <p className="text-base sm:text-lg font-medium text-slate-900 dark:text-slate-100 leading-relaxed max-w-xl">
                      {cardFlipped
                        ? activeSet.flashcards[cardIndex]?.back
                        : activeSet.flashcards[cardIndex]?.front}
                    </p>
                  </button>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={cardIndex === 0}
                        onClick={() => {
                          setCardIndex((i) => Math.max(0, i - 1));
                          setCardFlipped(false);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 rounded-lg disabled:opacity-40"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Previous</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCardFlipped((f) => !f)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 rounded-lg"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>Flip</span>
                      </button>
                      <button
                        type="button"
                        disabled={cardIndex >= activeSet.flashcards.length - 1}
                        onClick={() => {
                          setCardIndex((i) =>
                            Math.min(activeSet.flashcards!.length - 1, i + 1)
                          );
                          setCardFlipped(false);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#070B16] border border-slate-300 dark:border-slate-800 rounded-lg disabled:opacity-40"
                      >
                        <span>Next</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleCompleteFlashcards()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 rounded-lg"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Complete Review ({activeSet.completedCount})</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Mode: Quiz */}
              {activeSet.mode === 'quiz' && activeSet.quizQuestions && (
                <div className="space-y-6">
                  {activeSet.quizQuestions.map((q, qIdx) => {
                    const chosen = quizAnswers[qIdx];
                    return (
                      <div
                        key={qIdx}
                        className="p-4 bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-slate-800/80 rounded-xl space-y-3"
                      >
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 mr-2">
                            {qIdx + 1}.
                          </span>
                          {q.question}
                        </div>

                        <div className="space-y-2">
                          {q.options.map((opt, optIdx) => {
                            const isSelected = chosen === optIdx;
                            const isCorrect = q.correctIndex === optIdx;
                            let borderClass =
                              'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1324] text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-700';

                            if (quizSubmitted) {
                              if (isCorrect) {
                                borderClass =
                                  'border-emerald-500/60 bg-emerald-500/12 text-emerald-900 dark:text-emerald-200';
                              } else if (isSelected && !isCorrect) {
                                borderClass =
                                  'border-rose-500/60 bg-rose-500/12 text-rose-900 dark:text-rose-200';
                              }
                            } else if (isSelected) {
                              borderClass =
                                'border-violet-500 bg-violet-500/15 text-slate-950 dark:text-slate-100';
                            }

                            return (
                              <button
                                key={optIdx}
                                type="button"
                                disabled={quizSubmitted}
                                onClick={() =>
                                  setQuizAnswers((prev) => ({
                                    ...prev,
                                    [qIdx]: optIdx,
                                  }))
                                }
                                className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs transition-colors ${borderClass}`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>

                        {quizSubmitted && q.explanation && (
                          <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">
                            {q.explanation}
                          </p>
                        )}
                      </div>
                    );
                  })}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    {quizSubmitted ? (
                      <div className="text-sm font-medium text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                        Score:{' '}
                        {Math.round(
                          (activeSet.quizQuestions.filter(
                            (q, idx) => quizAnswers[idx] === q.correctIndex
                          ).length /
                            activeSet.quizQuestions.length) *
                            100
                        )}
                        % · Attempts: {activeSet.completedCount}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Select an answer for each question to evaluate mastery.
                      </div>
                    )}

                    {quizSubmitted ? (
                      <button
                        type="button"
                        onClick={handleRetakeQuiz}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Retake Quiz</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleSubmitQuiz()}
                        className="px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors"
                      >
                        Evaluate Quiz
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Mode: Learning Plan */}
              {activeSet.mode === 'learning_plan' && activeSet.learningPlan && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span className="font-mono tabular-nums">
                      {activeSet.learningPlan.filter((s) => s.completed).length} of{' '}
                      {activeSet.learningPlan.length} sessions completed
                    </span>
                    <span className="font-mono tabular-nums">
                      Total:{' '}
                      {activeSet.learningPlan.reduce(
                        (sum, s) => sum + s.durationMinutes,
                        0
                      )}{' '}
                      min
                    </span>
                  </div>

                  <div className="space-y-3">
                    {activeSet.learningPlan.map((session, sIdx) => (
                      <label
                        key={sIdx}
                        className={`block p-4 rounded-xl border cursor-pointer transition-colors ${
                          session.completed
                            ? 'bg-emerald-500/8 border-emerald-500/35'
                            : 'bg-slate-50 dark:bg-[#070B16] border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={Boolean(session.completed)}
                            onChange={() => void handleTogglePlanSession(sIdx)}
                            className="mt-1 rounded border-slate-300 dark:border-slate-700 text-emerald-600 focus:ring-emerald-500"
                          />
                          <div className="flex-1 min-w-0 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div
                                className={`text-sm font-semibold ${
                                  session.completed
                                    ? 'line-through text-slate-500'
                                    : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                Session {sIdx + 1}: {session.title}
                              </div>
                              <div className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-slate-500">
                                <Clock className="w-3.5 h-3.5" />
                                <span>{session.durationMinutes} min</span>
                              </div>
                            </div>
                            <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                              {session.objectives.map((obj, oIdx) => (
                                <li key={oIdx}>{obj}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        {/* Learning Progress & Saved Study Sets */}
        <aside className="lg:col-span-4 bg-white dark:bg-[#0C1324] border border-slate-200 dark:border-slate-800/80 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Saved Study History
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {studySets.length} sets
            </span>
          </div>

          {studySets.length === 0 ? (
            <p className="text-xs text-slate-500 leading-relaxed">
              Generated summaries, explanations, flashcards, quizzes, and learning plans will
              appear here with completion tracking.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800/60">
              {studySets.map((set) => {
                const selected = activeSet?.id === set.id;
                return (
                  <button
                    key={set.id}
                    type="button"
                    onClick={() => handleSelectSavedSet(set)}
                    className={`w-full text-left py-3 px-2 rounded-lg transition-colors ${
                      selected
                        ? 'bg-violet-600/10'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800/30'
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {set.materialTitle}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      <span className="capitalize">{set.mode.replace('_', ' ')}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {set.routeStatus === 'on_device' ? 'On-Device' : 'Cloud'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {set.completedCount}{' '}
                        {set.mode === 'learning_plan' ? 'done' : 'reviews'}
                      </span>
                      {set.lastScorePercent !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                            {set.lastScorePercent}%
                          </span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

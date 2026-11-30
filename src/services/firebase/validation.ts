import type {
  FlashcardItem,
  InferenceModeOption,
  LearningPlanSession,
  MasteryStatus,
  MaterialCategory,
  QuizQuestionItem,
  SourceType,
} from '../../types/janus';

/**
 * Constants synchronized verbatim with firebase-blueprint.json & firestore.rules.
 */
export const BLUEPRINT_LIMITS = {
  ID_MAX_LENGTH: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DISPLAY_NAME_MAX: 120,
  CLOUD_MODEL_MAX: 80,
  TITLE_MAX: 160,
  CONVERSATION_TITLE_MAX: 140,
  MATERIAL_CONTENT_MAX: 24000,
  MATERIAL_SUMMARY_MAX: 2000,
  MATERIAL_SOURCE_INFO_MAX: 400,
  MAX_TAGS: 8,
  TAG_MAX_LENGTH: 32,
  MAX_WORD_COUNT: 100000,
  MAX_SELECTED_MATERIALS: 10,
  CHAT_MESSAGE_MAX: 16000,
  MODEL_NAME_MAX: 100,
  ERROR_MESSAGE_MAX: 500,
  STUDY_TEXT_MAX: 8000,
  MAX_FLASHCARDS: 20,
  MAX_QUIZ_QUESTIONS: 15,
  MAX_LEARNING_SESSIONS: 12,
} as const;

export const VALID_CATEGORIES: readonly MaterialCategory[] = [
  'Architecture',
  'Research',
  'Engineering',
  'Strategy',
  'Notes',
  'Reference',
];

export const VALID_SOURCE_TYPES: readonly SourceType[] = [
  'note',
  'article',
  'documentation',
  'transcript',
];

export const VALID_MASTERY_STATUSES: readonly MasteryStatus[] = [
  'captured',
  'reviewed',
  'mastered',
];

export const VALID_INFERENCE_MODES: readonly InferenceModeOption[] = [
  'prefer_on_device',
  'prefer_in_cloud',
  'only_on_device',
  'only_in_cloud',
];

export function isValidFirestoreId(value: string): boolean {
  return (
    typeof value === 'string' &&
    value.length >= 1 &&
    value.length <= BLUEPRINT_LIMITS.ID_MAX_LENGTH &&
    BLUEPRINT_LIMITS.ID_PATTERN.test(value)
  );
}

export function generateSafeDocId(prefix = 'doc'): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'doc';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '')
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${safePrefix}_${rand}`.slice(0, BLUEPRINT_LIMITS.ID_MAX_LENGTH);
}

export function truncateString(value: string, maxLength: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) {
    return trimmed;
  }
  return trimmed.slice(0, maxLength);
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return Math.min(trimmed.split(/\s+/).length, BLUEPRINT_LIMITS.MAX_WORD_COUNT);
}

export function sanitizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const raw of tags) {
    const tag = raw.trim().slice(0, BLUEPRINT_LIMITS.TAG_MAX_LENGTH);
    if (tag && !seen.has(tag.toLowerCase())) {
      seen.add(tag.toLowerCase());
      clean.push(tag);
    }
    if (clean.length >= BLUEPRINT_LIMITS.MAX_TAGS) {
      break;
    }
  }
  return clean;
}

export function sanitizeMaterialInput(input: {
  title: string;
  category: MaterialCategory;
  sourceType: SourceType;
  content: string;
  summary?: string;
  sourceInfo?: string;
  pinned?: boolean;
  tags: string[];
  masteryStatus?: MasteryStatus;
}) {
  const title = truncateString(input.title, BLUEPRINT_LIMITS.TITLE_MAX);
  const content = truncateString(input.content, BLUEPRINT_LIMITS.MATERIAL_CONTENT_MAX);

  if (!title) {
    throw new Error('Material title is required.');
  }
  if (!content) {
    throw new Error('Material content is required.');
  }

  const category = VALID_CATEGORIES.includes(input.category) ? input.category : 'Notes';
  const sourceType = VALID_SOURCE_TYPES.includes(input.sourceType) ? input.sourceType : 'note';
  const masteryStatus =
    input.masteryStatus && VALID_MASTERY_STATUSES.includes(input.masteryStatus)
      ? input.masteryStatus
      : 'captured';

  const summary =
    input.summary !== undefined
      ? truncateString(input.summary, BLUEPRINT_LIMITS.MATERIAL_SUMMARY_MAX)
      : undefined;

  const sourceInfo =
    input.sourceInfo !== undefined
      ? truncateString(input.sourceInfo, BLUEPRINT_LIMITS.MATERIAL_SOURCE_INFO_MAX)
      : undefined;

  return {
    title,
    category,
    sourceType,
    content,
    ...(summary ? { summary } : {}),
    ...(sourceInfo ? { sourceInfo } : {}),
    ...(input.pinned === true ? { pinned: true } : {}),
    tags: sanitizeTags(input.tags),
    wordCount: countWords(content),
    masteryStatus,
  };
}

export function sanitizeFlashcards(items: FlashcardItem[]): FlashcardItem[] {
  return items
    .filter((item) => item && typeof item.front === 'string' && typeof item.back === 'string')
    .slice(0, BLUEPRINT_LIMITS.MAX_FLASHCARDS)
    .map((item) => ({
      front: truncateString(item.front, 320),
      back: truncateString(item.back, 640),
    }))
    .filter((item) => item.front.length > 0 && item.back.length > 0);
}

export function sanitizeQuizQuestions(items: QuizQuestionItem[]): QuizQuestionItem[] {
  return items
    .filter(
      (q) =>
        q &&
        typeof q.question === 'string' &&
        Array.isArray(q.options) &&
        q.options.length >= 2 &&
        typeof q.correctIndex === 'number'
    )
    .slice(0, BLUEPRINT_LIMITS.MAX_QUIZ_QUESTIONS)
    .map((q) => {
      const options = q.options.slice(0, 4).map((opt) => truncateString(String(opt), 240));
      const safeCorrectIndex = Math.max(0, Math.min(q.correctIndex, options.length - 1));
      return {
        question: truncateString(q.question, 400),
        options,
        correctIndex: safeCorrectIndex,
        explanation: truncateString(String(q.explanation ?? ''), 480),
      };
    });
}

export function sanitizeLearningPlan(items: LearningPlanSession[]): LearningPlanSession[] {
  return items
    .filter(
      (s) =>
        s &&
        typeof s.title === 'string' &&
        s.title.trim().length > 0 &&
        Array.isArray(s.objectives)
    )
    .slice(0, BLUEPRINT_LIMITS.MAX_LEARNING_SESSIONS)
    .map((s) => ({
      title: truncateString(s.title, 180),
      durationMinutes:
        typeof s.durationMinutes === 'number' && Number.isFinite(s.durationMinutes)
          ? Math.max(5, Math.min(180, Math.round(s.durationMinutes)))
          : 20,
      objectives: s.objectives
        .map((obj) => truncateString(String(obj), 240))
        .filter((obj) => obj.length > 0)
        .slice(0, 5),
      completed: Boolean(s.completed),
    }))
    .filter((s) => s.objectives.length > 0);
}

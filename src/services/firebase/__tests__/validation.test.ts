import { describe, expect, it } from 'vitest';
import {
  BLUEPRINT_LIMITS,
  isValidFirestoreId,
  sanitizeFlashcards,
  sanitizeLearningPlan,
  sanitizeMaterialInput,
  sanitizeQuizQuestions,
  sanitizeTags,
} from '../validation';

describe('Blueprint Validation & Dirty Dozen Payload Guards', () => {
  it('enforces strict Firestore ID pattern and max length', () => {
    expect(isValidFirestoreId('mat_123-abc')).toBe(true);
    expect(isValidFirestoreId('')).toBe(false);
    expect(isValidFirestoreId('bad..id')).toBe(false);
    expect(isValidFirestoreId('path/traversal')).toBe(false);
    expect(isValidFirestoreId('a'.repeat(BLUEPRINT_LIMITS.ID_MAX_LENGTH + 1))).toBe(false);
  });

  it('bounds tags to max 8 unique entries and truncates oversized fields', () => {
    const rawTags = Array.from({ length: 12 }, (_, idx) => `tag-${idx}`);
    const cleanTags = sanitizeTags([...rawTags, 'TAG-0']);
    expect(cleanTags).toHaveLength(BLUEPRINT_LIMITS.MAX_TAGS);

    const sanitized = sanitizeMaterialInput({
      title: 'x'.repeat(BLUEPRINT_LIMITS.TITLE_MAX + 50),
      category: 'Architecture',
      sourceType: 'note',
      content: 'y'.repeat(BLUEPRINT_LIMITS.MATERIAL_CONTENT_MAX + 100),
      sourceInfo: 'z'.repeat(BLUEPRINT_LIMITS.MATERIAL_SOURCE_INFO_MAX + 40),
      pinned: true,
      tags: rawTags,
    });

    expect(sanitized.title.length).toBe(BLUEPRINT_LIMITS.TITLE_MAX);
    expect(sanitized.content.length).toBe(BLUEPRINT_LIMITS.MATERIAL_CONTENT_MAX);
    expect(sanitized.sourceInfo?.length).toBe(BLUEPRINT_LIMITS.MATERIAL_SOURCE_INFO_MAX);
    expect(sanitized.pinned).toBe(true);
    expect(sanitized.tags).toHaveLength(BLUEPRINT_LIMITS.MAX_TAGS);
  });

  it('omits optional pinned and sourceInfo when absent for backwards rules safety', () => {
    const sanitized = sanitizeMaterialInput({
      title: 'Minimal Material',
      category: 'Notes',
      sourceType: 'note',
      content: 'Core note content.',
      pinned: false,
      sourceInfo: '   ',
      tags: [],
    });

    expect('pinned' in sanitized).toBe(false);
    expect('sourceInfo' in sanitized).toBe(false);
  });

  it('rejects empty material titles or content', () => {
    expect(() =>
      sanitizeMaterialInput({
        title: '   ',
        category: 'Notes',
        sourceType: 'note',
        content: 'Valid content',
        tags: [],
      })
    ).toThrow();

    expect(() =>
      sanitizeMaterialInput({
        title: 'Valid title',
        category: 'Notes',
        sourceType: 'note',
        content: '   ',
        tags: [],
      })
    ).toThrow();
  });

  it('sanitizes bounded flashcards, quiz questions, and learning plan sessions', () => {
    const manyCards = Array.from({ length: 30 }, (_, i) => ({
      front: `Question ${i}`,
      back: `Answer ${i}`,
    }));
    expect(sanitizeFlashcards(manyCards)).toHaveLength(BLUEPRINT_LIMITS.MAX_FLASHCARDS);

    const quiz = sanitizeQuizQuestions([
      {
        question: 'Test question',
        options: ['A', 'B', 'C', 'D'],
        correctIndex: 99,
        explanation: 'Bounded index check',
      },
    ]);
    expect(quiz[0].correctIndex).toBe(3);

    const plan = sanitizeLearningPlan([
      {
        title: 'Session 1: Core Concepts',
        durationMinutes: 999,
        objectives: ['Read summary', 'Complete flashcards', ' ', 'Take quiz'],
        completed: true,
      },
      {
        title: 'Invalid empty objectives',
        durationMinutes: 15,
        objectives: [],
      },
    ]);

    expect(plan).toHaveLength(1);
    expect(plan[0].durationMinutes).toBe(180);
    expect(plan[0].objectives).toEqual(['Read summary', 'Complete flashcards', 'Take quiz']);
    expect(plan[0].completed).toBe(true);
  });
});

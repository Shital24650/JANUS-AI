import {
  AIError,
  AIErrorCode,
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
  type AI,
  type GenerateContentResult,
  type GenerativeModel,
} from 'firebase/ai';
import type {
  ExplanationDepth,
  FlashcardItem,
  HybridCapabilityReport,
  HybridInferenceResult,
  InferenceErrorCategory,
  InferenceModeOption,
  KnowledgeMaterial,
  LearningPlanSession,
  OnDeviceAvailabilityState,
  PlatformCategory,
  QuizQuestionItem,
  StudioMode,
  SummaryDepth,
} from '../../types/janus';
import { getFirebaseServices } from './app';
import { getFirebaseConfigStatus, readFirebaseEnvConfig } from './config';
import {
  sanitizeFlashcards,
  sanitizeLearningPlan,
  sanitizeQuizQuestions,
} from './validation';

interface ChromeLanguageModelGlobal {
  availability?: (options?: {
    expectedInputs?: Array<{ type: string; languages?: string[] }>;
    expectedOutputs?: Array<{ type: string; languages?: string[] }>;
  }) => Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'>;
}

const INFERENCE_MODE_MAP: Record<InferenceModeOption, InferenceMode> = {
  prefer_on_device: InferenceMode.PREFER_ON_DEVICE,
  prefer_in_cloud: InferenceMode.PREFER_IN_CLOUD,
  only_on_device: InferenceMode.ONLY_ON_DEVICE,
  only_in_cloud: InferenceMode.ONLY_IN_CLOUD,
};

function getOrCreateAI(): AI | null {
  const { app, appCheck } = getFirebaseServices();
  if (!app) {
    return null;
  }
  return getAI(app, {
    backend: new GoogleAIBackend(),
    ...(appCheck ? { useLimitedUseAppCheckTokens: true } : {}),
  });
}

export function createHybridModel(options: {
  mode: InferenceModeOption;
  cloudModel?: string;
  systemInstruction?: string;
  temperature?: number;
}): GenerativeModel | null {
  const ai = getOrCreateAI();
  if (!ai) {
    return null;
  }

  const envConfig = readFirebaseEnvConfig();
  const modelName = options.cloudModel?.trim() || envConfig.cloudModel;

  return getGenerativeModel(ai, {
    mode: INFERENCE_MODE_MAP[options.mode],
    onDeviceParams: {
      createOptions: {
        expectedInputs: [{ type: 'text', languages: ['en'] }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }],
      },
    },
    inCloudParams: {
      model: modelName,
      systemInstruction: options.systemInstruction,
      generationConfig: {
        temperature: options.temperature ?? 0.35,
        maxOutputTokens: 2048,
      },
    },
  });
}

function detectPlatformCategory(): PlatformCategory {
  if (typeof navigator === 'undefined') {
    return 'desktop-web';
  }
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) {
    return 'android-mobile-web';
  }
  if (/iPhone|iPad|iPod/i.test(ua)) {
    return 'ios-mobile-web';
  }
  if (/Mobile/i.test(ua)) {
    return 'other-mobile-web';
  }
  return 'desktop-web';
}

export async function detectOnDeviceCapability(): Promise<HybridCapabilityReport> {
  const configStatus = getFirebaseConfigStatus();
  const browserOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const platformCategory = detectPlatformCategory();
  const checkedAtMs = Date.now();

  let onDeviceApiDetected = false;
  let onDeviceAvailability: OnDeviceAvailabilityState = 'unsupported-browser';
  let diagnosticNote = '';

  const globalScope = globalThis as unknown as {
    LanguageModel?: ChromeLanguageModelGlobal;
  };

  if (typeof globalScope.LanguageModel?.availability === 'function') {
    onDeviceApiDetected = true;
    try {
      const availability = await globalScope.LanguageModel.availability({
        expectedInputs: [{ type: 'text', languages: ['en'] }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }],
      });
      onDeviceAvailability = availability;
      if (availability === 'available') {
        diagnosticNote = 'Chrome built-in on-device model is ready for local inference.';
      } else if (availability === 'downloadable') {
        diagnosticNote =
          'Chrome Prompt API detected. On-device model weights can be downloaded on user interaction.';
      } else if (availability === 'downloading') {
        diagnosticNote = 'Chrome on-device model download is currently in progress.';
      } else {
        diagnosticNote =
          'Chrome LanguageModel API reported unavailable on this device or profile.';
      }
    } catch (error) {
      onDeviceAvailability = 'unavailable';
      diagnosticNote =
        error instanceof Error
          ? `On-device availability check failed: ${error.message}`
          : 'On-device availability check failed.';
    }
  } else if (platformCategory === 'android-mobile-web') {
    diagnosticNote =
      'Android Chrome does not support the Web Prompt API (LanguageModel / Gemini Nano). Web hybrid inference on Android routes via Cloud Inference in PREFER_ON_DEVICE mode, and reports Model Unavailable in ONLY_ON_DEVICE mode. On-device Android execution requires a native Android app using the Firebase AI Logic Android SDK with AICore.';
  } else if (platformCategory !== 'desktop-web') {
    diagnosticNote =
      'Mobile browsers do not support the Firebase AI Logic Web on-device Prompt API. Requests fall back to Cloud Inference when configured.';
  } else {
    diagnosticNote =
      'Browser LanguageModel API was not detected. Web on-device execution requires Chrome on Desktop (v139+) with Gemini Nano enabled.';
  }

  return {
    browserOnline,
    platformCategory,
    onDeviceSupportedByPlatform:
      platformCategory === 'desktop-web' && onDeviceApiDetected,
    onDeviceApiDetected,
    onDeviceAvailability,
    firebaseConfigured: configStatus.isConfigured,
    appCheckConfigured: configStatus.isAppCheckConfigured,
    checkedAtMs,
    diagnosticNote,
  };
}

export async function initializeOnDeviceModel(
  onProgress?: (progress: number) => void
): Promise<{ ok: boolean; message: string }> {
  const preflight = await detectOnDeviceCapability();
  if (!preflight.onDeviceApiDetected || preflight.onDeviceAvailability === 'unavailable') {
    return {
      ok: false,
      message: preflight.diagnosticNote,
    };
  }

  const model = createHybridModel({ mode: 'only_on_device' });
  if (!model) {
    return {
      ok: false,
      message:
        'Firebase AI Logic cannot initialize until Firebase project configuration is supplied.',
    };
  }

  try {
    await model.initializeDeviceModel((progressValue) => {
      onProgress?.(progressValue);
    });
    const postCheck = await detectOnDeviceCapability();
    if (postCheck.onDeviceAvailability !== 'available') {
      return {
        ok: false,
        message: `On-device model state is "${postCheck.onDeviceAvailability}". ${postCheck.diagnosticNote}`,
      };
    }
    return {
      ok: true,
      message: 'On-device model initialized and verified available.',
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : 'Failed to initialize on-device model.',
    };
  }
}

export function buildGroundedPrompt(
  userPrompt: string,
  materials: KnowledgeMaterial[],
  history: Array<{ role: 'user' | 'assistant'; content: string }> = []
): string {
  const sections: string[] = [
    'You are JANUS AI, a disciplined personal knowledge companion.',
    'Answer clearly, accurately, and concisely. Never invent citations or claim a source supports a point if it does not.',
  ];

  if (materials.length > 0) {
    sections.push(
      'GROUNDING POLICY: Knowledge Vault sources are attached below. Prioritize these sources, cite their exact titles in brackets (e.g., [Architecture Overview]), and explicitly note if the attached sources do not contain enough information to answer any part of the request.'
    );
    const contextBlock = materials
      .slice(0, 6)
      .map(
        (m, idx) =>
          `[Source ${idx + 1}: ${m.title} | Category: ${m.category}${m.sourceInfo ? ` | Origin: ${m.sourceInfo}` : ''}]\n${m.content.slice(0, 3200)}`
      )
      .join('\n\n');
    sections.push(`KNOWLEDGE VAULT CONTEXT:\n${contextBlock}`);
  } else {
    sections.push(
      'GROUNDING POLICY: No Knowledge Vault sources are attached to this prompt. Answer using general model knowledge and do not imply that your response is grounded in personal Vault files.'
    );
  }

  if (history.length > 0) {
    const recentHistory = history
      .slice(-6)
      .map((msg) => `${msg.role === 'user' ? 'User' : 'JANUS'}: ${msg.content.slice(0, 1200)}`)
      .join('\n');
    sections.push(`RECENT CONVERSATION:\n${recentHistory}`);
  }

  sections.push(`USER REQUEST:\n${userPrompt.trim()}`);
  return sections.join('\n\n---\n\n');
}

function sanitizeErrorText(raw: string): string {
  return raw
    .replace(/([?&](?:key|token|apiKey|access_token)=)[^&\s]+/gi, '$1[REDACTED]')
    .slice(0, 480);
}

export interface ClassifiedHybridError {
  category: InferenceErrorCategory;
  errorCode: string;
  message: string;
  recoveryHint: string;
  retryable: boolean;
  routeStatus: 'unavailable' | 'failed';
}

export function classifyHybridError(error: unknown): ClassifiedHybridError {
  const rawMessage = error instanceof Error ? error.message : String(error);
  const message = sanitizeErrorText(rawMessage);
  const lower = rawMessage.toLowerCase();

  if (
    (error instanceof Error && error.name === 'AbortError') ||
    lower.includes('aborterror') ||
    lower.includes('aborted') ||
    lower.includes('cancelled')
  ) {
    return {
      category: 'cancelled',
      errorCode: 'request-cancelled',
      message: 'Inference request was cancelled.',
      recoveryHint: 'Send a new prompt or click Regenerate whenever you are ready.',
      retryable: false,
      routeStatus: 'failed',
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      category: 'network-offline',
      errorCode: 'network-offline',
      message: 'Browser is offline. Cloud inference cannot reach Firebase AI Logic.',
      recoveryHint:
        'Reconnect to the internet, or use Only On-Device mode if Desktop Chrome Gemini Nano is downloaded.',
      retryable: false,
      routeStatus: 'unavailable',
    };
  }

  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('etimedout')) {
    return {
      category: 'timeout',
      errorCode: 'request-timeout',
      message: 'Firebase AI Logic request timed out before completing.',
      recoveryHint: 'Shorten your prompt or attached sources and try again.',
      retryable: false,
      routeStatus: 'failed',
    };
  }

  if (
    lower.includes('appcheck') ||
    lower.includes('recaptcha') ||
    lower.includes('401') ||
    lower.includes('403') ||
    lower.includes('permission_denied') ||
    lower.includes('unauthenticated')
  ) {
    const isOriginIssue =
      lower.includes('recaptcha-error') || lower.includes('appcheck');
    return {
      category: 'auth-or-appcheck',
      errorCode: lower.includes('recaptcha-error')
        ? 'appCheck/recaptcha-error'
        : 'auth-or-appcheck-rejected',
      message: isOriginIssue
        ? 'Firebase App Check reCAPTCHA Enterprise could not mint a valid token for this browser origin.'
        : message,
      recoveryHint: isOriginIssue
        ? 'Deploy to https://janus-ai-9421d.firebaseapp.com/ (or enable VITE_FIREBASE_APPCHECK_DEBUG=true and register the debug token in Firebase Console → App Check).'
        : 'Verify your Firebase Authentication sign-in status and App Check configuration.',
      retryable: false,
      routeStatus: 'failed',
    };
  }

  if (lower.includes('429') || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      category: 'rate-limited',
      errorCode: 'rate-limited',
      message: 'Cloud model rate limit or quota reached.',
      recoveryHint: 'Wait a few seconds before retrying, or switch cloud model in Settings.',
      retryable: true,
      routeStatus: 'failed',
    };
  }

  if (error instanceof AIError) {
    const isUnavailable =
      error.code === AIErrorCode.UNSUPPORTED ||
      error.code === AIErrorCode.API_NOT_ENABLED ||
      error.code === AIErrorCode.NO_API_KEY ||
      error.code === AIErrorCode.NO_PROJECT_ID ||
      error.code === AIErrorCode.NO_APP_ID;

    const isTransientFetch =
      error.code === AIErrorCode.FETCH_ERROR &&
      (lower.includes('503') || lower.includes('502') || lower.includes('network'));

    return {
      category: isUnavailable ? 'model-unavailable' : 'unknown-error',
      errorCode: error.code,
      message,
      recoveryHint: isUnavailable
        ? 'Verify Firebase AI Logic API enablement and selected model name in Firebase Console.'
        : 'Inspect the AI Diagnostics details in Settings and retry.',
      retryable: isTransientFetch,
      routeStatus: isUnavailable ? 'unavailable' : 'failed',
    };
  }

  if (lower.includes('503') || lower.includes('502') || lower.includes('failed to fetch')) {
    return {
      category: 'unknown-error',
      errorCode: 'transient-network-error',
      message,
      recoveryHint: 'Temporary network interruption. Please retry in a moment.',
      retryable: true,
      routeStatus: 'failed',
    };
  }

  return {
    category: 'unknown-error',
    errorCode: 'unknown-error',
    message,
    recoveryHint: 'Check network connectivity, App Check origin status, and Cloud model name in Settings.',
    retryable: false,
    routeStatus: 'failed',
  };
}

export function mapSdkResultToHybridResult(
  sdkResult: GenerateContentResult,
  mode: InferenceModeOption,
  cloudModelName: string,
  latencyMs: number,
  extra?: { retryCount?: number; groundedSourceCount?: number }
): HybridInferenceResult {
  const source = sdkResult.response.inferenceSource;
  const text = sdkResult.response.text();

  if (source === InferenceSource.ON_DEVICE) {
    if (
      text.startsWith('On-device model is not available in Chromium') ||
      text.includes('this API is just echoing back the input:')
    ) {
      return {
        text: '',
        routeStatus: 'unavailable',
        inferenceMode: mode,
        modelName: 'Gemini Nano (On-Device)',
        latencyMs,
        errorCode: 'chromium-echo-stub',
        errorCategory: 'model-unavailable',
        errorMessage:
          'Chromium built-in LanguageModel returned a non-generative stub response (Gemini Nano weights are only shipped in branded Google Chrome Desktop).',
        recoveryHint:
          'Switch to Prefer On-Device or Only Cloud, or run in Google Chrome Desktop (v139+) with Gemini Nano enabled.',
        ...extra,
      };
    }

    return {
      text,
      routeStatus: 'on_device',
      inferenceMode: mode,
      modelName: 'Gemini Nano (On-Device)',
      latencyMs,
      ...extra,
    };
  }

  if (source === InferenceSource.IN_CLOUD) {
    return {
      text,
      routeStatus: 'in_cloud',
      inferenceMode: mode,
      modelName: cloudModelName,
      latencyMs,
      ...extra,
    };
  }

  return {
    text: '',
    routeStatus: 'failed',
    inferenceMode: mode,
    modelName: cloudModelName,
    latencyMs,
    errorCode: 'missing-inference-source',
    errorCategory: 'invalid-output',
    errorMessage:
      'Firebase AI Logic returned a response without an inferenceSource confirmation.',
    recoveryHint: 'Retry the request or inspect Firebase AI Logic SDK logs.',
    ...extra,
  };
}

export function mapHybridInferenceError(
  error: unknown,
  mode: InferenceModeOption,
  cloudModelName: string,
  latencyMs: number,
  retryCount = 0
): HybridInferenceResult {
  const classified = classifyHybridError(error);
  return {
    text: '',
    routeStatus: classified.routeStatus,
    inferenceMode: mode,
    modelName: mode === 'only_on_device' ? 'Gemini Nano (On-Device)' : cloudModelName,
    latencyMs,
    errorCode: classified.errorCode,
    errorCategory: classified.category,
    errorMessage: classified.message,
    recoveryHint: classified.recoveryHint,
    retryCount,
  };
}

export async function runHybridInference(params: {
  prompt: string;
  mode: InferenceModeOption;
  cloudModel?: string;
  systemInstruction?: string;
  temperature?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  maxRetries?: number;
  groundedSourceCount?: number;
}): Promise<HybridInferenceResult> {
  const startedAt = performance.now();
  const envConfig = readFirebaseEnvConfig();
  const cloudModelName = params.cloudModel?.trim() || envConfig.cloudModel;
  const configStatus = getFirebaseConfigStatus();
  const timeoutMs = params.timeoutMs ?? 35000;
  const maxRetries = Math.max(0, Math.min(params.maxRetries ?? 1, 2));

  if (params.signal?.aborted) {
    return {
      text: '',
      routeStatus: 'failed',
      inferenceMode: params.mode,
      modelName: params.mode === 'only_on_device' ? 'Gemini Nano (On-Device)' : cloudModelName,
      latencyMs: 0,
      errorCode: 'request-cancelled',
      errorCategory: 'cancelled',
      errorMessage: 'Inference request was cancelled before starting.',
      recoveryHint: 'Send a new prompt whenever you are ready.',
      groundedSourceCount: params.groundedSourceCount,
    };
  }

  if (!configStatus.isConfigured) {
    return {
      text: '',
      routeStatus: 'unavailable',
      inferenceMode: params.mode,
      modelName: cloudModelName,
      latencyMs: Math.round(performance.now() - startedAt),
      errorCode: 'firebase-not-configured',
      errorCategory: 'missing-config',
      errorMessage: `Firebase is not configured (${configStatus.missingRequiredKeys.join(', ')} missing). Configure Firebase environment variables to run Firebase AI Logic inference.`,
      recoveryHint: 'Supply all required VITE_FIREBASE_* environment variables and reload.',
      groundedSourceCount: params.groundedSourceCount,
    };
  }

  // Guard against @firebase/ai ChromeAdapterFactory returning undefined when
  // window.LanguageModel is absent, which causes callCloudOrDevice() to fall back to cloud
  // even when mode is ONLY_ON_DEVICE.
  if (params.mode === 'only_on_device') {
    const capability = await detectOnDeviceCapability();
    if (
      !capability.onDeviceApiDetected ||
      capability.onDeviceAvailability === 'unavailable' ||
      capability.onDeviceAvailability === 'unsupported-browser'
    ) {
      return {
        text: '',
        routeStatus: 'unavailable',
        inferenceMode: params.mode,
        modelName: 'Gemini Nano (On-Device)',
        latencyMs: Math.round(performance.now() - startedAt),
        errorCode: 'only-on-device-unavailable',
        errorCategory: 'model-unavailable',
        errorMessage: capability.diagnosticNote,
        recoveryHint:
          'Switch to Prefer On-Device or Only In Cloud to execute with Firebase AI Logic cloud models.',
        groundedSourceCount: params.groundedSourceCount,
      };
    }
  }

  const model = createHybridModel({
    mode: params.mode,
    cloudModel: cloudModelName,
    systemInstruction: params.systemInstruction,
    temperature: params.temperature,
  });

  if (!model) {
    return {
      text: '',
      routeStatus: 'unavailable',
      inferenceMode: params.mode,
      modelName: cloudModelName,
      latencyMs: Math.round(performance.now() - startedAt),
      errorCode: 'ai-init-failed',
      errorCategory: 'missing-config',
      errorMessage: 'Firebase AI Logic service could not be initialized.',
      recoveryHint: 'Confirm Firebase app initialization in Settings diagnostics.',
      groundedSourceCount: params.groundedSourceCount,
    };
  }

  let attempt = 0;
  while (attempt <= maxRetries) {
    try {
      const result = await model.generateContent(params.prompt, {
        timeout: timeoutMs,
        ...(params.signal ? { signal: params.signal } : {}),
      });
      const latencyMs = Math.round(performance.now() - startedAt);
      return mapSdkResultToHybridResult(result, params.mode, cloudModelName, latencyMs, {
        retryCount: attempt,
        groundedSourceCount: params.groundedSourceCount,
      });
    } catch (error) {
      const classified = classifyHybridError(error);
      if (classified.retryable && attempt < maxRetries && !params.signal?.aborted) {
        attempt += 1;
        await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
        continue;
      }
      const latencyMs = Math.round(performance.now() - startedAt);
      const mapped = mapHybridInferenceError(
        error,
        params.mode,
        cloudModelName,
        latencyMs,
        attempt
      );
      mapped.groundedSourceCount = params.groundedSourceCount;
      return mapped;
    }
  }

  const latencyMs = Math.round(performance.now() - startedAt);
  return {
    text: '',
    routeStatus: 'failed',
    inferenceMode: params.mode,
    modelName: cloudModelName,
    latencyMs,
    errorCode: 'unknown-error',
    errorCategory: 'unknown-error',
    errorMessage: 'Inference exhausted retry attempts without completing.',
    retryCount: attempt,
    groundedSourceCount: params.groundedSourceCount,
  };
}

function extractJsonBlock(raw: string): string {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch?.[1]) {
    return fencedMatch[1].trim();
  }
  const firstBracket = trimmed.indexOf('[');
  const lastBracket = trimmed.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    return trimmed.slice(firstBracket, lastBracket + 1);
  }
  return trimmed;
}

export interface StudioGenerationOutcome {
  inference: HybridInferenceResult;
  summaryText?: string;
  explanationText?: string;
  flashcards?: FlashcardItem[];
  quizQuestions?: QuizQuestionItem[];
  learningPlan?: LearningPlanSession[];
  parseError?: string;
}

export async function generateStudyArtifact(params: {
  material: KnowledgeMaterial;
  studioMode: StudioMode;
  inferenceMode: InferenceModeOption;
  cloudModel?: string;
  summaryDepth?: SummaryDepth;
  explanationDepth?: ExplanationDepth;
  signal?: AbortSignal;
}): Promise<StudioGenerationOutcome> {
  const {
    material,
    studioMode,
    inferenceMode,
    cloudModel,
    summaryDepth = 'concise',
    explanationDepth = 'beginner',
    signal,
  } = params;
  const sourceExcerpt = material.content.slice(0, 8000);

  let prompt = '';
  if (studioMode === 'summary') {
    prompt =
      summaryDepth === 'detailed'
        ? `Create a comprehensive, detailed study summary of "${material.title}". Include: (1) Core Thesis, (2) Key Concepts & Terminology (with brief definitions), (3) Detailed Section-by-Section Takeaways, and (4) Practical Application / Follow-Up Questions.\n\nMATERIAL:\n${sourceExcerpt}`
        : `Create a concise executive summary of "${material.title}". Include: (1) Core Thesis in 2 sentences, (2) 4-5 Key Concepts / Takeaways as tight bullets, and (3) Immediate Next Steps.\n\nMATERIAL:\n${sourceExcerpt}`;
  } else if (studioMode === 'explanation') {
    prompt =
      explanationDepth === 'advanced'
        ? `Provide an advanced, technically rigorous explanation of "${material.title}". Focus on underlying mechanisms, edge cases, architectural trade-offs, and mental models for an experienced practitioner.\n\nMATERIAL:\n${sourceExcerpt}`
        : `Explain "${material.title}" at a beginner-friendly level using plain first-principles language, one concrete real-world analogy, and a step-by-step walkthrough.\n\nMATERIAL:\n${sourceExcerpt}`;
  } else if (studioMode === 'flashcards') {
    prompt = `Generate 5 high-yield study flashcards from "${material.title}". Respond ONLY with a valid JSON array of objects, each having "front" (concise question/concept) and "back" (clear answer). Do not include markdown outside the JSON array.\n\nMATERIAL:\n${sourceExcerpt}`;
  } else if (studioMode === 'quiz') {
    prompt = `Generate 4 multiple-choice quiz questions testing deep understanding of "${material.title}". Respond ONLY with a valid JSON array of objects, each having "question" (string), "options" (array of 4 concise strings), "correctIndex" (integer 0-3), and "explanation" (1-sentence rationale). Do not include markdown outside the JSON array.\n\nMATERIAL:\n${sourceExcerpt}`;
  } else {
    prompt = `Create a structured 3-to-5 session Learning Plan to master "${material.title}". Respond ONLY with a valid JSON array of objects, each having "title" (concise session title), "durationMinutes" (integer between 10 and 60), and "objectives" (array of 2-4 concrete study actions). Do not include markdown outside the JSON array.\n\nMATERIAL:\n${sourceExcerpt}`;
  }

  const isStructured =
    studioMode === 'flashcards' ||
    studioMode === 'quiz' ||
    studioMode === 'learning_plan';

  const inference = await runHybridInference({
    prompt,
    mode: inferenceMode,
    cloudModel,
    temperature: isStructured ? 0.2 : 0.35,
    signal,
    groundedSourceCount: 1,
  });

  if (inference.routeStatus !== 'on_device' && inference.routeStatus !== 'in_cloud') {
    return { inference };
  }

  if (studioMode === 'summary') {
    return { inference, summaryText: inference.text };
  }

  if (studioMode === 'explanation') {
    return { inference, explanationText: inference.text };
  }

  try {
    const parsed = JSON.parse(extractJsonBlock(inference.text));
    if (!Array.isArray(parsed)) {
      return {
        inference,
        parseError: 'Model output did not contain a valid JSON array.',
      };
    }

    if (studioMode === 'flashcards') {
      const flashcards = sanitizeFlashcards(parsed as FlashcardItem[]);
      if (flashcards.length === 0) {
        return {
          inference,
          parseError: 'No valid flashcards could be parsed from the model response.',
        };
      }
      return { inference, flashcards };
    }

    if (studioMode === 'learning_plan') {
      const learningPlan = sanitizeLearningPlan(parsed as LearningPlanSession[]);
      if (learningPlan.length === 0) {
        return {
          inference,
          parseError: 'No valid learning plan sessions could be parsed from the model response.',
        };
      }
      return { inference, learningPlan };
    }

    const quizQuestions = sanitizeQuizQuestions(parsed as QuizQuestionItem[]);
    if (quizQuestions.length === 0) {
      return {
        inference,
        parseError: 'No valid quiz questions could be parsed from the model response.',
      };
    }
    return { inference, quizQuestions };
  } catch (error) {
    return {
      inference,
      parseError:
        error instanceof Error
          ? `Failed to parse structured study output: ${error.message}`
          : 'Failed to parse structured study output.',
    };
  }
}

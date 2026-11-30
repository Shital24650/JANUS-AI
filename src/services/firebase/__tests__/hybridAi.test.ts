import { AIError, AIErrorCode, InferenceSource, type GenerateContentResult } from 'firebase/ai';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildGroundedPrompt,
  classifyHybridError,
  detectOnDeviceCapability,
  initializeOnDeviceModel,
  mapHybridInferenceError,
  mapSdkResultToHybridResult,
  runHybridInference,
} from '../hybridAi';
import type { KnowledgeMaterial } from '../../../types/janus';

function makeMockSdkResult(
  textValue: string,
  inferenceSource?: InferenceSource
): GenerateContentResult {
  return {
    response: {
      inferenceSource,
      text: () => textValue,
    } as GenerateContentResult['response'],
  };
}

describe('Firebase AI Logic Hybrid Inference', () => {
  afterEach(() => {
    delete (globalThis as unknown as { LanguageModel?: unknown }).LanguageModel;
    vi.unstubAllGlobals();
  });

  it('never simulates success when Firebase config is missing', async () => {
    const result = await runHybridInference({
      prompt: 'Explain hybrid inference',
      mode: 'prefer_on_device',
    });

    expect(result.routeStatus).toBe('unavailable');
    expect(result.errorCategory).toBe('missing-config');
    expect(result.errorCode).toBe('firebase-not-configured');
    expect(result.text).toBe('');
  });

  it('respects pre-aborted AbortSignal and classifies as cancelled without retrying', async () => {
    const controller = new AbortController();
    controller.abort();

    const result = await runHybridInference({
      prompt: 'Cancelled request',
      mode: 'only_in_cloud',
      signal: controller.signal,
    });

    expect(result.routeStatus).toBe('failed');
    expect(result.errorCategory).toBe('cancelled');
    expect(result.errorCode).toBe('request-cancelled');
    expect(result.recoveryHint).toBeTruthy();
  });

  it('maps verified SDK inferenceSource strictly to on_device or in_cloud', () => {
    const localResult = mapSdkResultToHybridResult(
      makeMockSdkResult('Local reply', InferenceSource.ON_DEVICE),
      'prefer_on_device',
      'gemini-2.5-flash',
      42
    );
    expect(localResult.routeStatus).toBe('on_device');
    expect(localResult.modelName).toContain('On-Device');
    expect(localResult.text).toBe('Local reply');

    const cloudResult = mapSdkResultToHybridResult(
      makeMockSdkResult('Cloud reply', InferenceSource.IN_CLOUD),
      'prefer_on_device',
      'gemini-2.5-flash',
      310
    );
    expect(cloudResult.routeStatus).toBe('in_cloud');
    expect(cloudResult.modelName).toBe('gemini-2.5-flash');
    expect(cloudResult.text).toBe('Cloud reply');

    const chromiumStubResult = mapSdkResultToHybridResult(
      makeMockSdkResult(
        'On-device model is not available in Chromium, this API is just echoing back the input: test',
        InferenceSource.ON_DEVICE
      ),
      'only_on_device',
      'gemini-2.5-flash',
      10
    );
    expect(chromiumStubResult.routeStatus).toBe('unavailable');
    expect(chromiumStubResult.errorCode).toBe('chromium-echo-stub');
  });

  it('rejects responses missing inferenceSource instead of guessing route', () => {
    const unverified = mapSdkResultToHybridResult(
      makeMockSdkResult('Ambiguous reply', undefined),
      'prefer_on_device',
      'gemini-2.5-flash',
      15
    );
    expect(unverified.routeStatus).toBe('failed');
    expect(unverified.errorCategory).toBe('invalid-output');
    expect(unverified.errorCode).toBe('missing-inference-source');
  });

  it('distinguishes Model Unavailable from Request Failed on SDK errors', () => {
    const unavailableErr = new AIError(
      AIErrorCode.UNSUPPORTED,
      'Inference mode is ONLY_ON_DEVICE, but an on-device model is not available.'
    );
    const mappedUnavailable = mapHybridInferenceError(
      unavailableErr,
      'only_on_device',
      'gemini-2.5-flash',
      12
    );
    expect(mappedUnavailable.routeStatus).toBe('unavailable');
    expect(mappedUnavailable.errorCategory).toBe('model-unavailable');

    const networkErr = new AIError(AIErrorCode.FETCH_ERROR, 'Network timeout');
    const mappedFailed = mapHybridInferenceError(
      networkErr,
      'only_in_cloud',
      'gemini-2.5-flash',
      500
    );
    expect(mappedFailed.routeStatus).toBe('failed');
    expect(mappedFailed.errorCategory).toBe('timeout');
    expect(mappedFailed.errorMessage).toContain('timed out');
  });

  it('classifies App Check, rate-limit, offline, and scrubs sensitive query params', () => {
    const appCheckErr = classifyHybridError(
      new Error('AppCheck: ReCAPTCHA error. (appCheck/recaptcha-error)')
    );
    expect(appCheckErr.category).toBe('auth-or-appcheck');
    expect(appCheckErr.retryable).toBe(false);
    expect(appCheckErr.recoveryHint).toContain('janus-ai-9421d.firebaseapp.com');

    const rateLimitErr = classifyHybridError(
      new Error('429 RESOURCE_EXHAUSTED https://example.com?key=SECRET123')
    );
    expect(rateLimitErr.category).toBe('rate-limited');
    expect(rateLimitErr.retryable).toBe(true);
    expect(rateLimitErr.message).not.toContain('SECRET123');

    const scrubbedErr = classifyHybridError(
      new Error('Request failed at https://example.com?key=SECRET123')
    );
    expect(scrubbedErr.message).not.toContain('SECRET123');
    expect(scrubbedErr.message).toContain('[REDACTED]');
  });

  it('grounds prompts with selected Knowledge Vault materials and states non-grounding honestly', () => {
    const materials: KnowledgeMaterial[] = [
      {
        id: 'mat_1',
        ownerId: 'user_1',
        title: 'Raft Consensus Notes',
        category: 'Architecture',
        sourceType: 'note',
        sourceInfo: 'Ongaro & Ousterhout (2014)',
        content: 'Raft separates leader election, log replication, and safety.',
        tags: ['raft', 'consensus'],
        wordCount: 9,
        masteryStatus: 'reviewed',
        createdAtMs: 1000,
        updatedAtMs: 1000,
      },
    ];

    const groundedPrompt = buildGroundedPrompt('How does Raft structure consensus?', materials);
    expect(groundedPrompt).toContain(
      '[Source 1: Raft Consensus Notes | Category: Architecture | Origin: Ongaro & Ousterhout (2014)]'
    );
    expect(groundedPrompt).toContain('leader election');
    expect(groundedPrompt).toContain('How does Raft structure consensus?');

    const ungroundedPrompt = buildGroundedPrompt('General question', []);
    expect(ungroundedPrompt).toContain('No Knowledge Vault sources are attached');
  });

  it('detects browser LanguageModel API and Android mobile web limitations honestly', async () => {
    const absentReport = await detectOnDeviceCapability();
    expect(absentReport.onDeviceApiDetected).toBe(false);
    expect(absentReport.onDeviceAvailability).toBe('unsupported-browser');
    expect(absentReport.onDeviceSupportedByPlatform).toBe(false);

    vi.stubGlobal('navigator', {
      onLine: true,
      userAgent:
        'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/139.0.0.0 Mobile Safari/537.36',
    });
    const androidReport = await detectOnDeviceCapability();
    expect(androidReport.platformCategory).toBe('android-mobile-web');
    expect(androidReport.onDeviceSupportedByPlatform).toBe(false);
    expect(androidReport.diagnosticNote).toContain('Android Chrome does not support');

    vi.stubGlobal('navigator', {
      onLine: true,
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/139.0.0.0 Safari/537.36',
    });
    (globalThis as unknown as { LanguageModel: unknown }).LanguageModel = {
      availability: async () => 'available',
    };

    const readyReport = await detectOnDeviceCapability();
    expect(readyReport.platformCategory).toBe('desktop-web');
    expect(readyReport.onDeviceApiDetected).toBe(true);
    expect(readyReport.onDeviceAvailability).toBe('available');
    expect(readyReport.onDeviceSupportedByPlatform).toBe(true);
  });

  it('never reports initialization success when LanguageModel API is absent', async () => {
    const outcome = await initializeOnDeviceModel();
    expect(outcome.ok).toBe(false);
    expect(outcome.message).toContain('LanguageModel');
  });
});

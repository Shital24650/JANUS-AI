# JANUS AI — Verification Report

**Repository:** https://github.com/Shital24650/JANUS-AI  
**Production app:** https://janus-ai-9421d.firebaseapp.com/  
**Firebase project:** `janus-ai-9421d`  
**Report prepared:** 2026-11-30

## Purpose

This report separates implementation evidence, automated test coverage, manual product checks, and device-specific runtime verification. A passing software test must not be presented as proof that Gemini Nano executed on physical hardware.

## Verification matrix

| Area | Evidence in repository | What the evidence establishes | Status |
|---|---|---|---|
| Hybrid inference mode mapping | `src/services/firebase/hybridAi.ts` | Maps Prefer On-Device, Prefer In Cloud, Only On-Device and Only In Cloud to Firebase AI Logic SDK modes | Implemented; automated test coverage exists |
| Inference source reporting | `mapSdkResultToHybridResult` | Uses SDK `inferenceSource` to distinguish ON_DEVICE from IN_CLOUD; rejects missing source | Implemented; mocked unit tests exist |
| ONLY_ON_DEVICE safety guard | `runHybridInference` | Checks local model capability before inference and returns unavailable when unsupported, rather than silently using cloud | Implemented; inspect code and test results |
| Chromium echo/stub rejection | `mapSdkResultToHybridResult` | Does not treat a known non-generative Chromium echo response as a successful Nano answer | Implemented; mocked unit test exists |
| Knowledge Vault grounding | `buildGroundedPrompt` | Adds selected Vault material to prompts and states when no Vault sources are attached | Implemented; unit test exists |
| Capability diagnostics | `detectOnDeviceCapability` | Reports browser API presence, platform category, availability and diagnostic explanation | Implemented; mocked platform tests exist |
| Error handling | `classifyHybridError` | Classifies cancellation, offline state, timeout, App Check and quota errors; redacts sensitive query parameters | Implemented; unit test exists |
| Build, typecheck and automated tests | `.github/workflows/janus-verification.yml` | Runs the repository's existing checks on pushes, pull requests and manual dispatch | Workflow added; result must be checked after a run |
| Gemini Nano physical-device end-to-end verification | Verifiable with supported Chrome Desktop (v139+), eligible hardware/OS, a downloaded and ready model, and a fresh offline request in `ONLY_ON_DEVICE` mode | Confirms genuine local generation when the actual Firebase AI Logic SDK response reports `InferenceSource.ON_DEVICE` | **Verifiable under these conditions; this report does not include a captured runtime result** |

## Automated checks

The GitHub Actions workflow runs these commands:

1. `npm install --no-audit --no-fund`
2. `npm run lint` — TypeScript check (`tsc --noEmit`)
3. `npm test` — Vitest automated test suite
4. `npm run build` — Vite production build

The workflow also uploads the `dist/` production build as a short-lived artifact.

**Important:** This report does not claim these checks passed merely because the workflow file exists. Open the repository's **Actions** tab and inspect the latest run. Record the actual run URL, commit, conclusion and test count before using a green-check screenshot in a presentation.

## Device and offline verification boundaries

- Offline access to previously saved Knowledge Vault material demonstrates local persistence/read access. It does not, by itself, demonstrate offline AI generation.
- A mocked test that supplies `InferenceSource.ON_DEVICE` verifies application mapping logic. It does not run Gemini Nano.
- A real Nano proof requires a supported device/browser with the model available, a request made in **Only On-Device** mode while disconnected from the internet, a newly generated response, and the actual SDK result reporting `InferenceSource.ON_DEVICE`.
- For the Web Prompt API path, use supported Chrome Desktop with Gemini Nano available. Android mobile Chrome is not evidence of support for this web on-device path.
- Do not describe cloud inference, saved offline material, mocks, or GitHub Actions as proof of physical-device Nano execution.

## Evidence to capture for the hackathon

- GitHub Actions run page showing the commit and actual job conclusion.
- Test output showing the actual number of passing/failing tests.
- Repository links to the hybrid inference implementation and test file.
- Screen recording of saving and reopening a Knowledge Vault item with the device in airplane mode.
- Screen recording of cloud inference only when it succeeds; identify it as cloud inference.
- Settings diagnostics showing the actual platform and model availability.
- When the procedure is performed on supported hardware, capture the offline Only On-Device request and its actual `ON_DEVICE` source.

## Current conclusion

JANUS AI contains a hybrid inference implementation, explicit routing policies, source-aware result handling, Knowledge Vault prompt grounding, capability diagnostics and automated unit tests. The new CI workflow provides repeatable repository checks.

**Gemini Nano runtime verification is verifiable under the conditions listed above.** This report does not include a captured physical-device runtime result; attach the browser/device details and actual `InferenceSource.ON_DEVICE` evidence when the procedure is performed.

# JANUS AI — Implementation Roadmap

## Phase 1: Core Foundation (Current Deliverable)
- [x] **Firebase Service Architecture**: Environment-driven Firebase App, Auth, Firestore, and App Check initialization (`src/services/firebase/config.ts`, `app.ts`, `errorHandler.ts`).
- [x] **Firebase AI Logic Hybrid Inference Layer**: Official `firebase/ai` integration with `InferenceMode` (`PREFER_ON_DEVICE`, `PREFER_IN_CLOUD`, `ONLY_ON_DEVICE`, `ONLY_IN_CLOUD`), `onDeviceParams`, `inCloudParams`, `initializeDeviceModel()`, and verified `response.inferenceSource` inspection (`src/services/firebase/hybridAi.ts`).
- [x] **Security Blueprint & Hardened Rules**: `firebase-blueprint.json`, `security_spec.md`, and ESLint-verified `firestore.rules` with strict user isolation.
- [x] **5 Core Workspaces**:
  - Dashboard (welcome, collection metrics, recent activity, learning progress, live inference status, quick actions)
  - Knowledge Vault (create/edit/delete, category & tag filtering, search, empty & loading states)
  - AI Assistant (source grounding selector, conversation history, inference mode control, verified route indicator)
  - Learning Studio (AI summaries, simple explanations, interactive flashcards, interactive quizzes, progress tracking)
  - Settings & Diagnostics (Firebase config checker, App Check status, Chrome on-device capability probe & model download trigger, inference policy)
- [x] **Automated Test Suite**: Vitest unit & security invariant tests covering hybrid inference routing/error mapping, config validation, and payload sanitization.

## Phase 2: Live Firebase Project & Device Verification
- [ ] Provision Firebase Web App credentials in `.env.local` (or `firebase-applet-config.json`), enable **Firebase AI Logic** API (`firebaseai.googleapis.com`), and deploy `firestore.rules`.
- [ ] Configure **Firebase App Check** with a reCAPTCHA Enterprise site key in Firebase Console and enable enforcement for Firestore and Firebase AI Logic.
- [ ] Execute live end-to-end verification in Chrome Desktop (with Prompt API / Gemini Nano enabled) to capture verified `ON_DEVICE` execution alongside `IN_CLOUD` fallback and offline `ONLY_ON_DEVICE` runs.

## Phase 3: Local-First Sync & Multimodal Capture
- [ ] Enable Firestore persistent local cache (`persistentLocalCache` / `persistentMultipleTabManager`) with explicit sync status indicators once verified across offline/online transitions.
- [ ] Add image and PDF knowledge capture with on-device / cloud multimodal content parts supported by `firebase/ai`.
- [ ] Add streaming response rendering (`generateContentStream`) while preserving final `inferenceSource` verification.

## Phase 4: Adaptive Learning & Mastery Engine
- [ ] Implement spaced-repetition scheduling (`nextReviewAt`, ease intervals) stored in `studySets` and `materials`.
- [ ] Add semantic local indexing for instant Vault retrieval before prompt grounding.

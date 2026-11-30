# JANUS AI — Hackathon Submission & Demo Guide

**Tagline:** *Your knowledge. Your intelligence. Always within reach.*  
**Authoritative Firebase Project:** `janus-ai-9421d`  
**Target Production Hosting URL:** `https://janus-ai-9421d.firebaseapp.com/`

---

## 1. Product Overview

JANUS AI is a personal knowledge companion and active learning platform engineered around **Firebase AI Logic (`firebase/ai`) hybrid inference**. Rather than hiding where AI executes or simulating offline behavior, JANUS AI exposes verifiable execution provenance (`InferenceSource.ON_DEVICE` vs `InferenceSource.IN_CLOUD`) across every workspace feature:

1. **Knowledge Vault:** Full CRUD management, category & tag filtering, pinning, citation/source references, saved AI summaries, creation/update timestamps, and inline destructive-action confirmation.
2. **AI Assistant:** Multi-turn conversation threads grounded in selected Knowledge Vault materials with honest source attribution (`Grounded in N Vault source(s)` vs `General model knowledge`), route policy switching (`PREFER_ON_DEVICE`, `PREFER_IN_CLOUD`, `ONLY_ON_DEVICE`, `ONLY_IN_CLOUD`), request cancellation, response regeneration, copy, and one-click saving of AI answers into the Knowledge Vault.
3. **Learning Studio:** Transforms any Knowledge Vault material into **Concise / Detailed Summaries** (with key concepts and save-to-material), **Beginner / Advanced Explanations**, interactive **Flashcards**, **Multiple-Choice Quizzes** (with scoring & retake tracking), and interactive **Learning Plans** with session completion tracking.
4. **Hybrid AI Transparency Dashboard:** Real-time visibility into Firebase AI Logic status, App Check attestation, Firebase Auth, cloud & on-device model readiness, latency, last verified `inferenceSource`, categorized errors, and recovery hints.

---

## 2. Problem & Solution

- **Problem:** Personal study notes and technical references often live separately from AI tools, leaving learners with ungrounded responses, opaque cloud/local routing, and passive reading rather than active recall.
- **Solution:** JANUS AI unifies user-isolated Cloud Firestore persistence (`users/{uid}/materials`, `conversations`, `studySets`) with Firebase AI Logic hybrid inference (`GoogleAIBackend` + optional Chrome Desktop Prompt API `window.LanguageModel`) so users keep full ownership of their notes while verifying exactly how and where inference runs.

---

## 3. Architecture & Firebase AI Logic Hybrid Design

- **Client Stack:** React 19, TypeScript, Vite 8 (with Rolldown chunk splitting & `React.lazy` route loading), Tailwind CSS v4 (Dual Dark & Light themes).
- **Firebase Initialization (`src/services/firebase/app.ts`):**
  - Connects to the `(default)` Firestore database.
  - Configures Google OAuth (`GoogleAuthProvider`).
  - Initializes Firebase App Check with `ReCaptchaEnterpriseProvider` (or `ReCaptchaV3Provider`) and supports explicit debug mode via `VITE_FIREBASE_APPCHECK_DEBUG=true` without ever hardcoding or logging tokens.
- **Hybrid AI Service (`src/services/firebase/hybridAi.ts`):**
  - Uses `getAI(app, { backend: new GoogleAIBackend(), useLimitedUseAppCheckTokens })` and `getGenerativeModel()`.
  - Supports `InferenceMode`: `PREFER_ON_DEVICE`, `PREFER_IN_CLOUD`, `ONLY_ON_DEVICE`, and `ONLY_IN_CLOUD`.
  - Guards `ONLY_ON_DEVICE` when `window.LanguageModel` is unavailable so it never silently falls back to cloud.
  - Implements request timeouts (`35s`), `AbortSignal` cancellation, bounded retry (`maxRetries: 1` for transient `429`/`503`/fetch errors only), and categorized error recovery hints.
- **Security Rules (`firestore.rules`):**
  - Default deny-all fallback (`allow read, write: if false`).
  - Strict owner isolation (`request.auth.uid == userId && request.auth.token.email_verified == true`), bounded field lengths, immutable field checks, and `affectedKeys().hasOnly(...)` update guards.

---

## 4. Known Constraints & Honest Platform Boundaries

1. **Web vs. Android Chrome On-Device Inference:** The Firebase AI Logic Web SDK only executes on-device inference on **Chrome Desktop (v139+)** where the Web Prompt API (`window.LanguageModel`) and Gemini Nano weights are available. **Android Chrome** does not support the Web Prompt API and transparently routes via Cloud Inference in `PREFER_ON_DEVICE` mode (or reports `Model Unavailable` in `ONLY_ON_DEVICE` mode). Native Android on-device inference requires the Android native Firebase AI Logic SDK with AICore.
2. **reCAPTCHA Enterprise Domain Restriction:** Production `ReCaptchaEnterpriseProvider` keys reject token minting on non-allowlisted origins (`http://localhost:3000` or AI Studio preview origins) with `appCheck/recaptcha-error`. Deploying to the allowlisted Hosting origin (`https://janus-ai-9421d.firebaseapp.com/`) or enabling `VITE_FIREBASE_APPCHECK_DEBUG=true` with a registered Firebase App Check debug token resolves this cleanly.

---

## 5. Three-Minute Live Demo Script

1. **0:00 – 0:35 | Overview & Dual Theme (`Dashboard`):**
   - Introduce JANUS AI ("Your knowledge. Your intelligence. Always within reach.").
   - Toggle Dark/Light theme in the sidebar and show the workspace overview metrics and real-time Hybrid AI status card.
2. **0:35 – 1:15 | Knowledge Capture (`Knowledge Vault`):**
   - Click **New Material**, add a technical note with a source citation, tags, and pin it to the top.
   - Demonstrate search, category/tag filtering, mastery status tracking, and expanded view with timestamps.
3. **1:15 – 2:00 | Grounded Q&A & Provenance (`AI Assistant`):**
   - Click **Ask AI** on the saved material so it auto-attaches as a Knowledge Source.
   - Send a question, inspect the verified execution badge (`Cloud Inference` or `On-Device Inference`), latency (`ms`), and source-grounding attribution, then click **Save to Vault**.
4. **2:00 – 2:40 | Active Mastery (`Learning Studio`):**
   - Switch to **Learning Studio**, generate a **Concise Summary** (or **Learning Plan** / **Quiz**), check off a study session or complete a quiz to show persistent scoring.
5. **2:40 – 3:00 | Architecture Proof (`Settings & Transparency Dashboard`):**
   - Open **Settings** to display live App Check attestation, Firestore connectivity, policy switching (`PREFER_ON_DEVICE` vs `ONLY_IN_CLOUD`), and platform compatibility diagnostics.

---

## 6. Deployment Checklist (Owner Action)

From an authenticated developer terminal:

```bash
npm run build
firebase login
firebase use janus-ai-9421d
firebase deploy --only hosting,firestore:rules
```

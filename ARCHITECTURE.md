# JANUS AI — Architecture Document

## 1. Executive Summary
JANUS AI is a local-first knowledge companion built for the `#BuildHybridAI 2026` hackathon. It combines **Firebase AI Logic** (`firebase/ai`), **Firebase Authentication**, **Cloud Firestore**, and **Firebase App Check** into a single cohesive React + TypeScript workspace where users capture knowledge materials, ask source-grounded questions, and generate active learning artifacts (summaries, intuitive explanations, flashcards, and quizzes).

Unlike standard cloud-only wrappers, JANUS AI routes generative inference through the official Firebase AI Logic **Hybrid Inference** API (`InferenceMode` + `ChromeAdapter` / `GoogleAIBackend`) and reports only the **verified** execution path returned by the SDK (`response.inferenceSource`), distinguishing `On-Device`, `Cloud`, `Unavailable`, and `Failed` states truthfully.

---

## 2. System Topology

```text
+-----------------------------------------------------------------------+
|                         JANUS AI Web Client                           |
|  React 19 + TypeScript + Tailwind CSS v4 (Midnight Obsidian Theme)    |
|                                                                       |
|  +---------------+  +----------------+  +--------------------------+  |
|  |   Dashboard   |  | Knowledge Vault|  | AI Assistant &           |  |
|  |   Overview    |  | CRUD & Search  |  | Learning Studio          |  |
|  +-------+-------+  +--------+-------+  +------------+-------------+  |
|          |                   |                       |                |
|          +-------------------+-----------------------+                |
|                              |                                        |
|                +-------------v--------------+                         |
|                |   Firebase Service Layer   |                         |
|                |  src/services/firebase/    |                         |
|                +--+----------+-----------+--+                         |
|                   |          |           |                            |
|     +-------------+    +-----v-----+     +-------------+              |
|     | App Check   |    | Auth &    |     | Firebase AI |              |
|     | Attestation |    | Firestore |     | Logic       |              |
|     +------+------+    +-----+-----+     +------+------+              |
+------------|-----------------|------------------|---------------------+
             |                 |                  |
             v                 v                  +--> [Local Browser]
   reCAPTCHA Enterprise   Cloud Firestore         |    Chrome LanguageModel
   / v3 Token Exchange    (/users/{uid}/...)      |    (Gemini Nano)
                                                  |
                                                  +--> [Cloud Fallback]
                                                       GoogleAIBackend
                                                       (Gemini Models)
```

---

## 3. Hybrid AI Inference Architecture (`src/services/firebase/hybridAi.ts`)

JANUS AI never calls `@google/genai` directly and never fabricates local or cloud execution. All prompts pass through `firebase/ai`:

1. **Initialization**:
   - `getAI(app, { backend: new GoogleAIBackend(), useLimitedUseAppCheckTokens })`
   - `getGenerativeModel(ai, { mode, onDeviceParams, inCloudParams })`
2. **Supported `InferenceMode` Policies**:
   - `InferenceMode.PREFER_ON_DEVICE`: Attempts Chrome's built-in on-device model first via `ChromeAdapter`. Automatically falls back to `inCloudParams` if the local model is unavailable, downloading, or incompatible with the request.
   - `InferenceMode.PREFER_IN_CLOUD`: Routes to cloud Gemini models when online; falls back to on-device only on network/API fallback conditions.
   - `InferenceMode.ONLY_ON_DEVICE`: Enforces strict local execution. Throws `AIError` (`unsupported` / `api-not-enabled`) if on-device capability is unavailable—never silently falls back to cloud.
   - `InferenceMode.ONLY_IN_CLOUD`: Enforces cloud execution without invoking local adapters.
3. **Truthful Route Reporting**:
   - After `generateContent()` resolves, JANUS AI reads `result.response.inferenceSource`:
     - `InferenceSource.ON_DEVICE` (`"on_device"`) -> displays **On-Device Inference**
     - `InferenceSource.IN_CLOUD` (`"in_cloud"`) -> displays **Cloud Inference**
   - When configuration is incomplete, the device is offline with no on-device model, or the SDK throws `AIErrorCode.UNSUPPORTED` / `AIErrorCode.API_NOT_ENABLED`, the UI displays **Model Unavailable** with actionable diagnostics.
   - When a request errors at runtime (network, quota, App Check rejection, invalid response), the UI displays **Request Failed** with the exact error code and message.
4. **On-Device Model Initialization**:
   - Exposes `model.initializeDeviceModel(onDownloadProgress)` strictly behind an explicit user click gesture in Settings / Hybrid Diagnostics, conforming to Chrome Prompt API activation rules, and pre-checks `LanguageModel` availability so unsupported browsers never report false-positive initialization.

---

## 3.1 Platform Compatibility: Web Hybrid vs. Android Native Hybrid

| Capability | JANUS AI Web App (`firebase/ai` JS SDK v13.4.0) | Native Android App (`firebase-ai` Android SDK) |
| :--- | :--- | :--- |
| **On-Device Engine** | Chrome Built-in AI Prompt API (`window.LanguageModel` / Gemini Nano) | Google Play Services **AICore** / ML Kit GenAI Prompt API (Gemini Nano) |
| **Desktop Chrome (v139+)** | Supported on eligible hardware/OS once Gemini Nano is downloaded | N/A |
| **Android Chrome / Mobile Web** | **Not Supported** — `window.LanguageModel` is unavailable on Android Chrome. Requests in `PREFER_ON_DEVICE` fall back to Cloud; `ONLY_ON_DEVICE` reports `Model Unavailable`. | **Supported** on AICore-capable Android devices (e.g., Pixel 9 series) only inside a native Android binary |
| **Offline Execution** | Only when Chrome Desktop on-device weights are already downloaded (`availability === "available"`) | Only on AICore-capable native Android builds |

---

## 4. Security & Data Isolation Architecture

### 4.1 Firebase App Check (`src/services/firebase/app.ts`)
- Activates `initializeAppCheck(app, { provider, isTokenAutoRefreshEnabled: true })` using `ReCaptchaEnterpriseProvider` (default) or `ReCaptchaV3Provider` configured via `VITE_FIREBASE_APPCHECK_SITE_KEY`.
- Supports `self.FIREBASE_APPCHECK_DEBUG_TOKEN` strictly in local development when `VITE_FIREBASE_APPCHECK_DEBUG="true"`.
- Allows `useLimitedUseAppCheckTokens` on `getAI()` for replay-protected AI endpoints when configured.

### 4.2 Cloud Firestore Data Model (`firebase-blueprint.json`)
All user data is strictly partitioned under `/users/{userId}`:
- `/users/{userId}` (`UserProfile`)
- `/users/{userId}/materials/{materialId}` (`KnowledgeMaterial`)
- `/users/{userId}/conversations/{conversationId}` (`Conversation`)
- `/users/{userId}/conversations/{conversationId}/messages/{messageId}` (`ChatMessage`)
- `/users/{userId}/studySets/{studySetId}` (`StudySet`)

### 4.3 Hardened Firestore Rules (`firestore.rules`)
- Default-deny catch-all (`match /{document=**} { allow read, write: if false; }`).
- Verified user gate (`request.auth != null && request.auth.uid == userId && request.auth.token.email_verified == true`) on all mutations.
- Strict schema validation blueprints (`isValidUserProfile`, `isValidMaterial`, `isValidConversation`, `isValidChatMessage`, `isValidStudySet`) checking exact keys (`hasAll` + `hasOnly`), types, regex IDs (`^[a-zA-Z0-9_-]+$`), string/array bounds, and server timestamps (`request.time`).
- Relational `exists()` Master Gate checks preventing orphaned messages or study sets.
- Action-based `affectedKeys().hasOnly(...)` update constraints.
- Audited with `@firebase/eslint-plugin-security-rules`.

### 4.4 Client Payload Validation & Error Handling
- `src/services/firebase/validation.ts` enforces payload truncation and field sanitization matching `firebase-blueprint.json` constraints prior to any Firestore write.
- `src/services/firebase/errorHandler.ts` wraps every Firestore operation and `onSnapshot` error listener with structured `FirestoreErrorInfo` JSON diagnostics (`operationType`, `path`, `authInfo`).

---

## 5. Required Environment Configuration

See `.env.example`:
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_FIRESTORE_DATABASE_ID` (optional, defaults to `(default)`)
- `VITE_FIREBASE_APPCHECK_SITE_KEY`
- `VITE_FIREBASE_APPCHECK_PROVIDER` (`recaptcha-enterprise` or `recaptcha-v3`)
- `VITE_FIREBASE_AI_CLOUD_MODEL` (optional, defaults to `gemini-2.5-flash`)

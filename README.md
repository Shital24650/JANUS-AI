<div align="center">

# JANUS AI

### Your knowledge. Your intelligence. Always within reach.

**A local-first knowledge workspace with transparent hybrid AI inference, grounded learning workflows, and Firebase-powered data services.**

[![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Firebase](https://img.shields.io/badge/Firebase-AI%20Logic-FFCA28?logo=firebase&logoColor=111111)](https://firebase.google.com/docs/ai-logic)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![License](https://img.shields.io/badge/License-See%20repository-lightgrey)](#license)

[**Launch JANUS AI**](https://janus-ai-9421d.firebaseapp.com/) · [**Source Code**](https://github.com/Shital24650/JANUS-AI) · [**GitHub Actions**](https://github.com/Shital24650/JANUS-AI/actions) · [**Architecture**](ARCHITECTURE.md)

</div>

---

## 1. Project Overview

JANUS AI is a personal knowledge and active-learning workspace designed to bring a user's learning materials, AI assistance, and study workflows together in one application.

The project addresses a practical gap in conventional AI experiences: useful information is often scattered across documents and notes, AI answers may lack personal context, and users may not know whether a response was generated locally or by a cloud model.

JANUS AI combines:

- A **Knowledge Vault** for capturing and organizing personal learning materials.
- An **AI Assistant** that can use selected Vault materials as prompt context.
- A **Learning Studio** for turning materials into summaries, explanations, flashcards, quizzes, and learning plans.
- A **hybrid inference service** built with the official Firebase AI Logic Web SDK.
- **Inference provenance and diagnostics** that report the execution source returned by the SDK instead of assuming where a response ran.
- Firebase services for authentication, user-scoped data persistence, and application attestation.

The application is designed around transparency: an unavailable on-device model should be reported as unavailable, and an SDK response without a recognized inference source should not be presented as verified local or cloud execution.

**Live application:** https://janus-ai-9421d.firebaseapp.com/

## 2. Problem Statement

Knowledge workers and learners commonly face several connected problems:

1. **Fragmented knowledge:** Notes, references, and study material are stored in different places.
2. **Weak context in AI conversations:** Generic prompts do not automatically reflect a user's own saved material.
3. **Passive learning:** Reading and asking questions do not always translate into structured revision or active recall.
4. **Opaque AI execution:** Many interfaces do not make it clear whether inference happened on-device or in the cloud.
5. **Connectivity and availability constraints:** Cloud-dependent workflows may be unavailable when connectivity, quotas, or service access are limited.

## 3. Proposed Solution

JANUS AI provides a unified workflow:

1. Capture and organize material in the Knowledge Vault.
2. Select relevant saved sources when asking the AI Assistant a question.
3. Generate structured learning resources from saved material.
4. Choose an inference policy that expresses the preferred execution path.
5. Inspect diagnostics and the inference source reported by Firebase AI Logic.
6. Access previously saved material where the application's persistence and current browser state permit it.

The product is designed to support both on-device and cloud inference through Firebase AI Logic hybrid inference. Availability of the on-device path depends on a supported browser, operating system, device capability, and a ready local model.

## 4. Product Capabilities

### 4.1 Dashboard

A central workspace for navigating the product and viewing learning activity, collection information, and AI-related status.

### 4.2 Knowledge Vault

A personal library for capturing and managing learning material.

Capabilities implemented in the project include:

- Create, view, edit, and delete materials.
- Organize content with categories and tags.
- Search and filter saved material.
- Pin important items.
- Keep source references and material metadata.
- Reuse saved content as context for AI-assisted learning.

### 4.3 AI Assistant

A conversational interface connected to the hybrid inference service.

Key capabilities include:

- Ask questions using selected Knowledge Vault sources.
- Build grounded prompts from attached material.
- Switch between the available inference policies.
- Display execution status and source attribution returned by the SDK.
- Handle unavailable models and failed requests explicitly.
- Support request cancellation and response regeneration.
- Save useful AI output back into the knowledge workflow.

Grounding indicates that Vault material was included in the prompt; it should not be interpreted as a guarantee that every generated statement is factually correct.

### 4.4 Learning Studio

A set of learning workflows that transform saved material into study resources:

- Concise and detailed summaries.
- Beginner-friendly and advanced explanations.
- Flashcards for active recall.
- Multiple-choice quizzes with scoring.
- Learning plans and session progress.

Generated learning content should be reviewed by the learner before being treated as authoritative.

### 4.5 Hybrid AI Diagnostics

The Settings and diagnostics experience exposes information relevant to troubleshooting the hybrid runtime, including:

- Browser and platform capability checks.
- On-device Prompt API availability.
- Device model initialization state and download progress where supported.
- Network status.
- Selected inference policy.
- Last reported inference source and request status.
- Categorized errors and recovery guidance.

## 5. Hybrid AI Architecture

JANUS AI uses Firebase AI Logic from the Firebase Web SDK. The hybrid service is implemented in:

`src/services/firebase/hybridAi.ts`

The application configures the SDK with `GoogleAIBackend`, creates a generative model with the selected `InferenceMode`, and reads `response.inferenceSource` after generation.

### 5.1 High-Level Architecture

```mermaid
flowchart TD
    USER[User] --> APP[JANUS AI React Web App]
    APP --> VAULT[Knowledge Vault]
    APP --> ASSISTANT[AI Assistant]
    VAULT --> CONTEXT[Grounded Prompt Builder]
    ASSISTANT --> CONTEXT
    CONTEXT --> POLICY[Inference Policy Selector]
    POLICY --> SDK[Firebase AI Logic Web SDK]
    SDK --> LOCAL[On-device path<br/>Chrome built-in AI / Gemini Nano]
    SDK --> CLOUD[Cloud path<br/>Firebase AI Logic backend]
    LOCAL --> SOURCE[SDK inferenceSource]
    CLOUD --> SOURCE
    SOURCE --> MAPPER[Result Mapping and Validation]
    MAPPER --> DIAGNOSTICS[Status and Diagnostics]
    DIAGNOSTICS --> APP
    APP <--> FIRESTORE[Cloud Firestore]
    APP --> AUTH[Firebase Authentication]
    APP --> APPCHECK[Firebase App Check]
```

The diagram describes the implemented application architecture and available execution paths. It does not imply that both paths have been successfully exercised on every device.

### 5.2 Inference Policies

The application exposes the four Firebase AI Logic hybrid inference policies:

| Policy | Intended behavior |
|---|---|
| `PREFER_ON_DEVICE` | Prefer local inference when the supported local model is available; allow the SDK's configured cloud path when appropriate. |
| `PREFER_IN_CLOUD` | Prefer cloud inference, with the SDK's configured hybrid behavior. |
| `ONLY_ON_DEVICE` | Require local inference. The application performs a capability pre-check and reports unavailable when the local path cannot run. |
| `ONLY_IN_CLOUD` | Require cloud inference rather than using the local model path. |

The exact runtime route is not inferred from the selected policy. It is mapped from the SDK's returned inference source.

### 5.3 Inference Provenance

The result mapper handles the Firebase AI Logic SDK source values:

- `InferenceSource.ON_DEVICE` → on-device result.
- `InferenceSource.IN_CLOUD` → cloud result.
- Missing or unrecognized source → failed/invalid result rather than an assumed route.

The implementation also rejects a known non-generative Chromium echo/stub response rather than treating it as a genuine Gemini Nano answer.

Relevant implementation:
- [Hybrid inference service](src/services/firebase/hybridAi.ts)
- [Hybrid inference tests](src/services/firebase/__tests__/hybridAi.test.ts)

### 5.4 Platform Compatibility and Verification Boundary

The web on-device path depends on browser and device support. The Firebase AI Logic Web SDK's Gemini Nano path is intended for supported desktop Chrome environments where the built-in Prompt API is available and the local model is ready.

**Important platform distinction:**

- Android Chrome is not equivalent to supported desktop Chrome for the web Prompt API path.
- A native Android application using the native Firebase AI Logic SDK and Android AICore is a separate implementation path; it is not supplied merely by opening this React web app on Android.
- The model may require an initial download before local inference is available.
- Offline access to previously saved Vault material is not the same as offline AI generation.

**Gemini Nano verification status:** The end-to-end verification is **verifiable under the stated conditions**: supported desktop Chrome (v139+), eligible hardware/OS, Gemini Nano downloaded and ready, and a fresh request made offline in `ONLY_ON_DEVICE` mode. The run must capture the actual Firebase AI Logic SDK result reporting `InferenceSource.ON_DEVICE`. The repository's mocked tests verify application routing and source-mapping logic; they are not themselves a physical-device Nano execution record. Record the device/browser details and runtime evidence when that procedure is performed.

This distinction is intentional and is maintained so that the project's technical claims remain auditable.

## 6. Technology Stack

| Layer | Technology |
|---|---|
| UI framework | React 19 |
| Language | TypeScript |
| Build tooling | Vite |
| Styling | Tailwind CSS |
| Motion and interaction | Motion |
| Icons | Lucide React |
| AI integration | Firebase AI Logic Web SDK (`firebase/ai`) |
| Hybrid backend configuration | `GoogleAIBackend` and Firebase AI Logic `InferenceMode` |
| Authentication | Firebase Authentication |
| Data persistence | Cloud Firestore |
| Application attestation | Firebase App Check |
| Unit testing | Vitest |
| Static type checking | TypeScript compiler |
| CI | GitHub Actions |
| Hosting | Firebase Hosting |

## 7. Security and Data Protection Design

Security controls are implemented across the Firebase service layer and Firestore rules.

### Firebase App Check

The application supports App Check initialization with a configured reCAPTCHA provider. App Check helps distinguish requests from authorized application instances; it does not replace authentication or authorization.

### User-scoped Firestore access

The Firestore data model is organized under user-specific paths. Security rules apply authentication and ownership checks, validate expected document fields, and use a default-deny fallback.

### Client-side validation

The Firebase service layer includes payload validation and bounded values before writes are sent to Firestore.

### Secret handling

Firebase web configuration is supplied through environment variables. Do not commit real credentials, private keys, access tokens, or debug tokens. Firebase web API keys are client configuration values, but security must rely on properly configured Firebase rules and App Check—not on hiding a browser API key.

Relevant files:
- [Firestore security rules](firestore.rules)
- [Firebase environment template](.env.example)
- [Firebase service layer](src/services/firebase/)
- [Security summary](walkthrough.md)
- [Architecture documentation](ARCHITECTURE.md)

## 8. Repository Structure

```text
JANUS-AI/
├── .github/
│   └── workflows/
│       ├── firebase-hosting.yml
│       └── janus-verification.yml
├── docs/
│   └── VERIFICATION_REPORT.md
├── src/
│   ├── components/
│   ├── context/
│   ├── services/
│   │   └── firebase/
│   │       └── __tests__/
│   └── ...
├── .env.example
├── ARCHITECTURE.md
├── HACKATHON_SUBMISSION.md
├── ROADMAP.md
├── firebase.json
├── firebase-blueprint.json
├── firestore.rules
├── package.json
├── bun.lock
└── README.md
```

## 9. Local Development

### Prerequisites

- Node.js compatible with the project's Vite toolchain.
- Bun (recommended because the repository includes `bun.lock`), or npm.
- A Firebase project with the required web application configuration.
- Firebase services enabled and configured for the features being tested.

### 9.1 Clone the repository

```bash
git clone https://github.com/Shital24650/JANUS-AI.git
cd JANUS-AI
```

### 9.2 Install dependencies

Using Bun:

```bash
bun install
```

Alternatively, using npm:

```bash
npm install
```

### 9.3 Configure environment variables

Copy `.env.example` to `.env.local` and fill in the values from your Firebase project settings.

Required core Firebase Web App variables:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_APPCHECK_SITE_KEY`

Optional configuration:

- `VITE_FIREBASE_FIRESTORE_DATABASE_ID`
- `VITE_FIREBASE_APPCHECK_PROVIDER`
- `VITE_FIREBASE_APPCHECK_DEBUG` (local development only; debug tokens must be registered in Firebase Console)
- `VITE_FIREBASE_AI_CLOUD_MODEL`

See [.env.example](.env.example) for the complete template and comments. Never commit `.env.local`.

### 9.4 Start the development server

```bash
bun run dev
```

Or:

```bash
npm run dev
```

Vite is configured to serve the application on port `3000`.

### 9.5 Available scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create the production build |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run TypeScript checks (`tsc --noEmit`) |
| `npm test` | Run the Vitest test suite |

## 10. Automated Verification and Continuous Integration

The repository includes a GitHub Actions workflow:

[`.github/workflows/janus-verification.yml`](.github/workflows/janus-verification.yml)

It is configured to run for pushes to `main`, pull requests targeting `main`, and manual dispatch.

The workflow performs:

1. Repository checkout.
2. Node.js setup.
3. Dependency installation.
4. TypeScript validation.
5. Vitest automated tests.
6. Production build.
7. Upload of the generated `dist/` directory as a workflow artifact.

**A workflow definition is not itself a passing test result.** Use the [Actions page](https://github.com/Shital24650/JANUS-AI/actions) to inspect the actual run conclusion, commit SHA, logs, and test output. Do not report a check as passing until the corresponding run has completed successfully.

### Existing hybrid test coverage

The hybrid test suite includes controlled tests for:

- Firebase configuration failure handling.
- Request cancellation.
- Mapping mocked on-device and cloud inference source values.
- Rejecting known Chromium echo/stub output.
- Rejecting a missing inference source.
- Distinguishing unavailable model states from failed requests.
- Error classification for offline, quota, and App Check cases.
- Knowledge Vault grounding prompt behavior.
- Browser capability detection and model initialization preconditions.

These are application-level automated tests. They do not replace a live end-to-end Nano test on supported hardware.

See the [Verification Report](docs/VERIFICATION_REPORT.md) for the evidence matrix and verification boundaries.

## 11. Deployment

The production application is hosted on Firebase Hosting:

https://janus-ai-9421d.firebaseapp.com/

For an authorized project maintainer with Firebase CLI access and a correctly configured environment:

```bash
npm run build
firebase login
firebase use janus-ai-9421d
firebase deploy --only hosting
```

Firestore rules should be reviewed and deployed deliberately when rules change:

```bash
firebase deploy --only firestore:rules
```

Do not deploy from an environment that lacks the correct project credentials or environment configuration.

## 12. Known Constraints and Future Work

The following items should be treated as engineering constraints or roadmap work, not as already completed features:

- Perform and document the verifiable physical-device Gemini Nano end-to-end procedure on supported desktop Chrome hardware, capturing the actual `ON_DEVICE` result.
- Capture a real offline `ONLY_ON_DEVICE` generation with the SDK reporting `ON_DEVICE`.
- Continue validating browser compatibility and model availability behavior.
- Expand automated integration coverage beyond mocked SDK responses.
- Evaluate Firestore persistent local cache and synchronization behavior before making broader offline-data guarantees.
- Continue accessibility, performance, and security testing as the application evolves.

See [ROADMAP.md](ROADMAP.md) for planned development work.

## 13. Project Documentation

| Document | Description |
|---|---|
| [Architecture](ARCHITECTURE.md) | System topology, hybrid inference design, Firebase services, security model, and platform compatibility |
| [Verification Report](docs/VERIFICATION_REPORT.md) | Evidence matrix, automated checks, and explicit runtime verification boundaries |
| [Hackathon Submission](HACKATHON_SUBMISSION.md) | Product and submission-oriented technical overview |
| [Roadmap](ROADMAP.md) | Implemented foundation and planned engineering phases |
| [Security Summary](walkthrough.md) | Reviewed security controls and resolved issues |
| [Environment Template](.env.example) | Required and optional local configuration |

## 14. Acknowledgements

JANUS AI is built on the Firebase platform and the open web ecosystem. It uses Firebase AI Logic to integrate model inference with application-level routing, and React and TypeScript to deliver the user workspace.

## 15. License

No open-source license is declared in this repository at the time of writing. Unless a license is added, the default copyright rules apply; reuse and redistribution are not automatically granted.

---

<div align="center">

**JANUS AI**  
*Your knowledge. Your intelligence. Always within reach.*

[Launch Application](https://janus-ai-9421d.firebaseapp.com/) · [Explore the Repository](https://github.com/Shital24650/JANUS-AI) · [View Verification Runs](https://github.com/Shital24650/JANUS-AI/actions)

</div>

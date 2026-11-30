# Security Summary

**Reviewed Files**: 9 (`src/services/firebase/app.ts`, `src/services/firebase/hybridAi.ts`, `src/services/firebase/config.ts`, `src/services/firebase/vaultService.ts`, `src/services/firebase/validation.ts`, `src/services/firebase/errorHandler.ts`, `firestore.rules`, `.env.example`, `package.json`)
**Issues Resolved**: 3

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Strict Local-Only Mode Enforcement | `src/services/firebase/hybridAi.ts` | 301 | In `@firebase/ai@3.1.0`, when `window.LanguageModel` is absent (e.g., Android Chrome), `chromeAdapterFactory` returns `undefined` and `callCloudOrDevice()` falls back to cloud even when `mode` is `ONLY_ON_DEVICE`. | Medium | Fixed | Added a preflight `detectOnDeviceCapability()` gate for `only_on_device` so requests return `routeStatus: 'unavailable'` locally without leaking data to cloud endpoints. |
| StudySet Array Element Bounds | `firestore.rules` | 122 | `isValidStudySet` checked `flashcards[0] is map` and `quizQuestions[0] is map` without constraining inner keys or string lengths. | Low | Fixed | Added strict `keys().hasOnly(...)` and string `.size()` bounds on `flashcards[0]` and `quizQuestions[0]`. |
| Unused Direct Gemini Dependency | `package.json` | 16 | Template `@google/genai` dependency remained listed in `package.json` despite all AI calls routing through `firebase/ai`. | Low | Fixed | Removed unused `@google/genai` entry from `package.json` so only `firebase` (`firebase/ai`) is declared. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Firebase Credentials & Secrets | `src/services/firebase/config.ts`, `.env.example` | All Firebase Web config values are read from `VITE_FIREBASE_*` environment variables with placeholder rejection; zero private keys or hardcoded credentials exist. |
| Firebase App Check | `src/services/firebase/app.ts` | Activates `initializeAppCheck` with `ReCaptchaEnterpriseProvider` or `ReCaptchaV3Provider` before Auth/Firestore/AI usage when `VITE_FIREBASE_APPCHECK_SITE_KEY` is provided, and restricts debug token mode strictly to `import.meta.env.DEV && envConfig.appCheckDebug`. |
| Firestore Isolation & Validation | `firestore.rules` | Default-deny catch-all, strict `/users/{userId}/...` owner isolation, `email_verified == true` write gate, `request.time` timestamp validation, Master Gate parent `exists()` checks, and action-scoped `affectedKeys().hasOnly(...)` rules audited with `@firebase/eslint-plugin-security-rules`. |
| Client Payload Sanitization | `src/services/firebase/validation.ts` | Truncates strings, bounds arrays (`tags <= 8`, `flashcards <= 20`, `quizQuestions <= 15`), and validates Firestore IDs (`^[a-zA-Z0-9_-]+$`) prior to writes. |
| Dependency Security Audit | `package.json`, `bun.lock` | Ran `bun audit`; zero direct app-code vulnerabilities. Transitive `@grpc/grpc-js` advisory inside `@firebase/firestore` affects Node.js gRPC transport rather than browser WebChannel execution. |

---

## PoC Verification

### Unintended Cloud Fallback in `ONLY_ON_DEVICE` Mode on Unsupported Browsers (e.g., Android Chrome)

#### Summary
| Field | Value |
|---|---|
| Issue Type | Policy Enforcement Bypass in Hybrid Inference Wrapper |
| Impact | Medium |
| Affected File | `src/services/firebase/hybridAi.ts:301` |
| Test Scenario | Call `runHybridInference({ prompt: '...', mode: 'only_on_device' })` in an environment where `window.LanguageModel` is undefined (such as Android Chrome). |

#### How It Was Fixed
Added an explicit preflight capability check in `runHybridInference()` when `params.mode === 'only_on_device'`. If `onDeviceApiDetected` is false or availability is `'unavailable'` / `'unsupported-browser'`, execution halts immediately and returns `{ routeStatus: 'unavailable', errorCode: 'only-on-device-unavailable' }` without invoking `model.generateContent()`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `runHybridInference` receives `mode: 'only_on_device'` on Android Chrome. | Enters `only_on_device` preflight guard (`hybridAi.ts:301`). |
| 2 | `detectOnDeviceCapability()` inspects `globalThis.LanguageModel` and `navigator.userAgent`. | Returns `onDeviceApiDetected: false`, `platformCategory: 'android-mobile-web'`. |
| 3 | Guard short-circuits before `createHybridModel` / `model.generateContent()`. | Returns `routeStatus: 'unavailable'`; zero cloud network call is made. |

#### Conclusion
**Fix Verified** — Strict `ONLY_ON_DEVICE` mode can no longer silently fall back to cloud Gemini inference when `window.LanguageModel` is absent.

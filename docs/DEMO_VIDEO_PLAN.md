# JANUS AI — Hackathon Demo Video Plan

**Target duration:** approximately 3 minutes  
**Style:** real app screen recording, concise narration, architecture visual and verifiable repository evidence.

## Story

Problem → Solution → Architecture → Product walkthrough → Offline knowledge access → Engineering verification.

## Timeline and narration

### 0:00–0:25 — Problem

**Show:** A simple title slide and concise problem statement.

**Narration:**  
"Knowledge is scattered across notes and documents. AI assistance can also depend on network access and remote inference. JANUS AI brings personal knowledge into one workspace and is designed to support a hybrid AI experience."

Avoid claiming that all AI inference works offline.

### 0:25–0:45 — Solution

**Show:** JANUS AI title, tagline and the deployed application.

**Narration:**  
"JANUS AI combines a personal Knowledge Vault, AI-assisted learning and configurable inference routing between on-device and cloud execution."

### 0:45–1:15 — Architecture

**Show:** The architecture diagram below.

**Narration:**  
"Materials are saved in the Knowledge Vault. The assistant builds prompts with selected knowledge. Firebase AI Logic applies the selected inference policy. The app reads the SDK's inference source and reports whether a response came from the device or cloud. Only On-Device mode has a guard that reports unavailable when the local model cannot run."

### 1:15–1:55 — Real UI walkthrough

**Show:** Open the deployed app, save a note or material, find it in the Vault, select it as context and ask a question.

**Narration:**  
"Here I save knowledge, retrieve it and use it as context for a question. JANUS AI keeps the source material connected to the learning workflow."

Record only actions that work in the live app. If cloud inference is demonstrated, label it as cloud inference.

### 1:55–2:20 — Offline Knowledge Vault check

**Show:** First save a material while online. Then enable airplane mode, reopen the app if it remains available, and retrieve the saved material.

**Narration:**  
"With connectivity disabled, I can still access this previously saved material. This demonstrates offline access to saved knowledge. It is not a claim that Gemini Nano generated this answer offline."

If the app cannot reopen or the saved item cannot be retrieved in airplane mode, do not include this as a successful result.

### 2:20–2:55 — Repository and verification

**Show:** GitHub Actions latest run, workflow steps, test summary, verification report and relevant source files.

**Narration:**  
"The repository includes automated TypeScript, test and production-build checks. The report separates mocked routing tests and code-level evidence from physical-device verification. Actual Gemini Nano execution remains unverified until tested on supported hardware."

Use the real Actions run and actual conclusion. Do not show a fabricated green result.

### 2:55–3:00 — Closing

**Show:** JANUS AI name, repository and deployed application.

**Narration:**  
"JANUS AI — your knowledge, your intelligence, always within reach."

## Architecture diagram

```mermaid
flowchart TD
    U[User] --> UI[JANUS AI Web App]
    UI --> KV[Knowledge Vault]
    KV --> GP[Grounded Prompt Builder]
    UI --> RP[Inference Policy Selector]
    GP --> RP
    RP --> SDK[Firebase AI Logic SDK]
    SDK --> LOCAL[On-device model path]
    SDK --> CLOUD[Firebase Cloud model path]
    LOCAL --> SRC[SDK inferenceSource]
    CLOUD --> SRC
    SRC --> DIAG[Result mapping and diagnostics]
    DIAG --> UI
    UI --> STORE[Saved knowledge persistence]
```

The diagram represents the intended application architecture. It is not a claim that both inference paths have been physically verified on the demo device.

## Recording checklist

- [ ] Use the deployed app and record real interactions.
- [ ] Hide personal information, account identifiers and secrets.
- [ ] Show a material being saved and retrieved.
- [ ] Perform the airplane-mode test live; call it offline knowledge access.
- [ ] Show cloud results only when the request succeeds and label the route accurately.
- [ ] Open GitHub Actions and show the latest actual run.
- [ ] Show the verification report and source code links.
- [ ] Do not claim Nano runtime success without a real ON_DEVICE response from supported hardware.
- [ ] Keep narration and on-screen claims consistent with the evidence.

## Evidence links

- App: https://janus-ai-9421d.web.app/
- Repository: https://github.com/Shital24650/JANUS-AI
- Actions: https://github.com/Shital24650/JANUS-AI/actions
- Hybrid implementation: https://github.com/Shital24650/JANUS-AI/blob/main/src/services/firebase/hybridAi.ts
- Hybrid tests: https://github.com/Shital24650/JANUS-AI/blob/main/src/services/firebase/__tests__/hybridAi.test.ts
- Verification report: https://github.com/Shital24650/JANUS-AI/blob/main/docs/VERIFICATION_REPORT.md

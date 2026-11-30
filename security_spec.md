# JANUS AI — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Strict User Isolation**: Every collection lives under `/users/{userId}/...`. No unauthenticated or cross-user read, list, create, update, or delete is permitted under any circumstance.
2. **Verified Identity Gate**: Every write requires `request.auth != null && request.auth.uid == userId && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Temporal Integrity**:
   - `uid` / `ownerId` MUST equal `request.auth.uid` on creation and remain immutable on update.
   - `createdAt` MUST equal `request.time` on creation and remain immutable on update.
   - `updatedAt` MUST equal `request.time` on both creation and update.
4. **Master Gate Relational Integrity**:
   - A `ChatMessage` under `/users/{userId}/conversations/{conversationId}/messages/{messageId}` CANNOT be created unless the parent `Conversation` document exists and `conversationId` matches the path parameter.
   - A `StudySet` under `/users/{userId}/studySets/{studySetId}` CANNOT be created unless the referenced `KnowledgeMaterial` exists under `/users/{userId}/materials/{materialId}`.
5. **Path Variable & Payload Bounds**:
   - All path IDs (`userId`, `materialId`, `conversationId`, `messageId`, `studySetId`) must match `^[a-zA-Z0-9_-]+$` and be `<= 128` chars.
   - All strings have explicit `.size()` upper bounds, all arrays have explicit `.size()` upper bounds (no unbounded arrays), and all updates use action-scoped `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Target Path | Attack Vector | Malicious Payload / Condition | Expected Result |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `/users/victim_uid/materials/m1` | Cross-tenant read/list | Authenticated as `attacker_uid` calling `get` or `list` | `PERMISSION_DENIED` |
| 2 | `/users/attacker_uid/materials/m1` | Unverified email write | `email_verified: false` creating material | `PERMISSION_DENIED` |
| 3 | `/users/attacker_uid/materials/m1` | Identity spoofing | `{ ownerId: "victim_uid", ... }` | `PERMISSION_DENIED` |
| 4 | `/users/attacker_uid/materials/m1` | Shadow / ghost field | `{ ..., isAdmin: true }` or `{ ..., shadowField: "x" }` | `PERMISSION_DENIED` |
| 5 | `/users/attacker_uid/materials/m1` | Temporal spoofing | `{ ..., createdAt: pastTimestamp, updatedAt: pastTimestamp }` | `PERMISSION_DENIED` |
| 6 | `/users/attacker_uid/materials/bad..id` | Path ID poisoning | Document ID containing `.` or `/` or `> 128` chars | `PERMISSION_DENIED` |
| 7 | `/users/attacker_uid/materials/m1` | Array flooding (DoW) | `tags: ["a", "b", ..., "i"]` (9 tags, > max 8) | `PERMISSION_DENIED` |
| 8 | `/users/attacker_uid/materials/m1` | Resource poisoning (1MB string) | `content` exceeding `24000` chars or `title` > `160` chars | `PERMISSION_DENIED` |
| 9 | `/users/attacker_uid/materials/m1` | Immutable field mutation | Update modifying `ownerId` or `createdAt` | `PERMISSION_DENIED` |
| 10 | `/users/attacker_uid/conversations/missing/messages/msg1` | Orphaned subcollection write | Creating `ChatMessage` without existing parent `Conversation` | `PERMISSION_DENIED` |
| 11 | `/users/attacker_uid/studySets/s1` | Orphaned material reference | Creating `StudySet` referencing non-existent `materialId` | `PERMISSION_DENIED` |
| 12 | `/users/attacker_uid` | Arbitrary key update | Updating `uid` or `createdAt` on `UserProfile` | `PERMISSION_DENIED` |

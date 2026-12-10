# MineAgain Security Specification (Phase 0 — Payload-First Security TDD)

## 1. Core Data Invariants
1. **Strict PII & Contact Isolation**: Private contact values (`email`, `phone`) and finder secret notes live exclusively in `/reports/{reportId}/privateContact/{docId}` and are readable only by the report owner (`reporterId == request.auth.uid`) or a verified admin.
2. **Blind Private Ownership Verification**: Claimant answers live exclusively in `/claims/{claimId}/privateAnswers/{docId}` and are readable ONLY by the claimant (`claimantId == request.auth.uid`) or a verified admin. Finders are mathematically denied read access.
3. **Zero Unverified Writes & Anti-Spoofing**: Every write requires `request.auth != null && request.auth.token.email_verified == true`. Admin email bootstrap strictly requires `email_verified == true`.
4. **Master Gate & Global Consistency**: Subcollection writes verify parent document ownership via `get()`; claims verify that the referenced `reportId` exists and `finderId` matches the parent report's `reporterId`, and forbid self-claiming (`claimantId != finderId`).
5. **Terminal State Locking**: Once a report reaches `status == 'recovered'` or a claim reaches `status in ['recovered', 'rejected']`, non-admin updates are blocked.
6. **Temporal Integrity & Immutability**: `createdAt` and `updatedAt` must strictly equal `request.time`; `createdAt`, `reporterId`, `claimantId`, `finderId`, and `reportId` are immutable after creation.
7. **Secure List Queries**: No collection allows blanket `isSignedIn()` listing; every `allow list` explicitly evaluates `resource.data`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Assigned Admin Role Injection (`/users/{uid}`)**: Authenticated user tries creating a profile with `{ uid, displayName, language: 'en', role: 'admin', isAdmin: true }`.
2. **Shadow Field Injection on Report (`/reports/{id}`)**: User creates a valid report plus an undeclared ghost field `isVerified: true`.
3. **Identity Spoofing on Report (`/reports/{id}`)**: User `uid_attacker` sets `reporterId: "uid_victim"`.
4. **PII Leak Attempt on Private Contact (`/reports/{id}/privateContact/contact`)**: Non-owner authenticated user tries `get` on another user's private contact doc.
5. **Finder Snooping Private Verification Answers (`/claims/{id}/privateAnswers/ownerAnswers`)**: The finder (`finderId`) tries `get` on the claimant's sealed private answers.
6. **Self-Claiming Attack (`/claims/{id}`)**: Report owner attempts to create a claim where `claimantId == finderId`.
7. **Orphan Claim Injection (`/claims/{id}`)**: Attacker creates a claim referencing non-existent `reportId: "fake_report_999"`.
8. **State Shortcutting / Terminal Unlock (`/claims/{id}`)**: Claimant attempts to update an already `'recovered'` claim back to `'approved'`.
9. **Value Poisoning on Whitelisted Update Key (`/reports/{id}`)**: Owner updates `status` to a 500-char junk string or boolean `true`.
10. **ID Poisoning / Resource Exhaustion (`/reports/{hugeId}`)**: Attacker attempts creating a report with a 300-character invalid document ID containing `$` and spaces.
11. **Timestamp Forgery (`/reports/{id}`)**: Attacker sends a past client timestamp for `createdAt` instead of `request.time`.
12. **Unverified Admin Email Spoof (`/moderationFlags/{id}`)**: Caller with `email: "hamsikasai77@gmail.com"` and `email_verified: false` attempts admin moderation update.

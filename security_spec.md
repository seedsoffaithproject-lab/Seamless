# Security Specification — `seamless` Opt-In Live Cloud Sync

## 1. Data Invariants
1. **Default-Deny Baseline:** Any path not explicitly matched under `/users/{userId}`, `/folders/{folderId}`, or `/projects/{projectId}` is rejected (`allow read, write: if false`).
2. **Verified Identity:** Every read and write requires `request.auth != null` and `request.auth.token.email_verified == true`.
3. **Owner Isolation (`users`):** `/users/{userId}` stores the user's private teammate directory (`teamMembers`). Only `request.auth.uid == userId` may read, create, update, or delete it. No `list` access is granted.
4. **Authorized Project & Folder Access:** Users may read or list a folder/project ONLY if `resource.data.ownerId == request.auth.uid` OR `request.auth.token.email.lower() in resource.data.sharedEmails`.
5. **Tiered Identity Updates:**
   - **Owner** (`existing().ownerId == request.auth.uid`) may update content, folder assignment, and sharing fields, while `id`, `ownerId`, `createdAt`, and `createdAtClient` stay immutable.
   - **Shared Editor** (`userEmail() in existing().editorEmails`) may update ONLY content fields (`title`, `status`, `presetDetails`, `budget`, `supplies`, `tasks`, `notesContent`, `links`, `files`, `lastRisks`, `updatedAtClient`, `updatedAt`) on projects, and CANNOT modify `ownerId`, `ownerName`, `sharing`, `viewerEmails`, `editorEmails`, `sharedEmails`, `folderId`, or immutable fields. Folders can only be modified or deleted by their owner.
   - **Shared Viewer** (`userEmail() in existing().viewerEmails` only) has read-only access.
6. **Temporal & Structural Integrity:** All `createdAt` (on create) and `updatedAt` (on create & update) must equal `request.time`. All document IDs match `^[a-zA-Z0-9_\-]+$` and are `<= 128` chars. All strings and arrays have strict `.size()` bounds.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Unauthenticated read of `/projects/{id}`** → `PERMISSION_DENIED` (fails `isSignedIn()`).
2. **Unverified email write to `/projects/{id}`** → `PERMISSION_DENIED` (fails `isVerified()`).
3. **Cross-user read of `/users/{otherUid}`** → `PERMISSION_DENIED` (fails `request.auth.uid == userId`).
4. **List all `/projects` without owner or sharedEmails filter** → `PERMISSION_DENIED` (fails `allow list` check on `resource.data`).
5. **Identity spoofing on create (`ownerId` set to another UID)** → `PERMISSION_DENIED` (fails `incoming().ownerId == request.auth.uid`).
6. **Shadow field injection (`isAdmin: true`) on project create/update** → `PERMISSION_DENIED` (fails `hasOnly` allowlist).
7. **Editor tries to escalate by modifying `sharedEmails` / `editorEmails` / `sharing`** → `PERMISSION_DENIED` (fails editor `affectedKeys().hasOnly(...)`).
8. **Editor tries to change `ownerId` or `createdAt`** → `PERMISSION_DENIED` (fails immutability and editor allowlist).
9. **Viewer tries to update project `title` or `tasks`** → `PERMISSION_DENIED` (not owner or in `editorEmails`).
10. **Viewer/Editor tries to delete owner's project or folder** → `PERMISSION_DENIED` (delete is owner-only).
11. **Path ID poisoning (`projectId` > 128 chars or containing spaces/special chars)** → `PERMISSION_DENIED` (fails `isValidId`).
12. **Client-forged timestamp (`updatedAt` != `request.time`) or oversized `notesContent` (> 100,000 chars)** → `PERMISSION_DENIED` (fails temporal and size checks).

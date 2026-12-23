# MedNote Firestore Security Specification (Phase 0 & Phase 5 Audit)

## 1. Data Invariants
1. **Default-Deny Catch-All**: No unlisted collection is readable or writable.
2. **PII Isolation**: `/requests/{requestId}` stores patient contact details (`email`, `mobileNumber`) and `paymentReferenceNumber`. `get` and `list` on `/requests/{requestId}` are strictly restricted to verified clinic admins (`isAdmin()`).
3. **Atomic Intake Sync**: Every unauthenticated patient `create` in `/requests/{requestId}` MUST atomically create `/patient_releases/{requestId}` in the same `writeBatch`, verified via `existsAfter(...)`.
4. **No Patient Privilege Escalation**: On unauthenticated `create`, `status` MUST equal `'Pending Review'`, `privacyConsentAccepted` MUST equal `true`, `uploadedFileMeta` MUST NOT exist, and `doctorData` (if present) MUST NOT contain physician name, PRC license number, or `issuedAt`.
5. **No Public Collection Enumeration**: `allow list` on `/requests`, `/patient_releases`, `/request_files`, and `/admins` is strictly forbidden for non-admins (`isAdmin()` only for requests/files/admins, and `isAdmin()` on `patient_releases`).
6. **Immutable Audit & Identity Fields**: `id`, `createdAt`, `createdAtServer` cannot change on update, and `createdAtServer`/`updatedAt` must equal `request.time`.
7. **Strict Key & Size Enforcement**: Every write checks `keys().hasOnly(...)`, `isValidRequestId(requestId)` (`^[A-Za-z0-9_-]{4,32}$`), and strict `.size()` caps matching `firebase-blueprint.json` verbatim.
8. **File Download Gate**: `/request_files/{requestId}` allows unauthenticated `get` ONLY when `/patient_releases/{requestId}` exists with `status == 'Issued'` and `isValidRequestId(requestId)`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. **Self-Issuance on Create**: Patient creates `/requests/MN-HACK01` with `status: "Issued"`.
2. **Physician Spoofing on Create**: Patient creates `/requests/MN-HACK02` with `doctorData.physicianName: "Dr. Fake"`.
3. **Shadow Ghost Field**: Payload includes extra key `isAdmin: true` or `bypassFee: true` outside `keys().hasOnly(...)`.
4. **Fee Tampering**: Payload creates `serviceId: "medcert"` with `fee: 1`.
5. **Collection Scraping (`list`)**: Unauthenticated client queries `getDocs(collection(db, "requests"))` or `collection(db, "patient_releases")`.
6. **PII Snooping (`get`)**: Unauthenticated client calls `getDoc(doc(db, "requests", "MN-48K9P2"))` trying to read patient email/phone/payment ref.
7. **ID Poisoning**: Client writes to `/requests/` with a 500-char random string or invalid symbols (`../admin`).
8. **Email Spoofing Admin Bypass**: Token has `email: "burgoterence@gmail.com"` with `email_verified: false`.
9. **Missing Consent**: Patient submits request with `privacyConsentAccepted: false`.
10. **Forged Timestamps**: Client sends custom past `createdAtServer` instead of `request.time`.
11. **Unissued File Leak**: Unauthenticated client calls `getDoc(doc(db, "request_files", "MN-PENDING1"))` while request status is `'Pending Review'`.
12. **Oversized Array / Denial-of-Wallet String**: Client sends `clinicalNotes` > 3,000 chars or `prenatal.selectedLabs` > 20 items, or `request_files.dataUrl` > 850,000 chars.

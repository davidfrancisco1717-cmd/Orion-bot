# ORION ACCESS — Security Specification

## 1. Data Invariants
1. **Role Integrity**: A user registering through `/register` can only create `users/{uid}` with `role == 'CLIENT'` and `status == 'ACTIVE'`. No client write may escalate `role` to `'ADMIN'` or modify `status`.
2. **PII Isolation**: `users/{uid}` contains `email` and `fullName`. Only the document owner (`uid == request.auth.uid`) or a verified administrator (`isAdmin()`) may `get` or `list` user documents.
3. **Price & Plan Integrity**: A payment document on `create` must reference an existing active `plan`, have `status == 'PENDING'`, and match `plan.price` and `plan.currency` stored in Firestore.
4. **Server-Authoritative Activation**: Only an administrator (`isAdmin()`) may create or update `subscriptions`, or transition a `payment` to `APPROVED` or `REJECTED`. Once a payment reaches `APPROVED`, `REJECTED`, or `CANCELLED`, non-admins cannot mutate it.
5. **Immutable Audit Trail**: `access_logs` cannot be updated or deleted by any client.
6. **Admin Verification**: Email-based bootstrapped admin verification requires `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Privilege Escalation on Register**: `POST users/{uid}` with `{ role: 'ADMIN', status: 'ACTIVE', ... }`.
2. **Self-Reactivation After Suspension**: `PATCH users/{uid}` by suspended user setting `{ status: 'ACTIVE' }`.
3. **Shadow Ghost Field Injection**: `POST users/{uid}` with extra field `{ isVerified: true }`.
4. **Cross-User PII Read**: `GET users/{otherUid}` by non-admin client.
5. **Blanket User List Scrape**: `LIST users` by non-admin client without `where('uid', '==', uid)`.
6. **Price Tampering on Payment Create**: `POST payments/{id}` with `amount: 0.01` for a plan priced at `49`.
7. **Self-Approved Payment**: `POST payments/{id}` with `status: 'APPROVED'`.
8. **Client Subscription Forgery**: `POST subscriptions/{id}` by a `CLIENT` user setting `status: 'ACTIVE'`.
9. **Post-Rejection Payment Tampering**: `PATCH payments/{id}` by client changing `status: 'APPROVED'` after `REJECTED`.
10. **ID Poisoning**: `POST payments/{2KB_junk_id}` exceeding 128 chars or containing invalid symbols.
11. **Unverified Admin Email Spoof**: Request with `email == adminEmail` and `email_verified == false`.
12. **Audit Log Deletion/Tampering**: `DELETE access_logs/{id}` or `UPDATE access_logs/{id}` by any user.

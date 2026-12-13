# Security Specification & Red Team Audit

## 1. Data Invariants
1. **Registered Author Integrity**: A notice cannot be created unless the user is authenticated with a verified email and has an existing profile document at `/users/{request.auth.uid}`.
2. **Moderation Gate**: Regular users can only create notices with `status == 'pending'`, `isPinned == false`, and `adminNote == ''`. Only verified admins can transition a notice to `approved` or `rejected` or toggle `isPinned`.
3. **Post-Approval Immutability**: Once a notice reaches `status == 'approved'`, the author cannot modify its content directly to bypass moderation; only an admin can edit or unpublish an approved notice.
4. **PII Isolation**: `/users/{userId}` contains `email` and can only be read (`get`) by the document owner or an admin (`list` on `/users` is admin-only). `/notices/{noticeId}` contains zero PII fields.
5. **Strict Timestamps & Immutable Ownership**: `createdAt` must equal `request.time` on creation and never change; `updatedAt` must equal `request.time` on every write; `authorId` and `id` are immutable.
6. **Database Role Integrity (RBAC)**: Every user document in `/users/{userId}` stores a `role` (`'user'` or `'admin'`), and `/admins/{userId}` tracks elevated roles (`'super_admin'` or `'admin'`). The primary admin (`ahokhosh@gmail.com`) is bootstrapped upon verified login. Regular users cannot set or escalate `role` to `'admin'`; only verified admins can assign/revoke `role` on other users, and the primary admin cannot be demoted or removed.

## 2. The "Dirty Dozen" Attack Payloads (All Must Yield PERMISSION_DENIED)
1. **Self-Approval on Create**: User creates a notice with `"status": "approved"`.
2. **Author Spoofing**: User creates a notice with `"authorId": "other_user_uid"`.
3. **Shadow / Ghost Field Injection**: User includes `"extraAdminFlag": true` in `users` or `notices`.
4. **Unregistered Notice Creation**: Authenticated user without `/users/{uid}` doc tries to create a notice.
5. **Post-Approval Bait-and-Switch**: Author tries to update `title` or `body` of an already `approved` notice.
6. **Privilege Escalation in Users**: User creates or updates `/users/{uid}` with `"role": "admin"` or creates `/admins/{uid}` for themselves.
7. **PII Enumeration**: Non-admin user attempts `get` on `/users/{otherUid}` or `list` on `/users`.
8. **Pending Notice Scraping**: Unauthenticated or non-author user queries/reads a `pending` or `rejected` notice.
9. **Resource Poisoning / ID Injection**: User creates notice with 500-char `noticeId` or invalid characters `../bad`.
10. **Payload Size Exhaustion**: User submits `body` with > 4000 characters or `title` with > 140 characters.
11. **Timestamp Forgery**: Client sends past or future `createdAt`/`updatedAt` instead of `serverTimestamp()`.
12. **Unverified Email Admin Spoof**: Token has admin email claim (`ahokhosh@gmail.com`) but `email_verified: false`.

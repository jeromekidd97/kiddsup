# Kiddsup Security Specification

## 1. Data Invariants
1. Public profile documents (`/users/{userId}`) must never store raw `email` or `phone` PII; private credentials and settings live exclusively under `/users/{userId}/private/info`.
2. Every username index entry (`/usernames/{username}`) and phone lookup entry (`/phoneIndex/{phoneKey}`) can only be created or deleted by its owning `request.auth.uid`. Phone index documents allow exact `get` only and deny `list` to prevent enumeration.
3. Contacts (`/users/{userId}/contacts/{friendId}`) are strictly private to `userId`.
4. Social feed posts (`/posts/{postId}`) and 24-hour stories (`/stories/{storyId}`) require `authorId == request.auth.uid` on creation and strict `affectedKeys().hasOnly(...)` action gates on updates.
5. Direct chats (`/chats/{chatId}`) must contain exactly 2 unique participant UIDs, and only those participants can read, list, update, or access subcollection messages (`/chats/{chatId}/messages/{messageId}`) via the Master Gate parent `get()`.
6. WebRTC call sessions (`/calls/{callId}`) and ICE candidates (`/calls/{callId}/candidates/{candidateId}`) are accessible exclusively to `callerId` and `calleeId`.
7. All document IDs used in single-document operations must pass `isValidId()`, all strings enforce `.size()` limits, and all server-managed timestamps verify `== request.time`.

## 2. The Dirty Dozen Adversarial Payloads
1. **Identity Spoofing on Post Create**: Authenticated as `user_a`, `POST /posts/p1` with `authorId: "user_b"` → `PERMISSION_DENIED`.
2. **PII Leak Read**: Authenticated as `user_a`, `GET /users/user_b/private/info` → `PERMISSION_DENIED`.
3. **Phone Directory Scraping**: Authenticated as `user_a`, `LIST /phoneIndex` → `PERMISSION_DENIED`.
4. **Shadow Field Injection on Profile Update**: `UPDATE /users/user_a` adding `isVerified: true` → `PERMISSION_DENIED`.
5. **Non-Participant Chat Spy**: Authenticated as `user_c`, `GET /chats/user_a_user_b/messages/m1` → `PERMISSION_DENIED`.
6. **Message Sender Forgery**: Authenticated as `user_a` in `user_a_user_b`, create message with `senderId: "user_b"` → `PERMISSION_DENIED`.
7. **Oversized Caption Poisoning**: Create post with `caption` of 2,500 chars (`> 1200`) → `PERMISSION_DENIED`.
8. **ID Poisoning**: `CREATE /posts/bad id with spaces!` → `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Create post with backdated client `createdAt` instead of `request.time` → `PERMISSION_DENIED`.
10. **Unbounded Chat Participants Array**: Create chat with 5 participants → `PERMISSION_DENIED`.
11. **Call Hijacking**: Authenticated as `user_c`, `UPDATE /calls/call_ab` setting `status: "answered"` → `PERMISSION_DENIED`.
12. **Terminal Call Resurrection**: Updating a call whose existing `status == "ended"` back to `"answered"` → `PERMISSION_DENIED`.

# Release API checks

- `POST /api/author/articles`, `PATCH` and `DELETE /api/author/articles/{id}`, and `POST /api/articles/cover-image` reject a missing or untrusted Origin with 403 before changing data. Existing authentication and ownership checks still apply.
- Article cover uploads accept JPEG, PNG, WebP, or AVIF up to 5 MB. Payment proofs accept JPEG, PNG, or WebP up to 5 MB. The filename extension, declared MIME type, and file signature must agree; invalid files return 400.
- `GET /api/lesson-audio/{lessonId}` requires authentication, an entitlement, published lesson and chapter, and completion of earlier published chapters and lessons. Locked audio returns 403 before storage lookup; unavailable sequencing data returns 503. A valid single byte range returns 206; malformed or unsatisfiable ranges return 416.
- Admin lesson-builder saves preserve existing audio and video blocks; the audio section is read-only.
- Publishing an existing resource without a file returns 400.
- Markdown audio generation requires sequential numbering and a unique match for every lesson title in the selected chapter before generation.
- `POST /api/mentor-chat` requires `consent: true` before saving or processing a message. The chat asks for this agreement before sending.

Run `npm run test:release` for local range, image-signature, sequencing-helper, AI request privacy, and isolated PostgreSQL migration checks. The database fixture is not a full Supabase schema and does not replace authenticated end-to-end or live storage verification.

Local production-server checks returned 403 for untrusted origins on author create, update, delete, cover upload, and logout. A mentor chat request without consent returned 400 before message processing. Authenticated success paths and uploaded files were not exercised end to end.

Postman was initialized in a temporary session, and its generated repository setup files were removed at the user's request. No Postman simulation has been run. The AI tests mock `fetch` and do not establish real provider compatibility.

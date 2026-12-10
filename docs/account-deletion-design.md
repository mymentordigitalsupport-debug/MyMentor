# Account deletion: required implementation

Product decision: delete the user's personal data while retaining payment records needed for accounting or fraud prevention. The new local endpoint uses a database transaction to prepare deletion, then removes owned thread and article files, then deletes the Auth user. It has not been deployed.

The old schema linked payment requests to the Auth user with `ON DELETE CASCADE` and thread entries to their author the same way. Migration `20261208000007_prepare_account_deletion.sql` changes those relationships so payment records and other members' replies survive. It retains private payment proof files, as requested.

The live API schema also exposes email-linked records in `transactional_email_events`, `threads_commenters`, `threads_commenter_verifications`, and `threads_comment_bans`. Their ownership and any abuse-prevention retention requirements need review before automatically matching or removing them by email.

## Required design

1. Review all direct and indirect user references, foreign-key actions, triggers, storage ownership, and retention requirements against the actual live schema. The inventory in the pre-launch audit is a starting point, not proof of completeness.
2. Preserve payment and audit records under a reviewed retention policy while unlinking or redacting personal identifiers as appropriate. Determine which payment references, notes, proofs, and audit fields must remain and for how long.
3. Preserve other members' thread replies when removing the departing user's content. Use a reviewed anonymization or tombstone design rather than cascading deletion of other users' entries.
4. Remove personal content, progress, conversations, votes, applications, and authored material according to the approved policy. Account for guest identities and references that are not keyed directly by the Auth user ID.
5. Remove owned payment-proof, thread-media, and article-media objects. Persist cleanup state and support retries if storage or Auth deletion fails; do not report success while user data remains.
6. Execute relational changes transactionally. Delete the Auth user only after the required cleanup succeeds, with a safe retry path and protections against concurrent writes.
7. Exercise the complete flow in an isolated PostgreSQL/Supabase environment with a populated test account, retained payment records, other users' replies, storage failures, retries, and Auth failures. Obtain privacy and legal review before applying the schema changes.

The migrations were applied to the separate Supabase test project, then the full chain passed a clean reset. Synthetic accounts with payment requests, private proof files, audit events, journals, moods, insights, progress, chat, articles, member and guest thread posts, another member's reply, bans, verifications, and email events were deleted. Payment and proof records remained; audit notes were cleared; posts became tombstones; the other member's reply survived; personal records and Auth accounts were removed. Direct Auth deletion was rejected before preparation, and repeating preparation before Auth deletion passed. A self-service HTTP request removed a test login, journal, and owned thread/article storage objects.

Remaining before production: verify actual production foreign keys and table differences; exercise the admin HTTP route and storage/Auth failure retries; test any remaining user-owned tables and article images; review retained proof periods and privacy wording. No production account or migration has been changed.

# Account deletion: required implementation

Product decision: delete the user's personal data while retaining payment records needed for accounting or fraud prevention. The current endpoint does not meet this requirement and must not be considered production-ready.

The checked-in schema links payment requests to the Auth user with `ON DELETE CASCADE`; deleting an Auth user can therefore delete payment records. It also cascades thread deletion to replies, including replies by other users. Confirm the live foreign keys before implementation. Simply changing the profile lookup or deleting all matching rows would not safely satisfy the request.

The live API schema also exposes email-linked records in `transactional_email_events`, `threads_commenters`, `threads_commenter_verifications`, and `threads_comment_bans`. Their ownership and any abuse-prevention retention requirements need review before automatically matching or removing them by email.

## Required design

1. Review all direct and indirect user references, foreign-key actions, triggers, storage ownership, and retention requirements against the actual live schema. The inventory in the pre-launch audit is a starting point, not proof of completeness.
2. Preserve payment and audit records under a reviewed retention policy while unlinking or redacting personal identifiers as appropriate. Determine which payment references, notes, proofs, and audit fields must remain and for how long.
3. Preserve other members' thread replies when removing the departing user's content. Use a reviewed anonymization or tombstone design rather than cascading deletion of other users' entries.
4. Remove personal content, progress, conversations, votes, applications, and authored material according to the approved policy. Account for guest identities and references that are not keyed directly by the Auth user ID.
5. Remove owned payment-proof, thread-media, and article-media objects. Persist cleanup state and support retries if storage or Auth deletion fails; do not report success while user data remains.
6. Execute relational changes transactionally. Delete the Auth user only after the required cleanup succeeds, with a safe retry path and protections against concurrent writes.
7. Exercise the complete flow in an isolated PostgreSQL/Supabase environment with a populated test account, retained payment records, other users' replies, storage failures, retries, and Auth failures. Obtain privacy and legal review before applying the schema changes.

The current local environment has an isolated PGlite PostgreSQL fixture for other migrations, but no full Supabase test environment. No account-deletion migration has been applied or asserted safe.

# Release and rollback

Do not deploy while the release blockers in `prelaunch-audit-remediation.md` remain open.

## Before release

1. Review the staged changes, including removals from public paths. Keep private source documents, credentials, payment proofs, and artifacts out of Git. The ignored `private-documents/` folder needs a separate secure backup.
2. Review migrations against the actual target database and test a clean restoration and the full member, admin, payment, and audio flows in a non-production environment.
3. Confirm production secrets, the canonical site URL, backups and restore access, monitoring, privacy and payment terms, and the responsible approvers.
4. Run `npm ci`, `npm run build`, `npx tsc --noEmit`, `npm run lint`, `npm run test:email-templates`, `npm run test:release`, and `npm audit --audit-level=high`.
5. Record the current application deployment and database backup, then prepare an approved preview and release candidate.

## Release

After approval, apply reviewed migrations using the deployment procedure for the target project and deploy the approved revision. Check authentication, payment review, entitlements, lesson ordering, audio, resources, email, and admin access. Verify removed public source URLs are no longer served.

## Rollback

Restore the previous application deployment using the hosting provider. An application rollback does not undo database migrations or restore removed storage objects. Assess database compatibility before reverting; use a separately reviewed corrective migration or restore from a verified backup when needed. Notify the responsible operator and verify the affected flows afterward.

## Environment configuration

`.env.example` lists application settings. The Supabase URL and anonymous key are public browser configuration; `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `CRON_SECRET`, `ELEVENLABS_API_KEY`, and `GROQ_API_KEY` are server-side secrets. Configure `NEXT_PUBLIC_SITE_URL` for the canonical host, `RESEND_FROM_EMAIL` and `ADMIN_NOTIFICATION_EMAIL` for email, and `GROQ_API_KEY` and `ELEVENLABS_VOICE_ID` where those integrations are enabled. Never commit real credentials.

PayFast setup and sandbox acceptance steps are in [payfast-setup.md](payfast-setup.md). Its option remains unavailable until merchant credentials, passphrase, mode, and HTTPS callback origin are configured.

## Separate Supabase test project

The ignored `.env.localtest` contains the test API URL, anonymous key, service-role key, and `SUPABASE_DB_URL`. The migration helper rejects any database URI that does not identify the approved test project. Use the session-pooler URI when the direct IPv6 host is unreachable.

```powershell
node --env-file=.env.localtest scripts/test-supabase-migrations.mjs dry-run
node --env-file=.env.localtest scripts/test-supabase-migrations.mjs apply
node --env-file=.env.localtest tests/remote-supabase-sequence.mjs
node --env-file=.env.localtest scripts/verify-account-deletion-test.mjs
```

`reset` drops test-project application data and reruns every migration. Obtain explicit approval before running it. The full chain passed a clean test-project reset on 10 December 2026. The test project currently restores 3 courses, 4 versions, 28 chapters, 210 lessons, and 2,730 blocks, but no audio tracks or media-library rows. Audio metadata and storage restoration remain release blockers.

For a read-only audio inventory, run `node --env-file=.env.local scripts/inspect-audio-state.mjs` against production or substitute `.env.localtest` for the test project. Production currently has 174 attached lesson audio blocks and 175 matched media/track rows; the additional row is the Founder Overview recording.

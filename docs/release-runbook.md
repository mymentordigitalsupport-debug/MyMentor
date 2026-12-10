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

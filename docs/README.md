# My Mentor

My Mentor is a guided learning and recovery platform built with Next.js and Supabase.

## Local development

```bash
npm install
```

Copy `.env.example` to `.env.local` and configure the Supabase project URL, anonymous key, and server-only service-role key. Configure the remaining services as needed; never commit secrets. Set `NEXT_PUBLIC_SITE_URL` to the local or deployed site URL as appropriate.

```bash
npm run dev
```

Open http://localhost:3000. Email delivery requires Resend configuration. AI, scheduled email retries, and audio generation have separate settings in `.env.example`.

## Database

Database migrations are in `supabase/migrations/`. The migration history is not yet a complete, verified reconstruction of the live database. Do not assume a new project can be restored by running the migrations alone. Review `docs/prelaunch-audit-remediation.md` before deploying or modifying production data.

Course source documents and manifests are stored locally in the Git-ignored `private-documents/` directory. Content and audio generation scripts require the relevant files to be supplied there. The folder is not encrypted or backed up by Git.

## Checks

```bash
npx tsc --noEmit
npm run lint
npm run test:email-templates
npm run build
```

The app includes member and admin authentication, password recovery, courses and lesson audio, EFT payment review, resources, and transactional email. Production readiness and remaining release blockers are documented in the pre-launch audit.

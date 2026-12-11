# MyMentor Pre-Launch Audit and Remediation Roadmap

Audit date: 21 November 2026

Current estimate: core product 85% complete; production readiness 60%; overall 72%

Current decision: **Do not deploy the current worktree.**

This roadmap is ordered from the easiest fixes to the hardest. Complete the release blockers before pushing the current version online.

## Verified working

- Production build passes.
- TypeScript passes.
- ESLint passes with warnings.
- All 16 app and 2 Supabase Auth email templates pass validation.
- Production dependency audit reports zero known vulnerabilities.
- Public mobile smoke tests pass at 390 px.
- The About page passes responsive checks from 320 px through 1024 px.
- Public live routes respond correctly.
- Authentication redirects protect `/course` and `/admin`.
- Anonymous users cannot read profiles, journals, lesson progress, payments, proofs, entitlements, or lesson content blocks.
- Admin routes generally verify authentication, role, and trusted origin.
- Payment proof storage is private.
- Lesson audio storage is private and entitlement-controlled.
- No literal secrets were found in tracked files.
- All 210 published lessons have content blocks.
- No duplicate lesson ordering was found.
- No existing out-of-order lesson completions were found.
- Christian Uprooting Drug Abuse has 87 of 87 audio lessons.
- Religious Uprooting Drug Abuse has 87 of 87 audio lessons.
- All 174 audio blocks have storage paths, transcripts, and word alignments.
- Payment products are configured as R29 Chapter 1, R79 full course, and R50 upgrade.
- One active bank/payment configuration exists.
- Six active full-course entitlements exist with no duplicates.
- Sixteen transactional emails were sent with zero failures.

## Stage 1 — Release hygiene

### 1. Remove temporary and generated files from Git scope

- [x] Ignore `.next-payment-preview/`.
- [x] Ignore `artifacts/` unless selected artifacts are intentionally versioned.
- [x] Ignore `tests/screenshots/` or retain only approved baseline screenshots.
- [x] Move `My Mentor Phase 1a - signed2.docx` into ignored local document storage.
- [x] Keep `generated-audio/` ignored.
- [x] Remove generated changes from `next-env.d.ts` if they are not intentionally required.

Current dirty-worktree snapshot:

- 49 status rows
- 19 modified files
- 3 deleted files
- 27 untracked paths
- About 223 MB of unignored previews, artifacts, and screenshots

Validation:

```powershell
git status --short
git check-ignore -v .next-payment-preview artifacts tests/screenshots
```

### 2. Review every pending source change

- [x] Review the three deleted Christian Markdown files. Decision: no restoration needed; audio is in Supabase and books are retained privately.
- [x] Review all 11 Religious Markdown files. They were tracked, now retained in ignored private storage; all 87 lesson headings are sequential. Live title matching was not rerun.
- [x] Review untracked audio scripts. All audio scripts are now tracked; the three pending changes only update private source paths and pass syntax checks.
- [x] Review the lesson-audio route. It is tracked and checks authentication and entitlement; sequence enforcement remains open in item 25. Suffix byte ranges are handled incorrectly and need correction.
- [x] Review chapter-sequencing changes. Course pages check earlier chapters, but the legacy journey lesson route does not. The database trigger only enforces order within a chapter; audio also bypasses sequencing. See items 24–26.
- [x] Review the Christian audio migration. The local version preserves existing block metadata in an isolated PostgreSQL fixture, but still relies on pre-existing audio track rows and exact title matches. A complete clean-environment restore remains untested; see item 28.
- [x] Stage files selectively. The reviewed worktree changes were staged by explicit path; no commit or push was made.

The latest remediation edits passed a clean test-project migration reset and are ready for selective staging on the review branch. Production schema comparison and audio restoration remain separate release checks.

### 3. Update stale documentation

- [x] Rewrite `README.md` setup instructions.
- [x] Replace references to nonexistent migrations `001_phase1_schema.sql` and `002_seed_demo_content.sql`.
- [x] Remove claims that audio, password reset, storage, email, and admin editing are unavailable.
- [x] Update `Phase_1_Scope_Status.md` to reflect current audio, payments, resources, admin tools, and remaining work.
- [x] Document the release process, rollback process, and required environment variables. Operational details and restore testing remain open.

### 4. Clean lint warnings

- [x] Remove unused `commenterCookie`.
- [x] Remove unused `Sparkles` and `FileText` imports.
- [x] Resolve the two missing `payment` hook dependencies in `PaymentPageClient`.
- [x] Review `<img>` warnings and use `next/image` where it materially improves loading.
  - 11 December 2026: converted book covers, founder portraits, and chat avatars to sized `next/image` components. Responsive covers and portraits now request appropriate image sizes instead of full multi-megabyte originals.
  - Retained native images for upload previews, dynamic external article/community images, and small thread demo avatars; remote sources need a deliberate host policy before optimization. ESLint passes with 10 remaining image warnings; TypeScript passes.
- [x] Replace deprecated `next lint` with the ESLint CLI. The legacy ESLint config still needs migration before ESLint 10.

## Stage 2 — Public content and product consistency

### 5. Remove paid source text from `public`

**Release blocker.**

The live Christian source file is publicly downloadable. The Religious files are currently untracked under the same public directory and would become public if committed.

- [x] Move current Markdown audio source files outside `public/`.
- [x] Store private source material in a non-public working directory or private object storage.
- [ ] Remove the Christian source documents from Git tracking.
- [x] Check Git history for exposed paid text. The GitHub repository is public; previously tracked source documents and the signed agreement remain in its history.
- [ ] If required, rewrite history before the next public push.
- [ ] Redeploy and verify all old source URLs return 404.

Live HEAD checks on 8 December 2026: the previously listed Christian Markdown URL returned 404, but the Religious Markdown URL and a sample book DOCX URL still returned 200. The local worktree no longer serves those moved files; the live site needs a reviewed deployment and verification.

Known exposed live path:

```text
/text%20to%20audio%20books/Christian%20Guided.md
```

### 6. Fix published empty resources

Five of ten published resources have no file:

- [ ] Trigger Map Worksheet
- [ ] Calm Reset Audio
- [ ] A Fresh Start Video
- [ ] Why Consistency Matters
- [ ] Support Options

Choose one action for each:

- attach the intended file; or
- mark the resource as draft/unpublished.

Product decision: unpublish these five placeholders until files are available. Migration `20261208000002_unpublish_empty_resources.sql` passed an isolated PostgreSQL fixture and the complete migration chain in the separate Supabase test project. Production application remains pending.

### 7. Align pricing language with delivered access

The R29 product currently provides Chapter 1 course access. The About page describes it as a book teaser. The R79 product provides full course access and signed access to all three book files.

- [x] R29 provides Chapter 1 course access; it is not a promised downloadable teaser.
- [x] Align About-page pricing copy: R29 is Chapter 1; R79 is the full course plus the three available book downloads, including two unfinished book samples.
- [x] Update payment-page copy to match, including the R50 upgrade.
- [x] No separate R29 teaser download is promised. The two mini book PDFs are included with R79 full access or the R50 full-access upgrade, alongside the full Uprooting Drug Abuse PDF.
- [x] Confirm R79 grants all three book downloads and the complete course. The payment products grant a full-course entitlement; the resources page uses that active entitlement to unlock all three books.
- Storage check: all three published PDFs exist in the private production resources bucket. Signed download URLs returned successful attachment responses. An authenticated full-access QA member saw all three download links on the local resources page. A real R79 checkout and a Chapter 1-only denial check remain in end-to-end acceptance testing.
- The resources page now offers explicit PDF downloads to members with an active full-course entitlement. Preview and download links are signed server-side; locked members receive neither link.
- [x] Add explicit digital-product and refund wording. Legal review remains open in item 21.

### 8. Resolve published placeholder lessons

The audit found 36 unfinished lessons with empty video blocks:

- From Addicts to Leaders: 21 lessons
- Protecting the Next Generation: 15 lessons

Registration marks both books as coming soon. Uprooting Drug Abuse is the only available course.

- [x] Unpublish both unfinished courses, versions, chapters, and lessons in the separate test project and production. The 21 and 15 lesson records remain intact as drafts.
- [x] Keep the two mini book PDFs published as resources for members with full access.
- [x] Restrict member course pages and direct URLs to published courses and versions. Local authenticated checks saw the draft course URLs render the 404 page.
- [ ] Verify the deployed site uses the new route guards after the next approved deployment.

Product decision: From Addicts to Leaders and Protecting the Next Generation are unfinished mini books, not courses. Their private PDF downloads remain part of full access. The production publication flags were updated directly on 10 December 2026 after the test project passed; migrations `20261208000001_unpublish_sample_courses.sql` and `20261210000005_unpublish_sample_lessons.sql` remain idempotent for the next migration release.

### 9. Remove or populate empty public features

- [x] Keep Articles visible with its existing empty state until articles are published. Product decision confirmed.
- [x] Keep Threads visible with its existing empty state until conversations begin. Product decision confirmed.
- [x] Keep the certificate “Coming soon” card visible on the About page. Product decision confirmed.
- [x] Confirm the product does not promise standalone quiz records. Quizzes are embedded lesson blocks; the admin quiz view reads those blocks and member answers.

### 10. Fix canonical host consistency

The apex domain redirects to `www`, while robots and sitemap output apex URLs.

- [x] Choose `www.mymentor.digital` as the canonical host. Current live checks show apex redirects to `www` and `www` responds.
- [ ] Update `NEXT_PUBLIC_SITE_URL`/site URL configuration.
- [ ] Ensure canonical metadata, robots, sitemap, authentication redirects, and trusted-origin checks use the same host.
- [ ] Verify both apex and `www` redirect consistently.

Application metadata, robots, sitemap, and `.env.example` now use `www`. Verify the production environment variable and redirects again after deployment.

## Stage 3 — Small functional corrections

### 11. Fix personalised mentor profile lookup

`src/app/api/mentor-chat/route.ts` queries `profiles.id = auth user ID`. The correct relationship is `profiles.user_id = auth user ID`.

- [x] Change the lookup to `user_id`.
- [ ] Test display name, guidance path, onboarding state, goal, and role.
- [ ] Add a regression test.

### 12. Replace the video-centric lesson builder

The admin lesson builder still reads and writes `video` blocks and can recreate empty video placeholders.

- [x] Change the builder section from Mentor Video to a read-only Mentor Audio section.
- [x] Preserve existing audio block storage path, transcript, and alignment when editing other lesson content.
- [x] Prevent the builder from creating or modifying a video block when audio exists.
- [ ] Add an explicit destructive-change confirmation if audio must be removed.

### 13. Harden Religious audio generation preflight

Christian uploads are checked against canonical lesson titles and counts before ElevenLabs credits are used. Religious uploads only validate section existence and sequential numbering.

- [ ] Add a canonical Religious chapter/lesson map.
- [ ] Match the uploaded document to a known chapter before generation.
- [x] Validate lesson count and every lesson title in admin generation before spending credits.
- [ ] Produce a complete preview manifest before spending credits.
- [ ] Require explicit confirmation when a mismatch exists.
- [ ] Preserve idempotent hash-based skipping.

### 14. Correct text encoding artifacts

Several source files display corrupted punctuation such as `Weâ€™ll`, `Â·`, and `My Mentor â€”`.

- [ ] Search source, migrations, and seeded database content for mojibake.
- [ ] Correct source files as UTF-8.
- [ ] Correct affected database records through a migration.
- [ ] Verify rendered payment, course, email, and admin text.

Current source scan found one corrupted phrase in the historical Christian content migration (`deceptionâ€™s power`). Do not edit an already-applied migration in place; correct the stored value in a new migration after identifying the exact record. Other apparent punctuation corruption from unqualified PowerShell `Get-Content` was terminal decoding, not source content.

## Stage 4 — Security hardening

### 15. Restrict anonymous media metadata

Anonymous users can query `mentor_media` rows, including media titles and storage paths. The files remain private, but the metadata should not be public.

- [ ] Remove anonymous SELECT access from `mentor_media`.
- [ ] Define authenticated/admin policies based on actual use.
- [ ] Confirm the lesson-audio API remains the only audio delivery path.
- [ ] Repeat anonymous RLS checks after migration.

Product decision: restrict anonymous audio metadata. Migration `20261208000004_restrict_anonymous_media_metadata.sql` passed an isolated PostgreSQL privilege check and the complete migration chain in the separate Supabase test project. Anonymous test-project checks passed; production application remains pending.

### 16. Add trusted-origin protection consistently

- [x] Add `hasTrustedOrigin` to author article creation/update/deletion routes.
- [x] Add it to article cover-image upload.
- [x] Review state-changing routes for origin validation. Author mutations, cover upload, and logout were updated; the other mutation handlers use the shared check, while two retired POST endpoints return 410.
- [ ] Keep role and ownership checks in addition to origin checks.

### 17. Validate uploaded file contents

Current payment-proof and article-cover uploads trust the browser MIME type.

- [x] Check file signatures/magic bytes for JPEG, PNG, WebP, and AVIF.
- [x] Reject mismatched extension, MIME type, and signature.
- [ ] Consider image decoding/re-encoding before storage.
- [ ] Apply sensible pixel-dimension limits to prevent decompression bombs.

### 18. Add Content Security Policy

- [ ] Inventory required script, image, frame, font, media, and API origins.
- [ ] Add CSP in report-only mode.
- [ ] Resolve violations.
- [ ] Enforce CSP.
- [ ] Preserve current HSTS, frame denial, MIME sniffing protection, referrer policy, and permissions policy.

### 19. Clarify audio-download expectations

`controlsList="nodownload"` and disabled context menus discourage downloading but cannot make browser-delivered audio impossible to save.

- [ ] Keep private, short-lived, entitlement-controlled delivery.
- [ ] Avoid claims that downloading is technically impossible.
- [ ] Add watermarking or personalised streaming only if the business risk warrants it.

## Stage 5 — Privacy, legal, and account lifecycle

### 20. Expand privacy documentation

The product handles recovery-related data, journals, moods, goals, course activity, AI conversations, community content, payment proofs, and identity data.

- [ ] Confirm legal entity. Contact provided: Craig Petersen, mymentordigitalsupport@gmail.com.
- [ ] Document data categories and purposes.
- [ ] Document Supabase, Vercel, Resend, Render AI, Groq, and ElevenLabs as relevant processors.
- [ ] Document cross-border processing.
- [ ] Define retention periods.
- Payment and transaction records may be retained where needed for accounting, legal obligations, or fraud prevention. Exact retention periods still require review.
- [ ] Explain AI message processing and storage.
- [ ] Explain payment-proof handling.
- [ ] Explain user access, correction, export, objection, and deletion rights.
- [ ] Add POPIA-specific contact and complaint information.
- [ ] Obtain legal review.

### 21. Expand terms and payment terms

- [ ] Confirm merchant legal identity. Contact details added: Craig Petersen, mymentordigitalsupport@gmail.com.
- [x] State R29, R50 upgrade, and R79 deliverables in the payment terms; verify the underlying entitlements.
- [ ] Define a specific payment confirmation timeframe; current terms say timing can vary.
- [ ] Obtain legal review of the requested policy: no refunds after digital access is granted, subject to applicable law.
- [ ] Define licence and redistribution restrictions for books/course material.
- [ ] Add acceptable-use and account-termination terms.
- [ ] Clarify educational support versus medical treatment.
- [ ] Add emergency/crisis guidance suitable for intended regions.
- [ ] Obtain legal review.

### 22. Fix AI prompt privacy

The primary AI integration sends the user prompt through a URL query string, which can be recorded by proxies and application logs.

- [x] Replace query-string AI requests with a Groq POST body. The previous Render endpoint has been disabled with approval; production Groq configuration remains unverified.
- [ ] Ensure prompts are excluded from access logs.
- [ ] Minimise personal context sent to external AI providers.
- [ ] Define retention and deletion behavior.
- [x] Add user disclosure/consent before sending messages externally. Legal review and provider privacy details remain outstanding.
- [ ] Verify Groq model, privacy terms, production key, retention, and failure behavior. The previous URL-based provider is disabled; there is currently no AI fallback.

### 23. Make account deletion complete and atomic

The old deletion route deleted profiles using the wrong column (`id` instead of `user_id`) and manually covered only part of the user data. The local replacement uses a shared service-role workflow and a transactional preparation function; it has not been deployed.

- [x] Remove the incorrect manual profile deletion; Auth deletion now cascades the profile by `user_id`.
- [ ] Inventory every user-owned table.
- Initial live API-schema inventory found user or author identifiers in profiles, journals, mood check-ins, saved insights, course enrollments and progress, lesson progress, attempts, step events and quiz answers, chatbot conversations, thread entries and votes, author applications, articles and reviews, payment requests and proofs, and course entitlements. Check indirect relationships and storage before implementing deletion.
- [ ] Delete or anonymise journals, moods, saved insights, progress, attempts, quiz answers, chat history, thread posts/votes, author applications/articles, payment records as legally appropriate, and entitlements.
- [ ] Remove payment-proof, thread-media, avatar, and article-upload objects.
- [ ] Define exactly which payment records and retention periods are required for accounting, fraud, and legal obligations. The user confirmed necessary records should be retained.
- [x] Implement database-side transactional preparation, preserving payment requests, private proofs, audit records, and other members' replies.
- [x] Delete the Auth user only after database preparation and owned thread/article file cleanup succeed.
- [ ] Add retry/recovery handling for storage cleanup.
- [ ] Test with a fully populated account. Separate Supabase test accounts passed payment/proof/audit retention, journal, mood, insight, progress, chat, guest identity, article, email-event, thread-reply, and Auth deletion checks. The self-service HTTP route also removed the login, journal, and owned thread/article files. Admin HTTP flow, storage failure retries, and production-schema differences remain untested.

## Stage 6 — Sequential access and entitlement enforcement

### 24. Enforce chapter order in the database

The current trigger checks only earlier lessons inside the same chapter. A client can attempt to write progress into a later chapter directly through Supabase.

An updated migration passed isolated PostgreSQL fixture checks for chapter boundaries, unpublished lessons, inserts, and updates. It was applied in the separate Supabase test project, where member sequence checks passed. Production application remains pending.

- [ ] Extend the trigger to require all published lessons in every earlier published chapter.
- [ ] Reject progress writes for unpublished or unrelated lessons.
- [ ] Apply the rule to both inserts and updates.
- [ ] Add database tests for Christian and Religious variants.
- [ ] Test Chapter 1, later lessons, chapter boundaries, completed chapters, and unpublished content.

### 25. Enforce sequence in the audio endpoint

The lesson-audio route checks authentication and entitlement but does not check chapter or lesson sequence.

- [x] Apply `getBlockedChapterId` before serving audio.
- [x] Apply `getBlockedLessonId` before serving audio.
- [x] Return 403 for locked audio rather than revealing file state.
- [ ] Test direct URL requests for future chapters and lessons.

### 26. Review direct Supabase content access

Full-course entitlement currently permits reading all entitled lesson blocks even when UI navigation locks later chapters.

Live QA confirmed the new full-access test account, with zero progress records, can directly read 13 content blocks from a later chapter. The page and audio fixes do not close this direct database access path.

Product decision: enforce strict lesson order. A restrictive-policy migration for blocks, reflection prompts, pause cards, quizzes, and quiz questions passed isolated PostgreSQL checks and was applied in the separate Supabase test project. Member direct-access checks passed; author/admin and other content paths still need coverage before production use.

- [ ] Decide whether locks are a navigation rule or a strict content-security rule.
- [ ] If strict, encode sequence in RLS or move locked-content reads behind server APIs.
- [ ] Verify users cannot query future transcripts and lesson blocks directly.
- [ ] Document the chosen model.

## Stage 7 — Database reproducibility

### 27. Capture the complete live schema

The clean test project initially lacked `mentor_media`, `user_course_enrollments`, and Threads moderation tables. Local migrations now create those objects, but the production schema still needs a full comparison. A read-only migration dry run on 10 December 2026 reported the separate test database up to date.

- [ ] Link or initialise the Supabase project locally.
- [ ] Add `supabase/config.toml` where appropriate.
- [ ] Export the live schema without secrets or user data.
- [ ] Compare it with every migration in order.
- [ ] Add missing tables, indexes, constraints, grants, triggers, functions, storage buckets, and policies.
- [ ] Remove migration assumptions that depend on undocumented pre-existing objects.

### 28. Capture all audio database state in migrations

- [ ] Add a reproducible migration for Christian attachment.
- [ ] Add a reproducible migration for Religious attachment.
- [ ] Decide whether full transcript/alignment JSON belongs in migrations, seed artifacts, or a controlled import process.
- [ ] Record all 175 media-library rows reproducibly. Production has 174 lesson audio blocks plus one unattached "Founder Overview of Substance Abuse and Addiction" track.
- [ ] Record storage paths and lesson associations.
- [ ] Ensure migration filenames are ordered after required schema/content migrations.

### 29. Prove clean-environment restoration

- [x] Create a separate Supabase test project.
- [x] Run all migrations from zero in one clean pass on the separate Supabase test project. The first reset exposed persistent Storage buckets; bucket and policy statements were made repeatable. The final reset applied every migration successfully. Production application remains a separate reviewed step.
- [ ] Load required seed/content/audio metadata.
- [x] Copy the three private book PDFs and their published resource records into the separate test project. Signed downloads returned attachment responses; the unpaid test QA member sees three locked book cards and zero download links.
- [ ] Run integrity checks for 3 courses, 4 versions, 28 chapters, 210 lessons, 2,730 blocks, 174 lesson audio blocks, and 175 media-library/audio-track rows. The separate test project matches the first five counts; it has zero audio tracks and media-library rows because audio import is not reproducible yet.
- [ ] Confirm all RLS policies using anonymous, member, author, and admin sessions. Test-project member checks passed first-lesson access, locked later lessons and chapters, direct progress-write denial, next-lesson unlock, and anonymous media-metadata denial. Author/admin coverage remains.
- [ ] Document restore time and procedure.

## Stage 8 — Automated testing and operations

### 30. Repair authenticated QA credentials

Dedicated QA credentials are available; broader authenticated browser coverage remains open.

- [x] Create or repair a dedicated QA member. The supplied test account was created and sign-in verified.
- [x] Keep credentials outside Git. Test credentials are in the ignored local QA file.
- [ ] Grant controlled Chapter 1/full-course test states.
- Full-course access was granted to the dedicated QA member for both guidance paths without a payment record and verified through that member's authenticated session. A separate Chapter 1 state still needs testing.
- [ ] Rerun the member responsive suite.
- A separate test-project QA member (`theov2@gmail.com`) was created with no paid entitlement so the purchase flow can be tested. Login and profile were verified; its credentials are in the ignored local QA file. Real PayFast sandbox checkout still needs merchant credentials and a public HTTPS callback.

### 31. Add critical end-to-end tests

- [ ] Member registration and email confirmation.
- [ ] Login, logout, password reset, and disabled-user handling.
- [ ] Onboarding for Christian and Religious paths.
- [ ] R29 payment request, proof upload, review, and Chapter 1 entitlement.
- [ ] R50 upgrade and full-course entitlement.
- [ ] R79 full-course purchase.
- [ ] Chapter and lesson locks through UI and direct URLs.
- [ ] Audio playback, range requests, transcript alignment, and entitlement denial.
- [ ] Journal privacy and deletion.
- [ ] Resource/book locking and signed URLs.
- [ ] Admin payment review and audit trail.
- [ ] Admin audio preflight without spending credits on invalid input.
- [ ] Account deletion.

### 32. Add CI

- [x] Add GitHub Actions checks. The workflow has not yet run on GitHub.
- [ ] Run `npm ci`.
- [ ] Run TypeScript.
- [ ] Run ESLint.
- [ ] Run email-template tests.
- [ ] Run production build.
- [ ] Run unit/integration tests.
- [ ] Run migration validation.
- [ ] Run dependency audit and secret scanning.
- [ ] Prevent deployment when required checks fail.

Local checks on 10 December 2026: production build, TypeScript (during build), ESLint (0 errors, 21 image warnings), 16 release tests, 16 app and 2 Auth email templates, and `npm audit --audit-level=high` (0 vulnerabilities) passed. The GitHub workflow still needs its first remote run.

### 33. Add error monitoring and operational alerts

- [ ] Add server/client exception monitoring.
- [ ] Scrub journals, prompts, payment data, email addresses, and tokens from telemetry.
- [ ] Alert on payment-review failures, audio failures, email retry failures, authentication errors, and elevated 5xx responses.
- [ ] Add uptime checks for public pages and essential APIs.
- [ ] Define incident ownership and response steps.

### 34. Verify production configuration

Vercel CLI login was confirmed as `mymentordigitalsupport-debug`. Project `my-mentor-s-projects/my-mentor-msmr` owns `www.mymentor.digital`, uses this GitHub repository, and deploys `main` to production. The local repository is not linked; explicit project and scope flags were used for read-only inspection.

Production and preview variable names were inspected without revealing values. Production lacks `GROQ_API_KEY`, `CRON_SECRET`, and `ADMIN_NOTIFICATION_EMAIL`. The daily `/api/internal/email-retry` cron exists, but its route rejects requests when `CRON_SECRET` is absent. The AI route cannot call Groq after deployment without its key, and admin notification emails require `ADMIN_NOTIFICATION_EMAIL`. Preview also lacks these three variables. Local `.env.local` lacks `CRON_SECRET`; Groq is configured locally.

- [x] Identify and inspect the intended Vercel project with explicit CLI project and scope flags. Local linking remains optional.
- [ ] Verify preview and production environments separately.
- [ ] Verify Supabase URL and anon key.
- [ ] Verify service-role key remains server-only.
- [ ] Verify Resend key/from domain/admin email.
- [ ] Verify `CRON_SECRET` and scheduled retry authentication.
- [ ] Verify site URL/canonical host.
- [ ] Verify ElevenLabs variables are available only where admin generation is intended.
- [ ] Verify AI provider keys and endpoint.
- [ ] Rotate any key whose exposure is uncertain.

### 35. Verify backups and disaster recovery

- [ ] Confirm Supabase database backup/PITR policy.
- [ ] Confirm private storage backup strategy for books, payment proofs, and audio.
- [ ] Test restoration into a non-production environment.
- [ ] Document rollback for application deployment and migrations.
- [ ] Define acceptable data-loss and recovery-time targets.

## Stage 9 — Final acceptance and launch

### 36. Run full acceptance testing

- [ ] Chrome desktop/mobile.
- [ ] Safari/iPhone.
- [ ] Android Chrome.
- [ ] Keyboard-only navigation.
- [ ] Screen reader spot checks.
- [ ] Reduced-motion mode.
- [ ] Slow network and failed API behavior.
- [ ] Email deliverability.
- [ ] Payment review by a real admin.
- [ ] Both guidance paths from registration through completion.

### 37. Create the release candidate

- [ ] Confirm clean Git status.
- [ ] Confirm every intended migration is committed.
- [ ] Confirm no Markdown source books, credentials, proofs, artifacts, or private documents are staged.
- [ ] Tag the release candidate.
- [ ] Deploy to preview.
- [ ] Run smoke and end-to-end tests against preview.
- [ ] Obtain product, content, payment, privacy, and legal approval.

### 38. Production release

- [ ] Take/confirm a current backup.
- [ ] Apply reviewed migrations.
- [ ] Deploy the approved commit.
- [ ] Verify canonical domain, authentication, payments, course access, audio, resources, email, cron, admin, and monitoring.
- [ ] Monitor errors and payment activity closely after release.
- [ ] Keep rollback instructions ready.

## Launch blockers summary

Do not release until these are complete:

1. Paid Markdown sources removed from public access.
2. Dirty worktree cleaned and reviewed.
3. Complete reproducible database migrations created and tested.
4. Chapter/lesson sequencing enforced for database writes and audio access.
5. AI prompt privacy corrected and disclosed.
6. Account deletion corrected and completed.
7. Published empty resources/placeholders resolved.
8. Authenticated payment/course/audio flows pass end-to-end tests.
9. Production variables, backups, monitoring, and rollback verified.
10. Privacy, terms, and payment terms approved.

## Expected remaining effort

Estimated engineering work for a technical release candidate: **4–7 focused development days**. Legal/content review and final acceptance testing are additional.

# Uprooting Drug Abuse invitations

Each batch contains exactly 16 single-use links. Use one to verify registration and course access, and keep the remaining 15 for recipients. The recipient creates a new account with their own email and password, confirms their email when required by Supabase Auth, and completes onboarding. The invitation grants full access to both guidance versions without creating a payment record. Existing accounts cannot redeem these links.

## Deploy from Windows CMD

Run these commands from the repository. Replace `YOUR_PRODUCTION_PROJECT_REF` with the intended Supabase project reference. Sign in and link the project if needed.

```bat
cd /d "E:\Project Builds\MyMentor"
npx supabase login
npx supabase link --project-ref YOUR_PRODUCTION_PROJECT_REF
npx supabase db push --remote --dry-run
npx supabase db push --remote
```

Review pending migrations before applying them. Deploy the app after the database migration. Keep the existing Supabase email confirmation configuration and published course versions in place. Verify registration, email confirmation and onboarding with a staging invitation before generating the live batch. [Supabase migration workflow](https://supabase.com/docs/guides/local-development/cli-workflows)

## Generate 16 live links

Set `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY` in the ignored `.env.local` file for the intended deployment. Use its canonical HTTPS site URL and matching Supabase project. Keep the service-role key server-side.

```bat
npm run --silent invitations:generate -- --course "Uprooting Drug Abuse" --count 16
```

The command prints the 16 URLs and saves the same links under `private-documents\invitations`. Treat that file and the terminal output as private. Share one complete URL per recipient, including the part after `#`. Invitations expire after 30 days by default. Set `--expires-days` to an integer from 1 through 365 to change the expiration. Recipients should reopen the original URL if they reload the registration page before submitting.

## Revoke unused links

Use the generated file path. `--line` revokes the link at that line, starting from 1. Omitting `--line` revokes every unused link in the file. Redeemed links remain recorded as used, and revocation does not remove granted access.

```bat
npm run --silent invitations:revoke -- --file "private-documents\invitations\REPLACE_WITH_GENERATED_FILE.txt" --line 1
npm run --silent invitations:revoke -- --file "private-documents\invitations\REPLACE_WITH_GENERATED_FILE.txt"
```

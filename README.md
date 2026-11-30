# Welcome to your Lovable project

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS

## Deploy BNAK on a Node.js host

1. **Prepare the backend.** Connect the app to an existing BNAK Supabase backend or provision a separate Supabase project with the full BNAK schema and data. A new project needs the database functions, triggers, grants, row-level security policies, auth users and identities, and storage buckets and objects. Preserve account IDs and private document paths during migration. Verify the restored backend in staging before switching traffic.
2. **Configure auth.** Set the Supabase Site URL to the public HTTPS origin. Add the site's `/auth/callback`, `/auth`, and `/reset-password` URLs to the Supabase redirect allowlist. Enable Google in Supabase Auth, register the Supabase OAuth callback shown there in Google Cloud, and configure production email delivery. [Supabase Google setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
3. **Set environment variables.** Use [.env.example](.env.example) for the variable names. Supply the two `VITE_SUPABASE_*` values during the build. Supply the matching `SUPABASE_*` values and the Daraja configuration through the host's runtime environment. Keep the service-role key and Daraja credentials in the host's secret store. Use `MPESA_ENVIRONMENT=production` with production credentials for live payments.
4. **Build and start** on Node.js 22.12 or later in the Node.js 22 series.

   ```sh
   npm ci
   npm test
   npm run build:standalone
   npm start
   ```

   If the build and runtime run on separate machines, deploy the entire `.output/` directory and run `node .output/server/index.mjs` from its parent. Configure the host to route HTTPS traffic to the Node process on its assigned `PORT` (default 3000), including requests under `/api/`.
5. **Verify before cutover.** Test Google and email sign-in, password reset, account-scoped draft and document access, and M-Pesa receipt finalization. Keep `https://biasharandogo.com/api/public/mpesa/callback` routed to the deployment handling payments. The application currently uses that fixed callback address.

The Node.js build uses Supabase Auth for Google sign-in. Loan readiness calls the configured OpenAI Responses model directly. Parcel-agent notifications use the Meta WhatsApp Cloud API and verify Meta's signed delivery webhooks. Configure these services through the server environment, using [.env.example](.env.example). The public WhatsApp contact link works independently.

### Hostinger GitHub deployment

For Google's on-site sign-in button, set `VITE_GOOGLE_CLIENT_ID` to the Google OAuth web client ID enabled in Supabase Auth. Add `https://biasharandogo.com` to that client's **Authorized JavaScript origins** in Google Cloud and redeploy. Keep the client secret in Supabase. [Supabase Google sign-in guide](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)

Choose **Nitro**, Node.js **22.x**, repository root `./`, and package manager **npm**. Set the build command to `npm run build`, the output directory to `.output`, and the entry file relative to that directory to `server/index.mjs`. Set both public Supabase build variables and the corresponding server variables to the same project. Confirm the build log shows `preset: node-server`.

### Moving the production backend

The target is Supabase project `insflbmyazuzakfeuheb`. Keep the original Lovable database archive private. Check its object list with PostgreSQL 18 `pg_restore --list` and compare it against a read-only [database inventory](docs/supabase-inventory.sql). Use the migrations to review differences and dependencies. The archive is the source for historical data and the final schema it captured.

1. **Back up and inspect the production target.** Verify that the backup is readable before making changes. Compare archive extensions and platform-managed `auth` and `storage` objects with the destination versions. Restore app-owned schema, data, policies, grants, triggers and functions without replacing Supabase-managed schemas or using a blanket clean restore. Account for the profiles trigger when ordering Auth and profile imports.
2. **Preserve existing records.** Prepare a conflict report keyed by UUID, normalized Auth email and provider identity. Keep source UUIDs and links to profiles, drafts, memberships and payments. Resolve identity or row conflicts before import. Never use an unconditional upsert that overwrites target data. Reconcile changes after the backup before cutover.
3. **Transfer files and inventory jobs.** Copy actual private objects through supported Storage tooling, preserving bucket and object paths and verifying bytes and access. The archive has Storage metadata only. Compare both backend dashboards for deployed Edge Functions, cron jobs and secrets. This repo contains no `supabase/functions` source, so export any deployed-only functions separately and deploy them after reviewing their dependencies.
4. **Configure services.** Enable Google in the destination with the authorized site origin and Supabase OAuth callback. Set the Site URL to `https://biasharandogo.com` and allow `/auth/callback`, `/auth` and `/reset-password` on that origin. Reconfigure SMTP and other Auth settings and expect users to sign in again. Configure Daraja credentials on Hostinger and preserve `https://biasharandogo.com/api/public/mpesa/callback`. For Meta WhatsApp, use `https://biasharandogo.com/api/public/whatsapp/webhook`, subscribe to message status notifications, and verify the templates and webhook on test recipients. Keep provider secrets out of Git and browser environment variables.
5. **Verify before deploying.** Stop and obtain approval if existing records conflict, a destructive operation is required, or data loss is possible. Check table counts, foreign keys, profile creation, owner-scoped KYC draft reload, pending membership submission, payment history and callback rejection. Reconcile writes and pending payment callbacks before deploying the updated Hostinger app. [Supabase logical restore guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)

Deploy against the restored project on a staging URL. Verify that existing members can sign in and access their applications and private documents, that staff permissions still work, and that a verified payment can finalize. Coordinate the final data sync and the production domain switch so writes and Daraja callbacks go to the intended backend during cutover.

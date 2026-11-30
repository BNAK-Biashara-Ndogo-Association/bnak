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

The standalone build uses Supabase for Google sign-in. The loan-readiness AI and automated parcel-agent WhatsApp notifications still require separate Lovable gateway credentials. Both features report missing configuration when those credentials are absent. The public WhatsApp contact link works independently.

### Hostinger GitHub deployment

For Google's on-site sign-in button, set `VITE_GOOGLE_CLIENT_ID` to the Google OAuth web client ID enabled in Supabase Auth. Add `https://biasharandogo.com` to that client's **Authorized JavaScript origins** in Google Cloud and redeploy. Keep the client secret in Supabase. [Supabase Google sign-in guide](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)

Choose **Nitro**, Node.js **22.x**, repository root `./`, and package manager **npm**. Set the build command to `npm run build`, the output directory to `.output`, and the entry file relative to that directory to `server/index.mjs`. Add `VITE_BNAK_STANDALONE=true` to the build environment alongside the two public Supabase values. Confirm the build log shows `preset: node-server`.

### Moving the production backend

Restore a production database export into the destination Supabase project before connecting it to the live site. Include Auth users and identities, and transfer the private Storage objects separately while preserving bucket names and object paths. Configure Auth providers, redirect URLs, email delivery, and any database jobs or external callbacks in the destination. Expect users to sign in again if the projects use different signing keys. [Supabase restore guide](https://supabase.com/docs/guides/platform/clone-project)

Deploy against the restored project on a staging URL. Verify that existing members can sign in and access their applications and private documents, that staff permissions still work, and that a verified payment can finalize. Coordinate the final data sync and the production domain switch so writes and Daraja callbacks go to the intended backend during cutover.

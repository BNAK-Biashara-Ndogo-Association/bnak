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

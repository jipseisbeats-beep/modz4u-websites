# Modz 4 U — React Website

A deployable React + Vite website for Modz 4 U Streaming Services. It uses Supabase for managed authentication and PostgreSQL data. The website is independent of the future RTMP streaming server.

## Included

- Dark Modz 4 U branded landing page
- Email/password registration and login through Supabase Auth
- Protected user dashboard
- User profile settings
- Broadcaster workspace and channel creation/deletion
- Supabase SQL schema with Row Level Security (RLS)
- Vercel deployment configuration guidance

## 1. Requirements

- Node.js 20 or newer
- A free Supabase account/project: https://supabase.com/dashboard
- A Vercel account: https://vercel.com/

## 2. Set up Supabase

1. Create a Supabase project.
2. Open **SQL Editor** in the Supabase dashboard.
3. Open `supabase/schema.sql` from this project, copy all of it into the SQL Editor, and run it.
4. Open **Project Settings → API** (or **Data API** depending on the dashboard version).
5. Copy the Project URL and the public anon/publishable key.
6. In the project root, copy `.env.example` to `.env.local`.
7. Fill in the values:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY
```

Use only the public anon/publishable key in the browser. **Never put the Supabase service-role key in a `VITE_` variable or commit it to GitHub.**

8. In Supabase **Authentication → URL Configuration**, set the Site URL to your deployed Vercel URL after deployment. Add local and production redirect URLs as needed, for example `http://localhost:5173/**` and `https://YOUR-APP.vercel.app/**`.
9. For public launch, enable email confirmation under Authentication settings. Configure SMTP if you want reliable branded confirmation emails.

## 3. Run locally on Windows

Open PowerShell in this project folder:

```powershell
npm install
Copy-Item .env.example .env.local
notepad .env.local
npm run dev
```

Fill in `.env.local`, save, then visit the URL Vite prints (normally `http://localhost:5173`).

You can inspect the frontend without Supabase, but account registration, login, and database features require a configured Supabase project.

## 4. Deploy free on Vercel

1. Create a GitHub repository and upload this project (do not upload `.env.local`).
2. Sign in at https://vercel.com/ and choose **Add New → Project**.
3. Import the GitHub repository.
4. Framework preset: **Vite**. Build command: `npm run build`. Output directory: `dist`.
5. In Vercel **Project → Settings → Environment Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
6. Deploy. Add the resulting `https://...vercel.app` URL to Supabase Auth URL Configuration.

A custom domain is optional. Vercel provides a deployment subdomain.

## 5. Promote your own account to admin

The initial UI does not expose role editing. After you register, find your user UUID in Supabase **Authentication → Users**. Run this in SQL Editor, replacing the UUID:

```sql
update public.profiles
set role = 'admin'
where id = 'YOUR_AUTH_USER_UUID';
```

The current release uses the role only as a backend-ready profile field; a full admin management interface is not included yet.

## 6. Streaming server integration later

The website does not currently issue RTMP stream keys or claim to be a streaming server. This is intentional: private stream credentials must be issued and validated by a trusted server-side service, not generated in browser code. When the Debian LiveStreamingServerNet host is ready, add a protected backend/edge function to provision credentials, store only hashes, and connect broadcaster state to the streaming server. Keep RTMP port 1935 on the separate streaming host.

## Security notes

- Supabase RLS policies restrict profiles and channels to their owners.
- The browser receives only the Supabase public key; the service-role key must remain server-side.
- Never store raw stream keys, passwords, SSH private keys, or service-role secrets in this frontend repository.
- Before a public launch, configure email confirmation, SMTP, backups, and review Supabase Auth rate limits.

## Build check

```powershell
npm install
npm run build
```

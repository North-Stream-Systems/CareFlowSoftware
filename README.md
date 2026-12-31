# CareFlow marketing site

Public marketing site for CareFlow — a UK SaaS platform for domiciliary and
residential care providers. Built with Next.js 14 (App Router), TypeScript and
Tailwind CSS.

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Structure

- `app/` — routes: homepage, `/pricing`, `/about`, `/book-demo`, and the
  `/api/demo-request` placeholder endpoint.
- `components/layout` — header, footer, mobile nav.
- `components/sections` — homepage sections (hero, story, product, pricing, etc).
- `components/pricing`, `components/product`, `components/forms`, `components/ui` —
  shared building blocks.
- `lib/content` — hardcoded copy/config (founders, pricing, product modules, FAQs).
- `lib/fonts.ts`, `lib/site.ts` — font loading and site-wide config.

## Assets to swap in

- `public/logo.svg` — placeholder mark; replace with the real CareFlow logo.
- Founder avatars in `components/ui/Avatar.tsx` are initials placeholders; swap in
  real headshots.
- The pilot testimonial in `components/sections/SocialProof.tsx` is a labelled
  placeholder — replace once sign-off is confirmed.
- `/api/demo-request` currently logs submissions to the server console — wire it up
  to email/CRM before launch.

## Deploying

Deploy-ready for Vercel as-is (`vercel deploy` or via the Vercel dashboard).

## Private go-live plan (`/plan`)

A private task list at `/plan` with an account each for Cameron and Edward, and a summary email every Friday. Its tasks
are stored in Redis and never in this repository. The page stays switched off until the first
three rows are set in Vercel (Production), followed by a redeploy. The rest are only for the email:

| Setting | Value |
| --- | --- |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Added for you when you connect Upstash Redis from the Vercel Marketplace |
| `PLAN_PASSWORD_CAMERON` | Cameron's password, at least 8 characters |
| `PLAN_PASSWORD_EDWARD` | Edward's password, at least 8 characters |
| `CRON_SECRET` | Random text, at least 16 characters |
| `RESEND_API_KEY` | From resend.com, after verifying the sending domain |
| `PLAN_EMAIL_FROM` | e.g. `Go-live plan <plan@your-verified-domain>` |
| `PLAN_EMAIL_TO` | Comma-separated addresses that get the weekly email |

Changing a password signs that person out. The email runs at 16:00 UTC on Fridays
(`vercel.json`); on Vercel's Hobby plan it can arrive at any point in that hour.

# Portfolio Dashboard — Setup

The dashboard lives at `/admin` in this same app. It manages your work samples:
create projects, edit their copy, upload screenshots and demo videos, drag to
reorder, and publish or unpublish. The public site reads from the same database.

Everything below fits inside Supabase's free tier.

---

## 1. Create the Supabase project

1. Sign up at [supabase.com](https://supabase.com) and create a new project.
2. Pick a region close to you and save the database password somewhere safe.
3. Wait for provisioning to finish (about two minutes).

## 2. Create the tables

1. In the Supabase dashboard, open **SQL Editor → New query**.
2. Paste the entire contents of [`supabase/schema.sql`](supabase/schema.sql) and run it.

This creates the `projects` and `project_media` tables, the `portfolio` storage
bucket for your images, and the Row Level Security policies. Anonymous visitors
can only read published projects; every write requires a logged-in session.

The script is safe to run again later if you change the schema.

## 3. Create your admin account

1. Go to **Authentication → Users → Add user**.
2. Enter your email and a strong password, and tick **Auto confirm user**.
3. Go to **Authentication → Sign In / Providers** and turn **Allow new users to
   sign up** OFF. You're the only account that should ever exist.

## 4. Connect the app

1. Go to **Project Settings → API** and copy the **Project URL** and the
   **anon public** key.
2. Copy `.env.example` to `.env.local` and paste both values in:

```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

3. Restart the dev server, then open http://localhost:5173/admin and sign in.

The anon key is meant to be public — it's visible in the browser on every
Supabase site. Row Level Security is what actually protects your data, which is
why step 2 matters. Never put the **service_role** key in this file.

## 5. Deploy

In Vercel, go to **Settings → Environment Variables** and add the same two
variables for Production, Preview, and Development. Redeploy, and `/admin` works
on your live domain.

---

## How it works

Static content in `src/data/projects.ts` is still the fallback. If Supabase is
unconfigured, unreachable, or has no published projects, the site renders that
list instead — so the portfolio never shows an empty section.

Once you've added your real projects through the dashboard, you can delete the
placeholder entries from that file.

**Images** upload to the `portfolio` storage bucket and are served from
Supabase's CDN. Cover images look best at 1200×750 or larger.

**Videos** can either be uploaded directly (keep them small — the free tier
gives you 1GB of storage) or embedded by pasting a YouTube or Loom URL, which
costs no storage at all. Embeds are the better default for demo videos.

## Free tier limits

| | Free tier | Realistic portfolio usage |
|---|---|---|
| Database | 500 MB | A few hundred KB of text |
| Storage | 1 GB | ~100 screenshots |
| Bandwidth | 5 GB/month | Fine unless you go viral |
| Auth users | 50,000 | One (you) |

Free projects pause after 7 days with no database activity. Your live site
querying for projects counts as activity, so this only bites if the site gets
zero visitors for a full week. Unpausing is one click.

## Roadmap

Built so far:

- [x] Projects CMS with drag-and-drop ordering, media uploads, publish toggle

Planned next:

- [ ] Contact form actually saving submissions (it currently discards them)
- [ ] Messages inbox for managing client enquiries
- [ ] Section-level editing: reorder and toggle homepage sections, Shopify-style

# Ad Generator
Youtube Guide -> https://youtu.be/tSSQJlpHHqo?si=sCby2FDIWU7q_IjH

Internal tool for generating image ads at scale across multiple clients. Each client has a brand profile + persistent memory; the tool enhances briefs with brand context, generates with Nano Banana via fal.ai, lets you iterate conversationally, and fans the approved version out to four ad aspect ratios.

## Stack

- Next.js 14 (App Router) + TypeScript strict + Tailwind
- Supabase (Postgres + Auth + Storage)
- fal.ai (`fal-ai/nano-banana-2` + `/edit`)
- Anthropic Claude Haiku 4.5 — prompt enhancement, refinement, learning extraction

## One-time setup

### 1. Supabase

Create a project at [supabase.com](https://supabase.com/dashboard).

**Run the migration.** Open SQL Editor → paste the contents of `supabase/migrations/0001_init.sql` → Run. This creates the 5 tables, RLS policies, and Storage policies.

**Create 3 private Storage buckets** (Storage → New bucket, all with Public OFF):
- `logos`
- `references`
- `ads`

(The Storage RLS policies are already in the migration.)

**Auth.** Authentication → URL Configuration → Site URL `http://localhost:3000`, Redirect URLs `http://localhost:3000/**`. Then Authentication → Users → Add user → invite your email.

### 2. Environment variables

Copy `.env.local.example` to `.env.local` and fill in:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...        # never commit
ANTHROPIC_API_KEY=...                # console.anthropic.com/settings/keys
FAL_KEY=...                          # fal.ai/dashboard/keys
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 3. Install + run

```bash
npm install
npm run dev
```

Open `http://localhost:3000`, sign in via the magic-link flow.

## How to use

1. **Create a client** (`/clients/new`). Then go to `Edit brand` and fill in colors, logo, photography style, reference images.
2. **New ad** (sidebar) → pick the client → write a brief in plain English → choose the master aspect ratio → submit. The tool enhances the prompt with the brand profile and generates v1.
3. **Iterate.** In the workspace, type feedback in the box and hit Iterate (or ⌘/Ctrl+Enter). Each iteration becomes a new version — the version tree on the right shows the lineage. Click any version to view it.
4. **Rate** with thumbs up / down (optionally with a written note). The tool extracts a one-sentence learning and appends it to the client's persistent memory, which improves future ads for the same client.
5. **Approve & generate all sizes** when you have a winner. The tool reframes the master into the other 3 aspect ratios via Nano Banana edit. Download each from the All sizes panel.

## Project layout

```
app/
  (dashboard)/             # auth-gated pages (clients, brand editor, workspace)
  api/                     # route handlers (clients CRUD, projects SSE, etc.)
  auth/callback/           # magic-link callback
  login/                   # password + magic-link sign-in
components/
  ui/                      # shadcn-style primitives
  layout/                  # sidebar
  brand/                   # brand profile editor pieces
  ads/                     # workspace + version tree + feedback box + renders
lib/
  ai/                      # Anthropic prompts (enhance, refine, learn, summarize)
  fal/                     # fal client + generate / edit / outpaint
  storage/                 # signed URL helpers + URL→Supabase upload
  supabase/                # @supabase/ssr clients (browser + server + service)
  db/                      # typed query helpers used by server components
  types.ts, utils.ts, sse.ts
supabase/migrations/0001_init.sql
```

## Known scale caveats

- **Vercel function timeouts.** Fan-out is synchronous (~30–90s parallel). Fine on Vercel Pro; tight on hobby. To scale, switch fan-out to `fal.queue.submit()` + a polling endpoint — `ad_renders.status` is already designed for this.
- **No background jobs.** A killed tab during fan-out leaves `ad_renders` rows in `pending`. Manual SQL cleanup until a queue is added.
- **`learned_notes` race.** Two concurrent feedbacks can clobber each other. Fine for one user.
- **No rate limiting.** A UI loop bug would burn fal credits. Add a per-project per-minute guard before opening this to the team.
- **Reference image fan-in.** Capped at 5 in the prompt to prevent dilution. Edit `app/api/projects/route.ts` if you need more.
- **No prompt caching.** Add `cache_control: { type: 'ephemeral' }` on the brand-profile system block in `lib/ai/enhance-prompt.ts` once you exceed ~100 generations/day per client.

## Troubleshooting

- **"Failed to load image"** in the UI → the signed URL endpoint returned non-2xx. Check the browser console; usually means the `path` in the DB doesn't start with your `auth.uid()` (RLS rejection). Re-upload via the UI.
- **Fan-out always fails** → check `ad_renders.error` in Supabase. Most common cause: master image is gone from Storage.
- **`fetch failed`** in route logs → upstream fal/Anthropic call timed out. Re-run; the failed version row is cleaned up by the SSE error handler.

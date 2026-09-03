# Deploy BusinessOS — get a public URL

Goal: a real link you can open on your phone or send to someone. Two parts —
the **backend** (the brain + database) and the **frontend** (`app.html`, the screen).

You create the accounts (they need your login); everything else is copy-paste.
Budget ~20 minutes. Free tiers are enough to start.

---

## Part 1 — Backend on Railway (brain + database)

Railway runs the server and gives you a hosted Postgres + Redis.

1. Put this project on GitHub (Railway deploys from a repo):
   ```
   cd /Users/siva-0839/Claude/Projects/businessos-api
   git init && git add -A && git commit -m "BusinessOS"
   ```
   Create an empty repo on github.com, then follow its "push an existing repo" lines.

2. Go to **railway.app** → sign in with GitHub → **New Project** → **Deploy from GitHub repo** → pick this repo. Railway sees the `Dockerfile` and builds it.

3. In the project, click **+ New** → **Database** → **PostgreSQL**. Do it again → **Redis**. Railway auto-creates `DATABASE_URL` and `REDIS_URL`.

4. Open your **service → Variables** and add:
   ```
   JWT_SECRET   = (any long random text)
   PORT         = 3100
   ```
   `DATABASE_URL` and `REDIS_URL` are already provided by the database plugins —
   make sure the service can see them (Railway links them automatically in the same project).

5. Deploy. The container runs `prisma migrate deploy` on boot (creates all tables).
   When it's live, open **Settings → Networking → Generate Domain**. You now have a URL like:
   ```
   https://businessos-api-production.up.railway.app
   ```
   Test it: open `https://…up.railway.app/api` in a browser — you should see the JSON status.

6. Seed demo data + (optionally) apply RLS, once. Easiest: locally point Prisma at the
   hosted DB and run:
   ```
   DATABASE_URL="<the Railway Postgres URL>" npx prisma db seed
   DATABASE_URL="<the Railway Postgres URL>" psql "<the Railway Postgres URL>" -f prisma/rls.sql
   ```
   (RLS is optional for a single-business demo; the seed gives you the login account.)

---

## Part 2 — Frontend `app.html` (the screen)

The screen is one file. Easiest host is **Netlify Drop** — no account or build needed.

1. Go to **app.netlify.com/drop**.
2. Drag **`app.html`** onto the page. It gives you a URL instantly, e.g.
   `https://gentle-otter-1234.netlify.app/app.html`.
3. **Point it at your backend** by adding `?api=` once:
   ```
   https://gentle-otter-1234.netlify.app/app.html?api=https://businessos-api-production.up.railway.app
   ```
   The app remembers the backend after the first open, so from then on the plain URL works.

That link is your public app — open it on your phone, log in with `+919999999999`, done.

---

## Notes

- **CORS** is already open on the backend, so the Netlify page can call the Railway API.
- **Costs:** Railway and Netlify both have free starter tiers; a always-on backend may
  need Railway's small paid plan (a few dollars/month).
- **Custom domain** (e.g. `app.businessos.ai`): both Railway and Netlify let you add one
  in their settings later.
- To rename `app.html` to `index.html` on Netlify so the URL is cleaner
  (`…netlify.app` with no `/app.html`), just rename the file before dragging it.

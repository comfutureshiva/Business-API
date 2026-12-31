# Deploy on Render (free, no card, auto-wired)

Render reads `render.yaml` and creates the server + Postgres + Redis for you,
already connected. No manual variable linking (that's what broke on Railway).

## 1. Push the blueprint to GitHub
```
cd /Users/siva-0839/Claude/Projects/businessos-api
git add render.yaml
git commit -m "Add Render blueprint"
git push
```

## 2. Create everything on Render
1. Go to **render.com** → sign up / log in with **GitHub**.
2. Click **New +** → **Blueprint**.
3. Pick your **Business-API** repo → Render reads `render.yaml`.
4. Click **Apply**. Render now creates three things and links them:
   - `businessos-api` (the server, from your Dockerfile)
   - `businessos-db` (free Postgres)
   - `businessos-redis` (free Redis)
5. Wait for the web service to go **Live** (first build ~3–5 min). Migrations run
   automatically on boot, so all tables get created.

Your backend URL appears at the top of the `businessos-api` service, like:
```
https://businessos-api.onrender.com
```
Open `https://businessos-api.onrender.com/api` — you should see the JSON status.

## 3. Seed the demo data (once)
Render's Postgres has an **External** connection string.
- Open the `businessos-db` service → **Connections** → copy **External Database URL**.
- Then locally:
```
cd /Users/siva-0839/Claude/Projects/businessos-api
DATABASE_URL="PASTE_EXTERNAL_DATABASE_URL" npm run db:seed
```
You should see `✅ Seeded tenant "Ramesh Traders"`.

## 4. Frontend
Host `app.html` on **app.netlify.com/drop** (drag the file). Then open it once with
your backend attached:
```
https://YOUR-NETLIFY-NAME.netlify.app/app.html?api=https://businessos-api.onrender.com
```
Log in with `+919999999999`.

## Notes
- The free web service **sleeps after ~15 min idle**; the first request after a nap
  takes ~30–50s to wake. Fine for demos.
- Render's free Postgres is time-limited (it expires after ~30 days on the free plan);
  fine for testing, upgrade when you have real users.

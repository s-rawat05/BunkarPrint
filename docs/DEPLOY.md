# Deploying BunkarPrint

Three free services: **Supabase** (Postgres + private storage), a **Hugging Face Space** (API, Docker)
and **Vercel** (web). Allow about 30 minutes. Keys go only into these dashboards, never into git or chats.

## 0. Generate the secrets (once, on your own computer)

```bash
cd services/api && uv venv --python 3.11 .venv && uv pip install -e . && cd ../..
services/api/.venv/bin/python scripts/gen_signing_key.py
```

This prints `SIGNING_PRIVATE_KEY=…` (backend secret) and `NEXT_PUBLIC_SIGNING_PUBLIC_KEY=…` (public, for
Vercel). Also generate two long random strings for `ADMIN_BOOTSTRAP_KEY` and `IP_HASH_SALT`, for
example with `python -c "import secrets;print(secrets.token_urlsafe(32))"`.

## 1. Supabase

1. Create a project named `bunkarprint` (Free plan, Mumbai region if offered).
2. **Settings → Database → Connection string → URI**, pooler version (port 6543). Replace
   `[YOUR-PASSWORD]`; this is `DATABASE_URL`. The API accepts `postgresql://…` as is.
3. **Settings → API:** copy the Project URL (`SUPABASE_URL`) and the **service_role** key
   (`SUPABASE_SERVICE_ROLE_KEY`, backend only).
4. You don't need to create buckets: on first start the API creates two **private** buckets, `captures`
   and `features`.

## 2. API on Hugging Face Spaces

1. Create a write token at <https://huggingface.co/settings/tokens>.
2. In GitHub: **Settings → Secrets and variables → Actions**:
   - Secret `HF_TOKEN` = that token
   - Variable `HF_SPACE` = `<your-hf-username>/bunkarprint-api`
3. Run the **Deploy API to Hugging Face Spaces** workflow (Actions tab → Run workflow), or push to `main`.
   It creates the Docker Space and uploads `services/api`.
4. In the Space: **Settings → Variables and secrets**, add:

| Name | Kind | Value |
|---|---|---|
| `DATABASE_URL` | secret | Supabase pooler URI |
| `SUPABASE_URL` | secret | `https://<ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | secret | service_role key |
| `SIGNING_PRIVATE_KEY` | secret | from step 0 |
| `ADMIN_BOOTSTRAP_KEY` | secret | random string |
| `IP_HASH_SALT` | secret | random string |
| `STORAGE_BACKEND` | variable | `supabase` |
| `CORS_ORIGINS` | variable | `https://<your-app>.vercel.app` (comma-separate more origins) |
| `PUBLIC_APP_URL` | variable | `https://<your-app>.vercel.app` (printed into every QR code) |
| `PUBLIC_API_URL` | variable | `https://<your-hf-username>-bunkarprint-api.hf.space` |

5. Restart the Space. On boot it runs `alembic upgrade head` against Supabase. Check
   `https://<…>.hf.space/api/v1/health` → `"status":"ok","database":true,"storage":"supabase"`.

**Fallback: Render.** New → Web Service → this repo, root `services/api`, runtime Docker, instance Free.
Set the same environment variables with `PORT=10000`. Note that the free instance (0.1 CPU) makes each
verification slow.

## 3. Web on Vercel

> **Done:** project `bunkarprint` (team PRIME ERA) is linked to this repo with root directory `apps/web`,
> framework Next.js, Node 22, and deploys every push to `main` to <https://bunkarprint.vercel.app>.
> Preview deployments are behind Vercel Authentication; production is public. What remains is step 2
> below, then setting `NEXT_PUBLIC_API_URL` (and optionally `NEXT_PUBLIC_SIGNING_PUBLIC_KEY`) and
> redeploying. Use `https://bunkarprint.vercel.app` as `PUBLIC_APP_URL` and `CORS_ORIGINS` on the API.


1. **Add New → Project →** import `s-rawat05/BunkarPrint`. **Root directory: `apps/web`**. The framework
   is detected as Next.js.
2. Environment variables (Production and Preview):
   - `NEXT_PUBLIC_API_URL` = the Space URL (`https://<…>.hf.space`)
   - `NEXT_PUBLIC_SIGNING_PUBLIC_KEY` = from step 0
3. Deploy. Every push to `main` redeploys. If the Vercel URL differs from what you set in
   `PUBLIC_APP_URL` / `CORS_ORIGINS`, update the Space variables and restart it.

## 4. Seed the demo cooperative

```bash
services/api/.venv/bin/python scripts/seed_demo.py \
  --api https://<…>.hf.space --admin-key '<ADMIN_BOOTSTRAP_KEY>' --app-url https://<your-app>.vercel.app
```

This prints the **demo cooperative key** once. Paste it into `/console` and keep it out of git and
public chats. It creates "Demo Cooperative (sample data)" with three Sample-profile weavers and four
pieces enrolled from synthetic textures (labelled as such everywhere).

For the live phone demo, **register one real piece of cloth** in `/console/register` with a printed tag,
because the seeded pieces are synthetic and real photos won't match them.

## 5. Smoke tests against production

```bash
services/api/.venv/bin/python scripts/smoke_test.py --api https://<…>.hf.space \
  --app-url https://<your-app>.vercel.app --piece <first seeded BP-ID> --seed-index 0

cd apps/web && E2E_BASE_URL=https://<your-app>.vercel.app E2E_API_URL=https://<…>.hf.space \
  E2E_ADMIN_KEY='<ADMIN_BOOTSTRAP_KEY>' npx playwright test --trace off
```

Both send `X-Test-Run: 1`, so their records are excluded from public stats and can't flag real pieces.
The E2E suite creates an "E2E Cooperative (test)" each run.

## 6. After collecting real photos

```bash
make eval   # evaluates data/swatches, rewrites thresholds.json + README, commits, pushes → API redeploys
```

Then redeploy the web app (push, or redeploy in Vercel) so `/about` shows the new results.

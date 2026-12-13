# EquityAtlas-NSE-Market-Intelligence

## Deploying to Vercel

This repository is configured as one Vercel project serving the frontend and
the FastAPI API on the same domain.

1. In Vercel, set **Root Directory** to the repository root (not `frontend` or
   `backend`). Keep the Vercel Build Command and Output Directory unset so
   `vercel.json` can build and route both applications.
2. Create a persistent PostgreSQL database and add its connection string as
   `DATABASE_URL` in the Vercel project's Production and Preview environments.
   The app also accepts Vercel's `POSTGRES_URL` variable. The connection string
   may use either `postgres://` or `postgresql://`.
3. Add `JWT_SECRET_KEY` to those same environments. Generate a unique value
   locally with `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
   Keep it private and do not commit it.
4. Redeploy after setting the environment variables. New users can register on
   the site; the local demo account is deliberately not created in production.

The health endpoint is available at `/api/health`. Local development continues
to use `backend/equityatlas.db`; Vercel requires PostgreSQL because serverless
function filesystems are not persistent. A newly created PostgreSQL database
starts with the required schema and sectors, but existing user accounts and
stock rows are not migrated automatically.

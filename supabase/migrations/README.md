# Supabase migrations (already applied to project `vsxrvnhqafnvxsxaovuv`)

1. `kavora_core_schema` — tables `profiles`, `articles`, `videos`, `settings`, RLS policies, `increment_view()` RPC, Storage bucket `media`.
2. `youtube_auto_sync_cron` — `pg_cron` job `kavora-youtube-sync` (every 30 min) that calls
   `POST /functions/v1/api/youtube-sync` with header `x-cron-secret: <CRON_SECRET>`.

Edge Functions: `supabase/functions/api` (public, read-only) and `supabase/functions/studio` (staff-only actions).
Function secrets: `GH_TOKEN`, `GH_REPO`, `CRON_SECRET` (Dashboard → Edge Functions → Secrets).
Secrets are never stored in this public repo.

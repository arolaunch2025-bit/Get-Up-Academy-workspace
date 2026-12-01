# Supabase migration history

Project: `uezowcgjenhblbjcghsf` (`get-up workspace`, `eu-west-1`).

The first database migration was applied directly through the Supabase migration API:

- Version: `20261201140510`
- Name: `workspace_core_schema`
- Remote state: applied successfully; confirmed in Supabase migration history.

**Important:** the SQL source file has not yet been reconstructed in this repository. Do not run `supabase migration up` against this repository until the baseline has been reconciled. Recover the authoritative schema using `supabase link --project-ref uezowcgjenhblbjcghsf` followed by `supabase db pull`, inspect the generated diff, then commit the resulting baseline and align the local migration history with the remote version. Never reapply the core schema migration.

For status checks after an interruption, consult `docs/MIGRATIONS.md` and compare the remote migration version before continuing.

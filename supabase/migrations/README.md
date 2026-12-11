# Supabase migration history

Project: `uezowcgjenhblbjcghsf` (`get-up workspace`, `eu-west-1`).

The first database migration was applied directly through the Supabase migration API:

- Version: `20261201140510`
- Name: `workspace_core_schema`
- Remote state: applied successfully; confirmed in Supabase migration history.

**Important:** the SQL source file has not yet been reconstructed in this repository. Do not run `supabase migration up` against this repository until the baseline has been reconciled. Recover the authoritative schema using `supabase link --project-ref uezowcgjenhblbjcghsf` followed by `supabase db pull`, inspect the generated diff, then commit the resulting baseline and align the local migration history with the remote version. Never reapply the core schema migration.

For status checks after an interruption, consult `docs/MIGRATIONS.md` and compare the remote migration version before continuing.


## Évolutions des classeurs — 10 décembre 2026

Migrations distantes appliquées :
- `20261210183605_add_theoretical_practical_workbook_modes_and_hierarchical_rows` : modes théorique/pratique, domaine, hiérarchie des lignes, archivage et amorçage automatique des deux classeurs minimum.
- `20261210184208_seed_agriculture_market_gardening_marketing_mission_and_workbooks` : mission consolidée Agriculture et maraîchage, modèle marketing 20 colonnes, quatre classeurs et catalogue hiérarchique.
- `20261210190040_seed_agriculture_market_gardening_marketing_mission_and_workbooks` : seconde exécution idempotente du seed, conservée dans l'historique distant.
- `20261210190250_backfill_theoretical_practical_workbooks_for_all_missions` : paire minimale théorique/pratique pour les missions historiques.

Le seed est idempotent et ne duplique pas la mission, les colonnes ni les éléments déjà créés.

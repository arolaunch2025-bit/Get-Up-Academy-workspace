# Suivi des migrations Supabase

Projet : uezowcgjenhblbjcghsf (get-up workspace, eu-west-1).

## Migration appliquée
- Version : 20261201140510
- Nom : workspace_core_schema
- État : appliquée avec succès le 1er décembre 2026.
- Périmètre : profils, membres, huit espaces, tâches, études, bibliothèque, experts, programmes, communication, partenariats, qualité, décisions, commentaires, pièces jointes, journal d'activité, RLS et bucket privé workspace-files.

## Reprise après rate limit
1. Consulter Supabase → Database → Migrations ou appeler list_migrations.
2. Si workspace_core_schema apparaît, ne pas la rejouer.
3. Vérifier les tables avec list_tables en mode verbose.
4. Contrôler les advisors / issues de sécurité.
5. Toute évolution reçoit un nouveau fichier numéroté ; ne jamais modifier une migration déjà appliquée.

**Attention :** le SQL source de la migration initiale doit encore être récupéré par `supabase db pull` et réconcilié dans le dépôt. Voir `supabase/migrations/README.md`. Ne pas lancer les migrations CLI depuis ce dépôt avant cette réconciliation.

Deux migrations sont maintenant enregistrées :\n- 20261201140510 — workspace_core_schema (schéma initial)\n- 20261201140954 — workspace_members_policy_cleanup (regroupement des politiques SELECT des membres)
- 20261201141019 — workspace_approval_guard (historique de la première règle de validation, désormais retirée)\n- 20261201152313 — simplify_workspace_onboarding (inscription automatique, rattrapage des comptes existants et collaboration simplifiée)
- 20261201152507 — simplify_workspace_storage_access (gestion des fichiers partagés par les membres)\n\nVoir INITIAL_ADMIN.md pour l'amorçage du premier administrateur.

- 20261201153259 — work_item_workspaces_and_workbooks (espaces de mission, classeurs, colonnes, lignes, cellules et sources)
- 20261201154022 — workbook_cell_integrity_guard (cohérence entre les lignes et les colonnes d'un classeur)

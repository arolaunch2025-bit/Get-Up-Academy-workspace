# Suivi des migrations Supabase

Projet : `uezowcgjenhblbjcghsf` (get-up workspace, eu-west-1).

## Historique distant confirmé

| Version | Migration | Objet |
|---|---|---|
| 20261201140510 | workspace_core_schema | Schéma initial, huit espaces, tables métier, RLS et stockage |
| 20261201140954 | workspace_members_policy_cleanup | Simplification des politiques SELECT des membres |
| 20261201141019 | workspace_approval_guard | Première règle de validation, ensuite retirée |
| 20261201152313 | simplify_workspace_onboarding | Inscription automatique, rattrapage des comptes Auth et collaboration simplifiée |
| 20261201152507 | simplify_workspace_storage_access | Accès collaboratif aux fichiers partagés |
| 20261201153259 | work_item_workspaces_and_workbooks | Espaces de mission, classeurs, colonnes, lignes, cellules et sources |
| 20261201153639 | workbook_cell_integrity_guard | Cohérence des lignes et colonnes d'un classeur |

## Important : baseline initiale

Le SQL source de la migration initiale `20261201140510` doit encore être récupéré par `supabase db pull` et réconcilié dans ce dépôt. Voir `supabase/migrations/README.md`. Ne pas lancer les migrations CLI depuis ce dépôt avant cette réconciliation.

## Règles de maintenance

1. Ne jamais rejouer une migration déjà appliquée.
2. Toute évolution reçoit un nouveau fichier numéroté.
3. Ne jamais modifier le contenu d'une migration déjà appliquée.
4. Comparer systématiquement les versions locales et distantes avant toute commande de migration.
5. Conserver une table par concept métier ; ne pas compresser les domaines en tables génériques.

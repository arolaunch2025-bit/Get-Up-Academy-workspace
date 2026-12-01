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
- 20261201141019 — workspace_approval_guard (réservation des statuts de validation, qualification et publication aux administrateurs)\n\nVoir INITIAL_ADMIN.md pour l'amorçage du premier administrateur.

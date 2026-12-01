# Get-Up Workspace

Application interne de coordination de Get-Up Academy.

## Stack
- React + TypeScript + Vite
- Supabase Auth, PostgreSQL, Row Level Security et Storage
- Interface responsive, fond blanc, bleu / rouge / doré.

## Démarrage
1. Copier `.env.example` vers `.env.local`.
2. Renseigner `VITE_SUPABASE_URL` et `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Installer les dépendances avec `npm install`.
4. Lancer `npm run dev`.

## Accès initial
Les inscriptions publiques ne sont pas activées dans l'interface. Créer le premier utilisateur dans Supabase Auth, puis lui attribuer le rôle administrateur en exécutant la requête indiquée dans `docs/INITIAL_ADMIN.md`. L'administrateur peut ensuite créer les comptes collaborateurs depuis Supabase Auth et les ajouter à `workspace_members`.

## Migrations
Les migrations sont versionnées dans `supabase/migrations`. Consulter `docs/MIGRATIONS.md` avant toute application manuelle. Ne jamais appliquer une migration déjà enregistrée dans l'historique Supabase.

## Sécurité
Les tables exposées sont protégées par RLS. La clé publishable peut être utilisée dans le navigateur ; ne jamais placer une clé `service_role` ou `sb_secret` dans le frontend ni dans Git.

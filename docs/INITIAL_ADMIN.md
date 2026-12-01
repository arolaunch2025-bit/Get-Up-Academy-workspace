# Initialiser le premier administrateur

1. Créer un utilisateur dans Supabase Dashboard → Authentication → Users.
2. Copier son UUID puis exécuter cette requête en remplaçant l'UUID :

```sql
insert into public.workspace_members (user_id, role, is_active)
values ('00000000-0000-0000-0000-000000000000', 'admin', true)
on conflict (user_id) do update set role = 'admin', is_active = true;
```

Pour ajouter un collaborateur, créer son utilisateur Auth puis l'ajouter à workspace_members avec le rôle collaborator. Les inscriptions publiques restent désactivées.

# Authentification Get-Up Workspace

## Règle d'accès

- Toute personne qui crée un compte dans l'interface est ajoutée automatiquement à `workspace_members`.
- Le premier compte actif est administrateur initial.
- Les comptes suivants sont des collaborateurs.
- Les membres actifs partagent les données de travail.
- Il n'est plus nécessaire d'ajouter manuellement les utilisateurs dans la table des membres.

## Réglages Supabase à vérifier

Dans le projet `get-up workspace` :

1. Ouvrir **Authentication → Settings → User Signups**.
2. Activer **Allow new users to sign up / Enable Sign Ups**.
3. Choisir le comportement de confirmation e-mail :
   - activé : l'utilisateur confirme son adresse avant sa première connexion ;
   - désactivé : il peut se connecter immédiatement après l'inscription.
4. Vérifier que le fournisseur **Email** est activé.

Le formulaire de connexion propose également **Mot de passe oublié ?**. Pour un compte créé manuellement dans le Dashboard Supabase sans mot de passe connu, utiliser ce lien pour en définir un.

## Fonctionnement technique

Le trigger `on_auth_user_created` crée le profil et l'adhésion au workspace dès la création du compte Auth. Une migration de rattrapage ajoute aussi les utilisateurs Auth qui existaient avant l'activation de cette règle.

Les policies RLS restent activées : elles autorisent les opérations aux membres actifs du workspace. Elles ne bloquent plus les collaborateurs sur la base d'un rôle administrateur.

# Consolidation du Workspace — Projet Compétences pratiques

Date de l'audit : 10 décembre 2026
Périmètre : projet `practical-skills` dans Supabase.

## Objectif

Réduire les missions répétées par niche, sans perdre les informations déjà saisies. Les domaines et sous-niches sont représentés dans des classeurs hiérarchiques ; les missions portent un objectif de travail commun au sous-projet.

## État observé

Le projet contient 9 sous-projets et 212 missions actives :
- Transformation alimentaire : 18 missions, 3 niches.
- Business en ligne : 36 missions, 6 niches.
- Expertise professionnelle : 12 missions, 2 niches.
- Artisanat : 31 missions, 5 niches.
- Métiers techniques : 42 missions, 7 niches.
- Aviculture : 24 missions, 4 niches.
- Pisciculture : 6 missions, 1 niche.
- Agriculture et maraîchage : 31 missions actives et 6 anciennes missions archivées ; 1 mission marketing consolidée, 12 missions experts, 6 partenariats, 6 programmes, 6 bibliothèques et 6 communications.
- Finance et comptabilité : 12 missions, 2 niches.

Pour les huit sous-projets non encore consolidés, les missions suivent six familles répétées pour chaque niche :
1. Étude marketing.
2. Identification, vérification et recrutement des experts.
3. Identification et développement des partenariats.
4. Conception de programmes éducatifs.
5. Création et documentation de la bibliothèque de connaissances.
6. Communication — podcasts et interviews.

## Architecture cible proposée

Pour chaque sous-projet, créer une mission de domaine par famille d'objectif (six missions lorsque les six familles existent). Chaque mission reçoit :
- un classeur « Études théoriques » ;
- un classeur « Études pratiques » ;
- un ou plusieurs classeurs opérationnels spécialisés selon l'objectif (segments/personas, experts, partenariats, programmes, ressources, sujets éditoriaux).

Les niches et sous-niches sont des lignes hiérarchiques dans les classeurs, pas des missions autonomes. Les classeurs opérationnels réutilisent les colonnes déjà définies dans les classeurs actuels, avec des colonnes de traçabilité : niche/élément, mission source, description source, date de migration et statut de vérification.

## Règles de migration et de conservation

1. Inventorier les missions et leurs classeurs avant toute modification.
2. Créer les missions de domaine et les classeurs cibles.
3. Copier les briefs complets des missions sources dans les lignes correspondantes, en conservant leur texte intégral et leur identifiant source.
4. Comparer les comptes et contrôler les données migrées.
5. Archiver les missions individuelles et les relier à leur mission de domaine.
6. Ne supprimer aucune mission source avant validation explicite de la complétude et de la possibilité de retrouver son historique.

## Sous-projets et niches déjà enregistrés

- Transformation alimentaire : Pâtisserie et cuisine spécialisée ; Jus, yaourts et glaces ; Produits alimentaires locaux.
- Business en ligne : Création de contenu ; Crypto-monnaies ; E-commerce ; Import-export ; Produits digitaux ; Trading.
- Expertise professionnelle : Gestion de projet ; Juridique.
- Artisanat : Bijouterie ; Cordonnerie et maroquinerie ; Couture et stylisme ; Menuiserie et ébénisterie ; Savonnerie semi-industrielle.
- Métiers techniques : Carrelage, peinture et finitions ; Électricité bâtiment ; Froid et climatisation ; Installation solaire ; Plomberie ; Réparation de téléphones/électronique ; Soudure et métallerie.
- Aviculture : Dindon ; Pintade améliorée ; Poule pondeuse ; Poulet de chair.
- Pisciculture : Élevage de poisson.
- Agriculture et maraîchage : Agriculture et cultures vivrières/de rente ; maraîchage et ses familles de légumes.
- Finance et comptabilité : Comptabilité et contrôle ; Finance et comptabilité.

## Périmètre de cette étape

Ce document fixe le plan de migration. Il ne supprime aucune donnée et ne prétend pas que les 212 missions ont déjà été migrées.

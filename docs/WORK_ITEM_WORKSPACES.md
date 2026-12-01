# Espaces de travail par mission

## Principe produit

Get-Up Workspace n'est pas une simple liste de tâches. Une mission est un dossier de travail vivant qui contient le contexte, les consignes, les classeurs, les fiches collectées, les sources et les notes de l'équipe.

Exemple : « Identifier des artisans au Burkina Faso ».

La mission contient :
- un objectif et un résultat attendu ;
- des notes de méthode ;
- un ou plusieurs classeurs ;
- des lignes correspondant aux personnes identifiées ;
- des colonnes propres à l'étude (nom, métier, région, ville, téléphone, e-mail, profil, statut) ;
- une ou plusieurs sources liées à chaque personne ;
- un statut, une priorité et une échéance.

## Architecture frontend

Le domaine est isolé dans `src/features/work-items/` :

- `types.ts` : types de mission, classeur, colonne, ligne, cellule et source ;
- `workbook-service.ts` : opérations réutilisables de création de classeur, colonnes, lignes et cellules ;
- `WorkItemsPage.tsx` : liste, recherche et création des missions ;
- `WorkItemDetail.tsx` : espace détaillé d'une mission ;
- `WorkbooksTable.tsx` : tableaux dynamiques et sources associées.

Chaque espace métier de navigation filtre les missions par `module_key`. Le tableau de bord peut afficher toutes les missions.

## Architecture Supabase

Les tables sont séparées par concept métier :

- `work_item_spaces` : contenu de travail associé à une mission ;
- `workbooks` : classeurs d'une mission ;
- `workbook_columns` : structure et types des colonnes ;
- `workbook_rows` : fiches / entrées ;
- `workbook_cells` : valeurs des cellules ;
- `workbook_row_sources` : sources attachées à chaque fiche.

Les suppressions suivent les relations de propriété avec `ON DELETE CASCADE`. Les six tables ont RLS activé et des politiques de collaboration pour les membres actifs. Un trigger crée automatiquement l'espace de travail lorsqu'une mission est créée. Un trigger de contrôle interdit d'associer une cellule à une ligne et une colonne provenant de classeurs différents.

## Modèles initiaux

- **Répertoire de personnes** : nom complet, métier/spécialité, région, ville/localité, téléphone, e-mail, profil/réseau social, statut de recherche.
- **Registre de recherche** : sujet/constat, zone géographique, résultat, source principale, fiabilité, date de collecte.
- **Tableau vierge** : aucune colonne imposée ; le collaborateur définit la structure.

Les colonnes peuvent être ajoutées et renommées. Les classeurs peuvent être renommés. Les cellules sont éditables directement dans le tableau. Les sources peuvent être ajoutées à chaque ligne.

## Évolutions prévues

- import/export CSV et XLSX ;
- filtres et tris multi-colonnes ;
- vues Kanban et fiches détaillées ;
- édition/suppression des sources et options des colonnes de type liste ;
- commentaires, pièces jointes et historique par mission ;
- modèles de classeurs réutilisables par domaine ;
- collaboration en temps réel et suivi des modifications.

Ces évolutions doivent conserver les tables métier distinctes et être ajoutées par migrations numérotées, sans modifier les migrations déjà appliquées.

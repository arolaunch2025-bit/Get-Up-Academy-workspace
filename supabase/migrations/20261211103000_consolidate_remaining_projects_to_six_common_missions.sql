-- Definitive consolidation of the four remaining projects: six common work-item families per active subproject.
-- Source missions are converted into hierarchical workbook rows before deletion.
-- The migration keeps all non-empty workbooks, rows, cells, activity and planning records.

alter table public.evolution_plan_items
  add column if not exists migrated_to_work_item_id uuid
  references public.work_items(id) on delete set null;

create index if not exists evolution_plan_items_migrated_to_idx
  on public.evolution_plan_items(migrated_to_work_item_id)
  where migrated_to_work_item_id is not null;

insert into public.workspace_modules(module_key,name,description,sort_order)
values ('experts','Recrutement des experts',
  'Identification, vérification, évaluation et recrutement des experts et personnes ressources.',
  (select coalesce(max(sort_order),0)+1 from public.workspace_modules))
on conflict (module_key) do update
set name=excluded.name, description=excluded.description;

update public.workspace_modules
set name='Recrutement des partenariats',
    description='Identification et développement des partenariats commerciaux, institutionnels, techniques, financiers et stratégiques.'
where module_key='partnerships';

create table if not exists public.work_item_migration_map (
  source_work_item_id uuid primary key,
  source_subproject_id uuid not null,
  source_title text not null,
  source_module_key text not null,
  family_key text not null,
  niche_label text not null,
  target_work_item_id uuid not null references public.work_items(id) on delete cascade,
  migrated_at timestamptz not null default now()
);

create index if not exists work_item_migration_map_target_idx
  on public.work_item_migration_map(target_work_item_id);

comment on table public.work_item_migration_map is
  'Trace technique des identifiants de missions converties; ne contient pas de copie des missions ni de leurs contenus.';

create temporary table _guw_families (
  family_key text primary key,
  module_key text not null,
  title_prefix text not null,
  goal text not null,
  sort_order integer not null
) on commit drop;

do $$
begin
  if (select count(*) from public.academy_subprojects
      where project_id in ('74a24d69-2afb-4035-9b09-bac1c5e7ddd6','4cc87f77-52d9-48cd-92ac-ff73fa125176','866bbaa6-9e07-45c4-865d-81ae7e08fd7f','4a0476cc-f836-495c-9e84-3577a9be0bdc') and is_active=true) <> 28 then
    raise exception 'Migration interrompue: les quatre projets ne comptent pas exactement 28 sous-projets actifs.';
  end if;
end $$;

insert into _guw_families(family_key,module_key,title_prefix,goal,sort_order) values
('marketing','research','Études marketing',
 'Étudier les marchés, domaines, niches, sous-niches, besoins, problèmes, produits, clients, concurrence, prix, opportunités et contraintes en distinguant hypothèses documentaires et constats de terrain.',1),
('experts','experts','Recrutement des experts',
 'Identifier, rechercher, vérifier, évaluer et recruter les experts, professionnels, formateurs et personnes ressources; documenter preuves, contacts, compétences, disponibilité et conditions.',2),
('partnerships','partnerships','Recrutement des partenariats',
 'Identifier et développer les partenariats commerciaux, institutionnels, techniques, financiers et stratégiques; documenter interlocuteurs, complémentarités, propositions et accords.',3),
('library','library','Bibliothèque de connaissances',
 'Collecter, organiser, documenter et structurer les connaissances, ressources, références, sources, auteurs, preuves et droits.',4),
('programs','programs','Conception des programmes éducatifs',
 'Concevoir les programmes, parcours, formations, modules, leçons, activités, évaluations et projets pédagogiques.',5),
('communication','communication','Communication',
 'Organiser les podcasts, interviews, publications, médias, contenus, campagnes, calendrier éditorial et actions de communication.',6);

create temporary table _guw_targets (
  subproject_id uuid not null,
  subproject_title text not null,
  family_key text not null,
  module_key text not null,
  target_title text not null,
  target_work_item_id uuid,
  target_space_id uuid,
  primary key(subproject_id,family_key)
) on commit drop;

insert into _guw_targets(subproject_id,subproject_title,family_key,module_key,target_title)
select sp.id,sp.title,f.family_key,f.module_key,
  f.title_prefix || ' — ' || sp.title
from public.academy_subprojects sp
cross join _guw_families f
where sp.project_id in ('74a24d69-2afb-4035-9b09-bac1c5e7ddd6','4cc87f77-52d9-48cd-92ac-ff73fa125176','866bbaa6-9e07-45c4-865d-81ae7e08fd7f','4a0476cc-f836-495c-9e84-3577a9be0bdc')
  and sp.is_active=true;

insert into public.work_items(title,description,module_key,status,priority,created_by,subproject_id,is_archived)
select t.target_title,f.goal,t.module_key,'todo','high',
  (select w.created_by from public.work_items w
   where w.subproject_id=t.subproject_id order by w.created_at,w.id limit 1),
  t.subproject_id,false
from _guw_targets t
join _guw_families f on f.family_key=t.family_key
where not exists (
  select 1 from public.work_items existing
  where existing.subproject_id=t.subproject_id
    and existing.module_key=t.module_key
    and existing.title=t.target_title
);

update _guw_targets t
set target_work_item_id=w.id
from public.work_items w
where w.subproject_id=t.subproject_id
  and w.title=t.target_title;

update _guw_targets t
set target_space_id=s.id
from public.work_item_spaces s
where s.work_item_id=t.target_work_item_id;

do $$
declare
  v_unmapped integer;
  v_source_count integer;
  v_remaining integer;
  v_bad integer;
  v_book record;
  v_domain_row uuid;
  v_niche_row uuid;
  v_niche_column uuid;
  v_description_column uuid;
  v_total_rows integer;
  v_root_rows integer;
  v_created_by uuid;
  v_description text;
begin
  if exists(select 1 from _guw_targets where target_work_item_id is null or target_space_id is null) then
    raise exception 'Migration interrompue: une mission cible ou son espace de travail manque.';
  end if;

  create temporary table _guw_sources on commit drop as
  select w.id source_work_item_id,w.subproject_id,sp.title subproject_title,
    w.title source_title,w.module_key source_module_key,w.description source_description,
    case
      when w.title like 'Étude marketing — %'
        or w.title like 'Étude de cadrage — %'
        or w.title like 'Étude et cadrage de la sous-niche — %'
        or w.title='Etudes des besoins en éducation des enfants' then 'marketing'
      when w.title like 'Identifier, vérifier et recruter des experts — %'
        or w.title='Identifier des artisant' then 'experts'
      when w.title like 'Identifier et développer des partenariats — %' then 'partnerships'
      when w.title like 'Créer et documenter la bibliothèque de connaissances — %' then 'library'
      when w.title like 'Concevoir un programme éducatif orienté résultat — %'
        or w.title like 'Concevoir le parcours complet — %' then 'programs'
      when w.title like 'Communication — podcasts et interviews — %' then 'communication'
      else null
    end family_key,
    case
      when w.title='Identifier des artisant' then 'Artisans à identifier'
      when w.title='Etudes des besoins en éducation des enfants' then 'Besoins en éducation des enfants'
      else coalesce(
        nullif(trim(substring(w.description from '(?m)^NICHE\s*:\s*([^\r\n]+)')),''),
        nullif(trim(regexp_replace(w.title,
          '^(Étude marketing|Étude de cadrage|Étude et cadrage de la sous-niche|Identifier, vérifier et recruter des experts|Identifier et développer des partenariats|Créer et documenter la bibliothèque de connaissances|Concevoir un programme éducatif orienté résultat|Concevoir le parcours complet|Communication — podcasts et interviews) — ',
          '')),''),
        sp.title
      )
    end niche_label,
    t.target_work_item_id,t.target_space_id,w.created_by
  from public.work_items w
  join public.academy_subprojects sp on sp.id=w.subproject_id
  left join _guw_targets t on t.subproject_id=w.subproject_id
    and t.family_key=case
      when w.title like 'Étude marketing — %'
        or w.title like 'Étude de cadrage — %'
        or w.title like 'Étude et cadrage de la sous-niche — %'
        or w.title='Etudes des besoins en éducation des enfants' then 'marketing'
      when w.title like 'Identifier, vérifier et recruter des experts — %'
        or w.title='Identifier des artisant' then 'experts'
      when w.title like 'Identifier et développer des partenariats — %' then 'partnerships'
      when w.title like 'Créer et documenter la bibliothèque de connaissances — %' then 'library'
      when w.title like 'Concevoir un programme éducatif orienté résultat — %'
        or w.title like 'Concevoir le parcours complet — %' then 'programs'
      when w.title like 'Communication — podcasts et interviews — %' then 'communication'
      else null
    end
  where sp.project_id in ('74a24d69-2afb-4035-9b09-bac1c5e7ddd6','4cc87f77-52d9-48cd-92ac-ff73fa125176','866bbaa6-9e07-45c4-865d-81ae7e08fd7f','4a0476cc-f836-495c-9e84-3577a9be0bdc')
    and w.id is distinct from t.target_work_item_id
    -- Exclude the 54 canonical targets created immediately above: their titles
    -- intentionally differ from legacy source prefixes and must never be migrated.
    and not exists (select 1 from _guw_targets canonical where canonical.target_work_item_id=w.id);

  select count(*) into v_unmapped from _guw_sources
  where family_key is null or target_work_item_id is null or niche_label is null;
  if v_unmapped>0 then
    raise notice 'Diagnostics migration: total sources %, sans famille %, sans cible %, sans niche %',
      (select count(*) from _guw_sources),
      (select count(*) from _guw_sources where family_key is null),
      (select count(*) from _guw_sources where target_work_item_id is null),
      (select count(*) from _guw_sources where niche_label is null);
  end if;
  if v_unmapped>0 then
    raise exception 'Migration interrompue: % mission(s) ne possèdent pas de correspondance non ambiguë.',v_unmapped;
  end if;

  select count(*) into v_source_count from _guw_sources;
  if v_source_count<>168 then
    raise exception 'Migration interrompue: % anciennes missions détectées au lieu des 168 attendues.',v_source_count;
  end if;

  if exists (
    select 1 from _guw_sources s
    where not exists (
      select 1 from public.workbooks b
      join public.work_item_spaces ws on ws.id=b.work_item_space_id
      where ws.work_item_id=s.source_work_item_id and b.study_mode='general'
    )
  ) then
    raise exception 'Migration interrompue: au moins une ancienne mission ne possède pas son classeur opérationnel général.';
  end if;

  insert into public.work_item_migration_map(
    source_work_item_id,source_subproject_id,source_title,source_module_key,
    family_key,niche_label,target_work_item_id
  )
  select source_work_item_id,subproject_id,source_title,source_module_key,
    family_key,niche_label,target_work_item_id
  from _guw_sources
  on conflict(source_work_item_id) do nothing;

  -- Preserve planning entries before clearing their unique legacy work_item link.
  update public.evolution_plan_items e
  set migrated_to_work_item_id=s.target_work_item_id,
      notes=concat_ws(E'\n\n',nullif(e.notes,''),'Mission convertie : '||s.source_title||
        ' ['||s.source_work_item_id::text||'] → mission commune ['||s.target_work_item_id::text||'].')
  from _guw_sources s
  where e.work_item_id=s.source_work_item_id;

  update public.evolution_plan_items e
  set work_item_id=null
  where e.work_item_id in (select source_work_item_id from _guw_sources);

  -- Preserve source mission context in the canonical mission space and in the
  -- converted niche row below, before source spaces are removed by cascade.
  update public.work_item_spaces target_space
  set overview=concat_ws(E'\\n\\n',nullif(target_space.overview,''),(
        select string_agg('['||s.source_title||'] '||s.source_description,E'\\n\\n' order by s.source_title)
        from _guw_sources s where s.target_space_id=target_space.id and nullif(s.source_description,'') is not null
      )),
      working_notes=concat_ws(E'\\n\\n',nullif(target_space.working_notes,''),(
        select string_agg('['||s.source_title||'] '||coalesce(src_space.working_notes,''),E'\\n\\n' order by s.source_title)
        from _guw_sources s join public.work_item_spaces src_space on src_space.work_item_id=s.source_work_item_id
        where s.target_space_id=target_space.id and nullif(src_space.working_notes,'') is not null
      )),updated_at=now()
  where target_space.id in (select target_space_id from _guw_sources);

  -- Keep all activity rows and their entity references while moving their owner.
  update public.work_item_activity a
  set work_item_id=s.target_work_item_id,
      details=coalesce(a.details,'{}'::jsonb) ||
        jsonb_build_object('migrated_from_work_item_id',s.source_work_item_id,
                           'migrated_from_title',s.source_title)
  from _guw_sources s
  where a.work_item_id=s.source_work_item_id;

  update public.workspace_report_sources r
  set work_item_id=s.target_work_item_id
  from _guw_sources s
  where r.work_item_id=s.source_work_item_id;

  update public.comments c
  set entity_id=s.target_work_item_id
  from _guw_sources s
  where c.entity_id=s.source_work_item_id and c.entity_type in ('work_item','mission');

  update public.attachments a
  set entity_id=s.target_work_item_id
  from _guw_sources s
  where a.entity_id=s.source_work_item_id and a.entity_type in ('work_item','mission');

  update public.activity_log a
  set entity_id=s.target_work_item_id
  from _guw_sources s
  where a.entity_id=s.source_work_item_id and a.entity_type in ('work_item','mission');

  update public.work_items w
  set consolidated_into_work_item_id=s.target_work_item_id
  from _guw_sources s
  where w.consolidated_into_work_item_id=s.source_work_item_id
    and w.id not in (select source_work_item_id from _guw_sources);

  -- Move every non-empty source workbook. Empty generic theoretical/practical books
  -- are replaced by the canonical mission's own pair created by the existing trigger.
  create temporary table _guw_source_books on commit drop as
  select s.source_work_item_id,s.source_title,s.niche_label,s.target_work_item_id,
    s.target_space_id,ws.overview source_overview,ws.working_notes source_working_notes,
    b.id workbook_id,b.name workbook_name,b.study_mode,b.created_by,
    (
      exists(select 1 from public.workbook_rows r where r.workbook_id=b.id)
      or exists(select 1 from public.workbook_columns c where c.workbook_id=b.id)
      or exists(select 1 from public.workspace_report_sources r where r.workbook_id=b.id)
    ) has_payload
  from _guw_sources s
  join public.work_item_spaces ws on ws.work_item_id=s.source_work_item_id
  join public.workbooks b on b.work_item_space_id=ws.id;

  update public.workbooks b
  set work_item_space_id=sb.target_space_id,
      name=case when position(' — '||sb.niche_label in b.name)>0
        then b.name else b.name||' — '||sb.niche_label end,
      updated_at=now()
  from _guw_source_books sb
  where b.id=sb.workbook_id and sb.has_payload;

  delete from public.workbooks b
  using _guw_source_books sb
  where b.id=sb.workbook_id and not sb.has_payload;

  -- Add hierarchy metadata to every retained general workbook and convert its
  -- existing placeholder row into the niche node without overwriting user cells.
  for v_book in
    select sb.workbook_id,sb.niche_label,s.subproject_title,sb.source_title,
      sb.source_work_item_id,sb.created_by,
      concat_ws(E'\n\n',nullif(s.source_description,''),
        nullif(sb.source_overview,''),nullif(sb.source_working_notes,'')) full_description
    from _guw_source_books sb
    join _guw_sources s on s.source_work_item_id=sb.source_work_item_id
    where sb.study_mode='general' and sb.has_payload
    order by sb.source_title,sb.workbook_id
  loop
    select id into v_niche_column from public.workbook_columns
    where workbook_id=v_book.workbook_id and column_key='niche_element' limit 1;
    if v_niche_column is null then
      insert into public.workbook_columns(workbook_id,name,column_key,data_type,options,is_required,sort_order,width_px)
      values(v_book.workbook_id,'Niche / Élément','niche_element','text','[]'::jsonb,true,
        coalesce((select max(sort_order)+1 from public.workbook_columns where workbook_id=v_book.workbook_id),0),220)
      returning id into v_niche_column;
    end if;

    select id into v_description_column from public.workbook_columns
    where workbook_id=v_book.workbook_id and column_key='description' limit 1;
    if v_description_column is null then
      insert into public.workbook_columns(workbook_id,name,column_key,data_type,options,is_required,sort_order,width_px)
      values(v_book.workbook_id,'Description / Contexte','description','long_text','[]'::jsonb,false,
        coalesce((select max(sort_order)+1 from public.workbook_columns where workbook_id=v_book.workbook_id),0),300)
      returning id into v_description_column;
    end if;

    select count(*) into v_total_rows from public.workbook_rows
    where workbook_id=v_book.workbook_id;
    select count(*) into v_root_rows from public.workbook_rows
    where workbook_id=v_book.workbook_id and parent_row_id is null;

    insert into public.workbook_rows(workbook_id,row_order,created_by)
    values(v_book.workbook_id,0,v_book.created_by)
    returning id into v_domain_row;

    if v_total_rows=1 and v_root_rows=1 then
      select id into v_niche_row from public.workbook_rows
      where workbook_id=v_book.workbook_id and parent_row_id is null
        and id<>v_domain_row
      order by row_order,id limit 1;
      update public.workbook_rows set parent_row_id=v_domain_row,row_order=1,updated_at=now()
      where id=v_niche_row;
    else
      insert into public.workbook_rows(workbook_id,row_order,parent_row_id,created_by)
      values(v_book.workbook_id,1,v_domain_row,v_book.created_by)
      returning id into v_niche_row;
      update public.workbook_rows set parent_row_id=v_niche_row,row_order=row_order+2,updated_at=now()
      where workbook_id=v_book.workbook_id and id not in (v_domain_row,v_niche_row)
        and parent_row_id is null;
    end if;

    insert into public.workbook_cells(row_id,column_id,value,updated_by)
    values(v_domain_row,v_niche_column,to_jsonb(v_book.subproject_title),v_book.created_by)
    on conflict(row_id,column_id) do nothing;

    insert into public.workbook_cells(row_id,column_id,value,updated_by)
    values(v_niche_row,v_niche_column,to_jsonb(v_book.niche_label),v_book.created_by)
    on conflict(row_id,column_id) do nothing;

    if nullif(trim(v_book.full_description),'') is not null then
      insert into public.workbook_cells(row_id,column_id,value,updated_by)
      values(v_niche_row,v_description_column,to_jsonb(v_book.full_description),v_book.created_by)
      on conflict(row_id,column_id) do nothing;
    end if;
  end loop;

  -- Apply the exact 20-column marketing template to both study modes in every
  -- marketing mission. Existing Agriculture / Maraîchage columns are not duplicated.
  insert into public.workbook_columns(workbook_id,name,column_key,data_type,options,is_required,sort_order,width_px)
  select b.id,c.name,c.column_key,c.data_type,c.options,c.is_required,c.sort_order,c.width_px
  from _guw_targets t
  join public.work_item_spaces ws on ws.work_item_id=t.target_work_item_id
  join public.workbooks b on b.work_item_space_id=ws.id
  join public.workbook_template_columns c
    on c.template_id='b7e61b6d-55b6-4ec5-9b28-3d7f8a6b2001'
  where t.family_key='marketing'
    and b.study_mode in ('theoretical','practical')
    and not exists(
      select 1 from public.workbook_columns existing
      where existing.workbook_id=b.id and existing.column_key=c.column_key
    );

  -- Reclassify experts independently from partnerships; their historical
  -- missions were incorrectly stored under module_key='partnerships'.
  update public.work_items w
  set module_key='experts',updated_at=now()
  from _guw_targets t
  where w.id=t.target_work_item_id and t.family_key='experts';

  -- No source workbook may remain attached to a mission scheduled for deletion.
  select count(*) into v_bad
  from _guw_sources s
  join public.work_item_spaces ws on ws.work_item_id=s.source_work_item_id
  join public.workbooks b on b.work_item_space_id=ws.id;
  if v_bad>0 then
    raise exception 'Migration interrompue: % classeur(s) source n''ont pas été transférés.',v_bad;
  end if;

  -- The AFTER DELETE activity trigger would insert a row referencing the
  -- just-deleted work_item_id, violating its own FK. Historical activity was
  -- already transferred above, so suppress only this redundant delete event.
  alter table public.work_items disable trigger work_items_activity;
  delete from public.work_items w
  where w.id in (select source_work_item_id from _guw_sources);
  alter table public.work_items enable trigger work_items_activity;


  -- Add the 21st field to the shared marketing template.
  insert into public.workbook_template_columns(
    template_id,name,column_key,data_type,options,is_required,sort_order,width_px
  )
  select 'b7e61b6d-55b6-4ec5-9b28-3d7f8a6b2001',
    'Quels types de contenu adapté ?','adapted_content_types','long_text',
    '[]'::jsonb,false,20,280
  where not exists (
    select 1 from public.workbook_template_columns
    where template_id='b7e61b6d-55b6-4ec5-9b28-3d7f8a6b2001'
      and column_key='adapted_content_types'
  );

  -- Add the field to every marketing workbook in all five projects.
  -- In the standard theoretical/practical template it is column 21 (sort_order 20).
  -- Legacy general workbooks have different historical schemas (6–31 fields);
  -- preserve their order and append this field after their existing columns.
  insert into public.workbook_columns(
    workbook_id,name,column_key,data_type,options,is_required,sort_order,width_px
  )
  select b.id,c.name,c.column_key,c.data_type,c.options,c.is_required,
    case when b.study_mode in ('theoretical','practical') then 20
      else coalesce((select max(existing.sort_order)+1
        from public.workbook_columns existing where existing.workbook_id=b.id),0)
    end,
    c.width_px
  from public.workbooks b
  join public.work_item_spaces ws on ws.id=b.work_item_space_id
  join public.work_items w on w.id=ws.work_item_id
  join public.academy_subprojects sp on sp.id=w.subproject_id
  join public.academy_projects p on p.id=sp.project_id
  join public.workbook_template_columns c
    on c.template_id='b7e61b6d-55b6-4ec5-9b28-3d7f8a6b2001'
   and c.column_key='adapted_content_types'
  where p.project_key in ('practical-skills','personal-transformation','studies','family-life','complete-pathways')
    and w.module_key='research'
    and not exists (
      select 1 from public.workbook_columns existing
      where existing.workbook_id=b.id and existing.column_key='adapted_content_types'
    );

  -- Final invariants: exactly six common missions for each of the 28 active subprojects.
  select count(*) into v_remaining
  from public.work_items w
  join public.academy_subprojects sp on sp.id=w.subproject_id
  where sp.project_id in ('74a24d69-2afb-4035-9b09-bac1c5e7ddd6','4cc87f77-52d9-48cd-92ac-ff73fa125176','866bbaa6-9e07-45c4-865d-81ae7e08fd7f','4a0476cc-f836-495c-9e84-3577a9be0bdc');
  if v_remaining<>168 then
    raise exception 'Contrôle final échoué: % missions présentes au lieu de 168.',v_remaining;
  end if;

  if exists(
    select 1 from public.academy_subprojects sp
    left join public.work_items w on w.subproject_id=sp.id
    where sp.project_id in ('74a24d69-2afb-4035-9b09-bac1c5e7ddd6','4cc87f77-52d9-48cd-92ac-ff73fa125176','866bbaa6-9e07-45c4-865d-81ae7e08fd7f','4a0476cc-f836-495c-9e84-3577a9be0bdc') and sp.is_active=true
    group by sp.id having count(w.id)<>6
  ) then
    raise exception 'Contrôle final échoué: au moins un sous-projet ne possède pas exactement six missions.';
  end if;

  if exists(
    select 1 from _guw_targets t
    where not exists(
      select 1 from public.workbooks b
      join public.work_item_spaces ws on ws.id=b.work_item_space_id
      where ws.work_item_id=t.target_work_item_id and b.study_mode='theoretical'
    ) or not exists(
      select 1 from public.workbooks b
      join public.work_item_spaces ws on ws.id=b.work_item_space_id
      where ws.work_item_id=t.target_work_item_id and b.study_mode='practical'
    )
  ) then
    raise exception 'Contrôle final échoué: une mission commune ne possède pas sa paire théorique/pratique.';
  end if;

  if (select count(*) from public.workbook_template_columns
      where template_id='b7e61b6d-55b6-4ec5-9b28-3d7f8a6b2001')<>21 then
    raise exception 'Contrôle final échoué: le modèle marketing ne possède pas exactement 21 colonnes.';
  end if;

  if exists(
    select 1
    from public.workbooks b
    join public.work_item_spaces ws on ws.id=b.work_item_space_id
    join public.work_items w on w.id=ws.work_item_id
    join public.academy_subprojects sp on sp.id=w.subproject_id
    join public.academy_projects p on p.id=sp.project_id
    where p.project_key in ('practical-skills','personal-transformation','studies','family-life','complete-pathways')
      and w.module_key='research'
      and not exists (
        select 1 from public.workbook_columns c
        where c.workbook_id=b.id and c.column_key='adapted_content_types'
      )
  ) then
    raise exception 'Contrôle final échoué: un classeur marketing ne possède pas le nouveau champ.';
  end if;

  if exists(
    select 1
    from public.workbooks b
    join public.work_item_spaces ws on ws.id=b.work_item_space_id
    join public.work_items w on w.id=ws.work_item_id
    join public.academy_subprojects sp on sp.id=w.subproject_id
    join public.academy_projects p on p.id=sp.project_id
    where p.project_key in ('practical-skills','personal-transformation','studies','family-life','complete-pathways')
      and w.module_key='research' and b.study_mode in ('theoretical','practical')
      and (select count(*) from public.workbook_columns c where c.workbook_id=b.id)<>21
  ) then
    raise exception 'Contrôle final échoué: un classeur marketing théorique/pratique ne possède pas exactement 21 colonnes.';
  end if;

  raise notice 'Consolidation terminée: % anciennes missions converties; 168 missions communes conservées; champ marketing ajouté.',v_source_count;
end $$;

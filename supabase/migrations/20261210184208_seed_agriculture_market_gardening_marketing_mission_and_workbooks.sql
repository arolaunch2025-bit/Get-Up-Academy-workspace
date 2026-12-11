-- Agriculture and market-gardening consolidated marketing study.
-- Idempotent seed for the Workspace database. The remote migration was applied
-- on 2026-12-10; see Supabase migration history for the authoritative version.
do $$
declare v_owner uuid; v_mission uuid; v_space uuid;
begin
  select created_by into v_owner from public.work_items
  where subproject_id='c9335380-13fd-4da1-976f-613e31de925c'
    and title like 'Étude marketing — %' order by created_at limit 1;
  select id into v_mission from public.work_items
  where subproject_id='c9335380-13fd-4da1-976f-613e31de925c'
    and title='Étude marketing — Agriculture et maraîchage' limit 1;
  if v_mission is null then
    insert into public.work_items(title,description,module_key,status,priority,created_by,subproject_id)
    values(
      'Étude marketing — Agriculture et maraîchage',
      'OBJECTIF : étudier les marchés agricoles et maraîchers comme un ensemble, en organisant les cultures, niches et sous-niches dans des classeurs hiérarchiques.\n\nMÉTHODE : distinguer les estimations et recherches documentaires (théorique) des enquêtes, observations et constats de terrain (pratique), puis comparer confirmations, écarts, contradictions et opportunités.\n\nPÉRIMÈTRE : Burkina Faso et marchés pertinents à documenter. Toute donnée doit être sourcée, datée et qualifiée.',
      'research','todo','high',v_owner,'c9335380-13fd-4da1-976f-613e31de925c'
    ) returning id into v_mission;
  end if;
  select id into v_space from public.work_item_spaces where work_item_id=v_mission;
  update public.workbooks set name='Études théoriques — Agriculture',
    description='Estimations, hypothèses et recherches documentaires sur les cultures agricoles.',
    domain_key='agriculture'
    where work_item_space_id=v_space and study_mode='theoretical' and domain_key is null;
  update public.workbooks set name='Études pratiques — Agriculture',
    description='Enquêtes, visites, entretiens et observations de terrain sur les cultures agricoles.',
    domain_key='agriculture'
    where work_item_space_id=v_space and study_mode='practical' and domain_key is null;
  insert into public.workbooks(work_item_space_id,name,description,template_key,study_mode,domain_key,created_by)
  values
    (v_space,'Études théoriques — Maraîchage','Estimations, hypothèses et recherches documentaires sur les cultures maraîchères.','custom','theoretical','market_gardening',v_owner),
    (v_space,'Études pratiques — Maraîchage','Enquêtes, visites, entretiens et observations de terrain sur les cultures maraîchères.','custom','practical','market_gardening',v_owner)
  on conflict(work_item_space_id,domain_key,study_mode)
  where domain_key is not null and study_mode in ('theoretical','practical') do nothing;
  update public.work_items set is_archived=true,consolidated_into_work_item_id=v_mission,updated_at=now()
  where subproject_id='c9335380-13fd-4da1-976f-613e31de925c'
    and title in ('Étude marketing — Gingembre','Étude marketing — Oignon','Étude marketing — Piment',
      'Étude marketing — Pomme de terre','Étude marketing — Sésame','Étude marketing — Tomate')
    and id<>v_mission;
end $$;

insert into public.workbook_templates(id,name,description,category,created_by)
select 'b7e61b6d-55b6-4ec5-9b28-3d7f8a6b2001',
  'Étude marketing — Template général (13 + 7)',
  'Template souple : 13 colonnes d’analyse du marché et 7 colonnes de traçabilité.',
  'custom',created_by
from public.work_items
where title='Étude marketing — Agriculture et maraîchage'
  and subproject_id='c9335380-13fd-4da1-976f-613e31de925c'
limit 1 on conflict(id) do nothing;

with cols(sort_order,column_key,name,data_type,options,is_required,width_px) as (values
(0,'niche_element','Niche / Élément','text','[]'::jsonb,true,220),
(1,'description','De quoi s’agit-il ?','long_text','[]'::jsonb,false,280),
(2,'target_audience','À qui cela s’adresse ?','long_text','[]'::jsonb,false,260),
(3,'problems_pains','Problèmes et douleurs','long_text','[]'::jsonb,false,300),
(4,'market_geography','Localisation du marché','long_text','[]'::jsonb,false,220),
(5,'skills_experience','Expériences et compétences','long_text','[]'::jsonb,false,260),
(6,'education_level','Niveau éducatif','long_text','[]'::jsonb,false,180),
(7,'social_level','Niveau social','long_text','[]'::jsonb,false,180),
(8,'living_standard','Niveau de vie','long_text','[]'::jsonb,false,200),
(9,'purchasing_power','Capacité d’achat','long_text','[]'::jsonb,false,220),
(10,'internet_maturity','Maturité Internet','long_text','[]'::jsonb,false,200),
(11,'communication_approach','Comment le toucher ?','long_text','[]'::jsonb,false,260),
(12,'discovery_channels','Où le trouver ? (canaux)','long_text','[]'::jsonb,false,260),
(13,'source_reference','Source / Référence','long_text','[]'::jsonb,false,240),
(14,'source_nature','Nature de la source','select','["Rapport","Étude","Publication scientifique","Site institutionnel","Entretien","Observation","Visite","Autre"]'::jsonb,false,190),
(15,'collection_period','Date / Période','text','[]'::jsonb,false,180),
(16,'researcher','Enquêteur / Collecteur','text','[]'::jsonb,false,180),
(17,'collection_location','Localisation de collecte','long_text','[]'::jsonb,false,220),
(18,'verification_reliability','Vérification / Fiabilité','select','["Hypothèse","À vérifier","Signal observé","Partiellement vérifié","Confirmé par sources","Confirmé par entretiens","Non enquêté","Validé"]'::jsonb,false,220),
(19,'evidence_observations','Preuves / Observations / Commentaires','long_text','[]'::jsonb,false,300)
)
insert into public.workbook_template_columns(template_id,name,column_key,data_type,options,is_required,sort_order,width_px)
select 'b7e61b6d-55b6-4ec5-9b28-3d7f8a6b2001',name,column_key,data_type,options,is_required,sort_order,width_px
from cols on conflict do nothing;

insert into public.workbook_columns(workbook_id,name,column_key,data_type,options,is_required,sort_order,width_px)
select b.id,c.name,c.column_key,c.data_type,c.options,c.is_required,c.sort_order,c.width_px
from public.workbooks b join public.workbook_template_columns c
  on c.template_id='b7e61b6d-55b6-4ec5-9b28-3d7f8a6b2001'
where b.domain_key in ('agriculture','market_gardening')
  and b.study_mode in ('theoretical','practical')
  and exists(select 1 from public.work_item_spaces s join public.work_items w on w.id=s.work_item_id
    where s.id=b.work_item_space_id and w.title='Étude marketing — Agriculture et maraîchage')
  and not exists(select 1 from public.workbook_columns x where x.workbook_id=b.id and x.column_key=c.column_key);

-- Hierarchical starter catalogue. Each domain/mode workbook receives its own rows.
with nodes(domain_key,node_key,parent_key,label,sort_order) as (values
('agriculture','root',null,'Agriculture',0),
('agriculture','food-crops','root','Cultures vivrières',10),
('agriculture','cereals','food-crops','Céréales',20),
('agriculture','maize','cereals','Maïs',21),('agriculture','rice','cereals','Riz',22),
('agriculture','sorghum','cereals','Sorgho',23),('agriculture','millet','cereals','Mil',24),
('agriculture','fonio','cereals','Fonio',25),
('agriculture','legumes','food-crops','Légumineuses',30),
('agriculture','soy','legumes','Soja',31),('agriculture','beans','legumes','Haricot',32),
('agriculture','cowpea','legumes','Niébé',33),('agriculture','groundnut','legumes','Arachide',34),
('agriculture','cash-crops','root','Cultures de rente',40),
('agriculture','sesame','cash-crops','Sésame',41),('agriculture','cotton','cash-crops','Coton',42),
('agriculture','tubers','root','Tubercules et racines',50),
('agriculture','potato','tubers','Pomme de terre',51),('agriculture','cassava','tubers','Manioc',52),
('agriculture','sweet-potato','tubers','Patate douce',53),('agriculture','yam','tubers','Igname',54),
('agriculture','spices','root','Cultures aromatiques et épices',60),
('agriculture','ginger','spices','Gingembre',61),('agriculture','garlic','spices','Ail',62),
('market_gardening','root',null,'Maraîchage',0),
('market_gardening','fruit-vegetables','root','Légumes-fruits',10),
('market_gardening','tomato','fruit-vegetables','Tomate',11),('market_gardening','pepper','fruit-vegetables','Piment',12),
('market_gardening','eggplant','fruit-vegetables','Aubergine',13),('market_gardening','cucumber','fruit-vegetables','Concombre',14),
('market_gardening','okra','fruit-vegetables','Gombo',15),
('market_gardening','leafy','root','Légumes-feuilles',20),
('market_gardening','cabbage','leafy','Chou',21),('market_gardening','lettuce','leafy','Laitue',22),
('market_gardening','amaranth','leafy','Amarante',23),('market_gardening','spinach','leafy','Épinard',24),
('market_gardening','roots-bulbs','root','Légumes-racines et bulbes',30),
('market_gardening','onion','roots-bulbs','Oignon',31),('market_gardening','carrot','roots-bulbs','Carotte',32),
('market_gardening','beet','roots-bulbs','Betterave',33),('market_gardening','radish','roots-bulbs','Radis',34),
('market_gardening','cucurbits','root','Cucurbitacées',40),
('market_gardening','zucchini','cucurbits','Courgette',41),('market_gardening','pumpkin','cucurbits','Courge',42),
('market_gardening','watermelon','cucurbits','Pastèque',43),('market_gardening','melon','cucurbits','Melon',44),
('market_gardening','condiments','root','Aromatiques et condiments',50),
('market_gardening','garlic','condiments','Ail',51),('market_gardening','ginger','condiments','Gingembre',52),
('market_gardening','parsley','condiments','Persil',53),('market_gardening','coriander','condiments','Coriandre',54)
),
books as (
 select b.id,b.domain_key,b.created_by
 from public.workbooks b join public.work_item_spaces s on s.id=b.work_item_space_id
 join public.work_items w on w.id=s.work_item_id
 where w.title='Étude marketing — Agriculture et maraîchage'
 and b.domain_key in ('agriculture','market_gardening')
 and b.study_mode in ('theoretical','practical')
),
rows_to_add as (
 select b.id workbook_id,b.created_by,n.*,
  md5(b.id::text||':'||n.node_key)::uuid row_id,
  case when n.parent_key is null then null else md5(b.id::text||':'||n.parent_key)::uuid end parent_id
 from books b join nodes n on n.domain_key=b.domain_key
)
insert into public.workbook_rows(id,workbook_id,row_order,parent_row_id,created_by)
select row_id,workbook_id,sort_order,parent_id,created_by from rows_to_add
on conflict(id) do nothing;

with nodes(domain_key,node_key,label) as (values
('agriculture','root','Agriculture'),('agriculture','food-crops','Cultures vivrières'),('agriculture','cereals','Céréales'),
('agriculture','maize','Maïs'),('agriculture','rice','Riz'),('agriculture','sorghum','Sorgho'),('agriculture','millet','Mil'),
('agriculture','fonio','Fonio'),('agriculture','legumes','Légumineuses'),('agriculture','soy','Soja'),('agriculture','beans','Haricot'),
('agriculture','cowpea','Niébé'),('agriculture','groundnut','Arachide'),('agriculture','cash-crops','Cultures de rente'),
('agriculture','sesame','Sésame'),('agriculture','cotton','Coton'),('agriculture','tubers','Tubercules et racines'),
('agriculture','potato','Pomme de terre'),('agriculture','cassava','Manioc'),('agriculture','sweet-potato','Patate douce'),
('agriculture','yam','Igname'),('agriculture','spices','Cultures aromatiques et épices'),('agriculture','ginger','Gingembre'),
('agriculture','garlic','Ail'),
('market_gardening','root','Maraîchage'),('market_gardening','fruit-vegetables','Légumes-fruits'),
('market_gardening','tomato','Tomate'),('market_gardening','pepper','Piment'),('market_gardening','eggplant','Aubergine'),
('market_gardening','cucumber','Concombre'),('market_gardening','okra','Gombo'),('market_gardening','leafy','Légumes-feuilles'),
('market_gardening','cabbage','Chou'),('market_gardening','lettuce','Laitue'),('market_gardening','amaranth','Amarante'),
('market_gardening','spinach','Épinard'),('market_gardening','roots-bulbs','Légumes-racines et bulbes'),
('market_gardening','onion','Oignon'),('market_gardening','carrot','Carotte'),('market_gardening','beet','Betterave'),
('market_gardening','radish','Radis'),('market_gardening','cucurbits','Cucurbitacées'),('market_gardening','zucchini','Courgette'),
('market_gardening','pumpkin','Courge'),('market_gardening','watermelon','Pastèque'),('market_gardening','melon','Melon'),
('market_gardening','condiments','Aromatiques et condiments'),('market_gardening','garlic','Ail'),
('market_gardening','ginger','Gingembre'),('market_gardening','parsley','Persil'),('market_gardening','coriander','Coriandre')
)
insert into public.workbook_cells(row_id,column_id,value,updated_by)
select md5(b.id::text||':'||n.node_key)::uuid,c.id,to_jsonb(n.label),b.created_by
from public.workbooks b join nodes n on n.domain_key=b.domain_key
join public.workbook_columns c on c.workbook_id=b.id and c.column_key='niche_element'
where b.domain_key in ('agriculture','market_gardening') and b.study_mode in ('theoretical','practical')
and exists(select 1 from public.work_item_spaces s join public.work_items w on w.id=s.work_item_id
 where s.id=b.work_item_space_id and w.title='Étude marketing — Agriculture et maraîchage')
and exists(select 1 from public.workbook_rows r where r.id=md5(b.id::text||':'||n.node_key)::uuid and r.workbook_id=b.id)
on conflict(row_id,column_id) do nothing;

with books as (
 select b.id,b.study_mode,b.created_by from public.workbooks b
 join public.work_item_spaces s on s.id=b.work_item_space_id join public.work_items w on w.id=s.work_item_id
 where w.title='Étude marketing — Agriculture et maraîchage'
 and b.domain_key in ('agriculture','market_gardening') and b.study_mode in ('theoretical','practical')
)
insert into public.workbook_cells(row_id,column_id,value,updated_by)
select r.id,c.id,to_jsonb(case when b.study_mode='theoretical' then 'À vérifier' else 'Non enquêté' end),b.created_by
from books b join public.workbook_rows r on r.workbook_id=b.id
join public.workbook_columns c on c.workbook_id=b.id and c.column_key='verification_reliability'
on conflict(row_id,column_id) do nothing;

update public.academy_subprojects set source_niches=array[
'Agriculture','Maraîchage','Céréales','Maïs','Riz','Sorgho','Mil','Fonio','Soja','Haricot','Niébé','Arachide','Sésame','Coton',
'Pomme de terre','Manioc','Patate douce','Igname','Gingembre','Ail','Tomate','Oignon','Piment','Aubergine','Concombre','Gombo',
'Chou','Laitue','Amarante','Épinard','Carotte','Betterave','Radis','Courgette','Courge','Pastèque','Melon','Persil','Coriandre'
],updated_at=now() where id='c9335380-13fd-4da1-976f-613e31de925c';

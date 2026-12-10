-- Ensure all active and archived legacy missions have at least one theoretical and one practical workbook.
insert into public.workbooks(work_item_space_id,name,description,template_key,study_mode,created_by)
select s.id,'Études théoriques','Estimations, hypothèses et recherches documentaires.','custom','theoretical',w.created_by
from public.work_items w join public.work_item_spaces s on s.work_item_id=w.id
where not exists(select 1 from public.workbooks b where b.work_item_space_id=s.id and b.study_mode='theoretical')
on conflict do nothing;

insert into public.workbooks(work_item_space_id,name,description,template_key,study_mode,created_by)
select s.id,'Études pratiques','Enquêtes, observations et constats de terrain.','custom','practical',w.created_by
from public.work_items w join public.work_item_spaces s on s.work_item_id=w.id
where not exists(select 1 from public.workbooks b where b.work_item_space_id=s.id and b.study_mode='practical')
on conflict do nothing;

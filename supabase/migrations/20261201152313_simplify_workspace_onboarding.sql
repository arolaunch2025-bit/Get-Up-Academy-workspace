-- Simplify workspace onboarding: authenticated accounts join automatically.
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare assigned_role text;
begin
  perform pg_advisory_xact_lock(73194621);
  insert into public.profiles(user_id, display_name)
  values (new.id, nullif(new.raw_user_meta_data->>'display_name',''))
  on conflict (user_id) do nothing;

  if exists (select 1 from public.workspace_members where role='admin' and is_active=true) then
    assigned_role := 'collaborator';
  else
    assigned_role := 'admin';
  end if;

  insert into public.workspace_members(user_id, role, is_active)
  values (new.id, assigned_role, true)
  on conflict (user_id) do update set is_active=true;
  return new;
end;
$$;
revoke all on function private.handle_new_user() from public;

-- Add users created manually in Supabase Auth before this migration.
insert into public.profiles(user_id, display_name)
select u.id, nullif(u.raw_user_meta_data->>'display_name','')
from auth.users u
on conflict (user_id) do nothing;

with ranked_users as (
  select u.id, row_number() over(order by u.created_at,u.id) as position
  from auth.users u
  left join public.workspace_members m on m.user_id=u.id
  where m.user_id is null
)
insert into public.workspace_members(user_id,role,is_active)
select id,
  case when position=1 and not exists (
    select 1 from public.workspace_members where role='admin' and is_active=true
  ) then 'admin' else 'collaborator' end,
  true
from ranked_users
on conflict(user_id) do nothing;

-- All active collaborators can manage shared workspace records.
do $$
declare t text;
begin
  foreach t in array array[
    'work_items','research_studies','knowledge_resources','knowledge_sources',
    'resource_domains','knowledge_domains','experts','expert_domains',
    'expert_evidence','expert_interactions','learning_programs','program_modules',
    'program_lessons','program_activities','program_resource_links',
    'program_expert_links','content_items','partnerships','quality_issues',
    'decisions','comments','attachments','activity_log'
  ] loop
    execute format('drop policy if exists %I on public.%I',t||'_admin_delete',t);
    execute format('create policy %I on public.%I for delete to authenticated using (private.is_workspace_member())',t||'_member_delete',t);
  end loop;
end $$;

-- Remove admin-only validation gates from collaborative content workflows.
do $$
declare t text;
begin
  foreach t in array array[
    'research_studies','knowledge_resources','experts',
    'learning_programs','content_items','partnerships'
  ] loop
    execute format('drop trigger if exists %I on public.%I',t||'_guard_approval',t);
  end loop;
end $$;

drop policy if exists workspace_members_admin_insert on public.workspace_members;
drop policy if exists workspace_members_admin_update on public.workspace_members;
drop policy if exists workspace_members_admin_delete on public.workspace_members;
create policy workspace_members_member_insert on public.workspace_members
for insert to authenticated with check (private.is_workspace_member());
create policy workspace_members_member_update on public.workspace_members
for update to authenticated using (private.is_workspace_member())
with check (private.is_workspace_member());
create policy workspace_members_member_delete on public.workspace_members
for delete to authenticated using (private.is_workspace_member());

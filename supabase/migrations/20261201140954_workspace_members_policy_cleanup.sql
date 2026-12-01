drop policy workspace_members_self_select on public.workspace_members;
drop policy workspace_members_admin_select on public.workspace_members;

create policy workspace_members_member_select
on public.workspace_members
for select to authenticated
using (
  (user_id = (select auth.uid()) and is_active = true)
  or private.is_workspace_admin()
);

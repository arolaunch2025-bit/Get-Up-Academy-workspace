drop policy if exists workspace_files_admin_delete on storage.objects;
create policy workspace_files_member_delete
on storage.objects for delete to authenticated
using (bucket_id='workspace-files' and private.is_workspace_member());

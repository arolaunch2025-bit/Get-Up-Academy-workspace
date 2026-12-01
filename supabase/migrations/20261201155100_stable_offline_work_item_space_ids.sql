create or replace function private.ensure_work_item_space()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
 insert into public.work_item_spaces(id,work_item_id,created_by)
 values (new.id,new.id,coalesce(new.created_by,auth.uid()))
 on conflict (work_item_id) do nothing;
 return new;
end;
$$;
revoke all on function private.ensure_work_item_space() from public,anon,authenticated;

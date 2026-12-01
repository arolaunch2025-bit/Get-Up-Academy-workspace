create or replace function private.guard_approval_status()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  field_name text;
  protected_values text[] := array['validated','qualified','approved','published','confirmed','partner_confirmed'];
  old_data jsonb := to_jsonb(old);
  new_data jsonb := to_jsonb(new);
  new_value text;
  old_value text;
begin
  foreach field_name in array array['status','publication_status','verification_status','relationship_status'] loop
    new_value := new_data->>field_name;
    old_value := old_data->>field_name;
    if new_value is distinct from old_value
       and new_value = any(protected_values)
       and not private.is_workspace_admin() then
      raise exception 'Only a workspace administrator can validate, qualify, approve, confirm or publish records';
    end if;
  end loop;
  return new;
end;
$$;
revoke all on function private.guard_approval_status() from public;

-- 0039: name FFA groups "Group A", "Group B", ... (GB Arena style), existing groups included.
-- Applies to every seed path (0009, 0010, 0033) without rewriting their function bodies.

create or replace function public.groups_set_name_from_order() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  v_letter text;
begin
  if new.name is null or new.name = '' or new.name ~ '^Room [0-9]+$' then
    v_letter := case when coalesce(new.group_order, 1) between 1 and 26
                     then chr(64 + new.group_order)
                     else new.group_order::text end;
    new.name := 'Group ' || v_letter;
  end if;
  return new;
end $$;

drop trigger if exists trg_groups_set_name_from_order on public.groups;
create trigger trg_groups_set_name_from_order
  before insert on public.groups
  for each row execute function public.groups_set_name_from_order();

-- Rename groups that already exist (live + drafts).
update public.groups g
set name = 'Group ' || case when g.group_order between 1 and 26 then chr(64 + g.group_order) else g.group_order::text end
where g.name ~ '^Room [0-9]+$';

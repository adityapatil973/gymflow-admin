-- 1. profiles.email
alter table public.profiles add column if not exists email text;

update public.profiles p
set email = u.email
from auth.users u
where p.id = u.id and p.email is null;

-- Update handle_new_user to also store email
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare user_count int;
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email), new.email);

  select count(*) into user_count from auth.users;
  if user_count <= 1 then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  else
    insert into public.user_roles (user_id, role) values (new.id, 'staff');
  end if;
  return new;
end; $$;

-- 2. notification_acks
create table public.notification_acks (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  expiry_date date not null,
  acknowledged_by uuid not null references auth.users(id) on delete cascade,
  acknowledged_at timestamptz not null default now(),
  unique (member_id, expiry_date)
);
alter table public.notification_acks enable row level security;
create index idx_notif_acks_member on public.notification_acks(member_id);

create policy "Staff read acks" on public.notification_acks
  for select to authenticated using (public.is_staff_or_admin(auth.uid()));
create policy "Staff insert acks" on public.notification_acks
  for insert to authenticated with check (public.is_staff_or_admin(auth.uid()) and acknowledged_by = auth.uid());
create policy "Staff delete acks" on public.notification_acks
  for delete to authenticated using (public.is_staff_or_admin(auth.uid()));

-- 3. Realtime
alter table public.members replica identity full;
alter table public.payments replica identity full;
alter publication supabase_realtime add table public.members;
alter publication supabase_realtime add table public.payments;
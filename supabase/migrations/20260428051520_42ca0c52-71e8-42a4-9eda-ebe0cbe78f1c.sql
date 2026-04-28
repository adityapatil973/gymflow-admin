-- ========== ENUMS ==========
create type public.app_role as enum ('admin', 'staff');
create type public.member_status as enum ('active', 'inactive');
create type public.payment_status as enum ('paid', 'pending', 'failed');

-- ========== PROFILES ==========
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- ========== USER ROLES ==========
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
alter table public.user_roles enable row level security;

-- has_role security-definer function
create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- is_staff_or_admin helper
create or replace function public.is_staff_or_admin(_user_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('admin','staff'))
$$;

-- ========== PLANS ==========
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric(10,2) not null default 0,
  duration_days integer not null default 30,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.plans enable row level security;

-- ========== TRAINERS ==========
create table public.trainers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  specialty text,
  schedule text,
  phone text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.trainers enable row level security;

-- ========== MEMBERS ==========
create table public.members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  email text,
  join_date date not null default current_date,
  expiry_date date,
  plan_id uuid references public.plans(id) on delete set null,
  trainer_id uuid references public.trainers(id) on delete set null,
  status member_status not null default 'active',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.members enable row level security;
create index idx_members_plan on public.members(plan_id);
create index idx_members_trainer on public.members(trainer_id);
create index idx_members_expiry on public.members(expiry_date);

-- ========== PAYMENTS ==========
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  amount numeric(10,2) not null default 0,
  payment_date date not null default current_date,
  status payment_status not null default 'paid',
  note text,
  created_at timestamptz not null default now()
);
alter table public.payments enable row level security;
create index idx_payments_member on public.payments(member_id);
create index idx_payments_date on public.payments(payment_date);

-- ========== ATTENDANCE ==========
create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  check_in timestamptz not null default now(),
  note text
);
alter table public.attendance enable row level security;
create index idx_attendance_member on public.attendance(member_id);
create index idx_attendance_date on public.attendance(check_in);

-- ========== UPDATED_AT TRIGGER ==========
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

create trigger trg_profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger trg_plans_updated before update on public.plans for each row execute function public.set_updated_at();
create trigger trg_trainers_updated before update on public.trainers for each row execute function public.set_updated_at();
create trigger trg_members_updated before update on public.members for each row execute function public.set_updated_at();

-- ========== AUTO PROFILE + FIRST USER = ADMIN ==========
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare user_count int;
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email));

  select count(*) into user_count from auth.users;
  if user_count <= 1 then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  else
    insert into public.user_roles (user_id, role) values (new.id, 'staff');
  end if;
  return new;
end; $$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ========== RLS POLICIES ==========
-- profiles: users can view own profile; admins can view all
create policy "Users view own profile" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "Admins view all profiles" on public.profiles for select to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "Users update own profile" on public.profiles for update to authenticated using (auth.uid() = id);

-- user_roles: users can view their own roles; admins manage all
create policy "Users view own roles" on public.user_roles for select to authenticated using (auth.uid() = user_id);
create policy "Admins view all roles" on public.user_roles for select to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "Admins manage roles" on public.user_roles for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

-- Staff/admin full access to gym tables
create policy "Staff read plans" on public.plans for select to authenticated using (public.is_staff_or_admin(auth.uid()));
create policy "Staff write plans" on public.plans for all to authenticated using (public.is_staff_or_admin(auth.uid())) with check (public.is_staff_or_admin(auth.uid()));

create policy "Staff read trainers" on public.trainers for select to authenticated using (public.is_staff_or_admin(auth.uid()));
create policy "Staff write trainers" on public.trainers for all to authenticated using (public.is_staff_or_admin(auth.uid())) with check (public.is_staff_or_admin(auth.uid()));

create policy "Staff read members" on public.members for select to authenticated using (public.is_staff_or_admin(auth.uid()));
create policy "Staff write members" on public.members for all to authenticated using (public.is_staff_or_admin(auth.uid())) with check (public.is_staff_or_admin(auth.uid()));

create policy "Staff read payments" on public.payments for select to authenticated using (public.is_staff_or_admin(auth.uid()));
create policy "Staff write payments" on public.payments for all to authenticated using (public.is_staff_or_admin(auth.uid())) with check (public.is_staff_or_admin(auth.uid()));

create policy "Staff read attendance" on public.attendance for select to authenticated using (public.is_staff_or_admin(auth.uid()));
create policy "Staff write attendance" on public.attendance for all to authenticated using (public.is_staff_or_admin(auth.uid())) with check (public.is_staff_or_admin(auth.uid()));
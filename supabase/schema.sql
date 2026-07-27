-- ==========================================
-- GeoTime Supabase Schema & RLS Policies
-- ==========================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. Businesses Table
create table public.businesses (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  address text,
  contact_email text,
  contact_phone text,
  latitude numeric,
  longitude numeric,
  work_radius_meters integer default 100,
  work_start_time text default '09:00',
  work_end_time text default '17:00',
  break_duration integer default 30,
  default_hourly_wage numeric,
  billing_type text default 'invoice',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Employees Table
create table public.employees (
  id uuid primary key default uuid_generate_v4(),
  business_id uuid references public.businesses(id) on delete cascade not null,
  email text not null,
  full_name text not null,
  hourly_wage numeric,
  is_active boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Invite Codes Table
create table public.invite_codes (
  id uuid primary key default uuid_generate_v4(),
  business_id uuid references public.businesses(id) on delete cascade not null,
  code text unique not null,
  used boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  expires_at timestamp with time zone not null
);

-- 4. Time Sessions Table
create table public.time_sessions (
  id uuid primary key default uuid_generate_v4(),
  employee_id uuid references public.employees(id) on delete cascade not null,
  business_id uuid references public.businesses(id) on delete cascade not null,
  clock_in timestamp with time zone not null,
  clock_out timestamp with time zone,
  duration_minutes integer,
  earnings numeric,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5. Profiles Table (Extends auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade not null,
  role text check (role in ('admin', 'employee')) not null,
  business_id uuid references public.businesses(id) on delete cascade,
  email text not null,
  full_name text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- ==========================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==========================================

-- Helper functions to get user profile fields without RLS recursion
create or replace function public.get_my_role()
returns text as $$
  select role from public.profiles where id = auth.uid();
$$ language sql security definer;

create or replace function public.get_my_business_id()
returns uuid as $$
  select business_id from public.profiles where id = auth.uid();
$$ language sql security definer;

create or replace function public.get_my_email()
returns text as $$
  select email from public.profiles where id = auth.uid();
$$ language sql security definer;

-- Enable RLS on all tables
alter table public.businesses enable row level security;
alter table public.employees enable row level security;
alter table public.invite_codes enable row level security;
alter table public.time_sessions enable row level security;
alter table public.profiles enable row level security;

-- PROFILES
-- Users can view their own profile. Admins can view profiles of their business.
create policy "Users can view own profile" on profiles for select using (auth.uid() = id);
create policy "Admins can view business profiles" on profiles for select using (
  public.get_my_role() = 'admin' 
  and business_id = public.get_my_business_id()
);
create policy "Users can insert their own profile" on profiles for insert with check (auth.uid() = id);
create policy "Users can update own profile" on profiles for update using (auth.uid() = id);

-- BUSINESSES
-- Admins can view and update their own business.
create policy "Admins can view own business" on businesses for select using (
  id = public.get_my_business_id()
);
create policy "Admins can update own business" on businesses for update using (
  id = public.get_my_business_id()
  and public.get_my_role() = 'admin'
);
-- Employees can view their assigned business (needed for radius/location).
create policy "Employees can view assigned business" on businesses for select using (
  id = public.get_my_business_id()
);

-- EMPLOYEES
-- Employees can view their own record.
create policy "Employees view own record" on employees for select using (
  email = public.get_my_email()
);
-- Employees can update their own hourly wage.
create policy "Employees update own record" on employees for update using (
  email = public.get_my_email()
);
-- Admins can view and manage employees for their business.
create policy "Admins manage business employees" on employees for all using (
  business_id = public.get_my_business_id()
  and public.get_my_role() = 'admin'
);

-- INVITE CODES
-- Admins can manage invite codes for their business.
create policy "Admins manage invite codes" on invite_codes for all using (
  business_id = public.get_my_business_id()
  and public.get_my_role() = 'admin'
);
-- Anyone can select an invite code to validate it during signup (requires anon/authenticated access).
create policy "Anyone can read invite codes" on invite_codes for select using (true);
create policy "Service role can update invite codes" on invite_codes for update using (true); -- Usually handled by an Edge Function or Server Action bypassing RLS.

-- TIME SESSIONS
-- Employees can view and insert their own sessions.
create policy "Employees manage own sessions" on time_sessions for all using (
  employee_id = auth.uid()
);
-- Admins can view all sessions for their business.
create policy "Admins view business sessions" on time_sessions for select using (
  business_id = public.get_my_business_id()
  and public.get_my_role() = 'admin'
);

-- ==========================================
-- TRIGGERS & FUNCTIONS
-- ==========================================

-- Function to handle calculating duration and earnings on clock out
create or replace function calculate_session_totals()
returns trigger as $$
declare
  wage numeric;
begin
  if new.clock_out is not null and old.clock_out is null then
    -- Calculate duration in minutes
    new.duration_minutes := extract(epoch from (new.clock_out - new.clock_in)) / 60;
    
    -- Fetch employee wage
    select hourly_wage into wage from employees where id = new.employee_id;
    
    -- Calculate earnings (duration_minutes / 60 * wage)
    if wage is not null then
      new.earnings := (new.duration_minutes::numeric / 60.0) * wage;
    end if;
  end if;
  return new;
end;
$$ language plpgsql;

create trigger tr_calculate_session_totals
before update on time_sessions
for each row
execute function calculate_session_totals();

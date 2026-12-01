-- Shared room plans: one row per plan, members can read and edit, invites by link.

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null default 'Our room',
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);

create table public.plan_members (
  plan_id uuid not null references public.plans on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  display_name text,
  joined_at timestamptz not null default now(),
  primary key (plan_id, user_id)
);

create table public.plan_invites (
  token text primary key default replace(gen_random_uuid()::text, '-', ''),
  plan_id uuid not null references public.plans on delete cascade,
  created_by uuid not null default auth.uid() references auth.users on delete cascade,
  expires_at timestamptz not null default now() + interval '14 days',
  max_uses int not null default 6,
  uses int not null default 0
);

-- Membership check used by every policy (security definer avoids RLS recursion).
create function public.is_plan_member(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from plan_members where plan_id = p and user_id = auth.uid());
$$;

-- The creator becomes the first member.
create function public.add_owner_as_member() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into plan_members (plan_id, user_id) values (new.id, new.owner);
  return new;
end $$;
create trigger plans_owner_member after insert on public.plans
  for each row execute function public.add_owner_as_member();

-- Accept an invite link: joins the plan and returns its id.
create function public.accept_invite(invite_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare inv plan_invites;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  select * into inv from plan_invites where token = invite_token for update;
  if inv is null then raise exception 'invite not found'; end if;
  if inv.expires_at < now() then raise exception 'invite expired'; end if;
  if exists (select 1 from plan_members where plan_id = inv.plan_id and user_id = auth.uid()) then
    return inv.plan_id;
  end if;
  if inv.uses >= inv.max_uses then raise exception 'invite used up'; end if;
  insert into plan_members (plan_id, user_id) values (inv.plan_id, auth.uid());
  update plan_invites set uses = uses + 1 where token = invite_token;
  return inv.plan_id;
end $$;

alter table public.plans enable row level security;
alter table public.plan_members enable row level security;
alter table public.plan_invites enable row level security;

create policy "members read plans" on public.plans for select using (public.is_plan_member(id));
create policy "members edit plans" on public.plans for update using (public.is_plan_member(id)) with check (public.is_plan_member(id));
create policy "signed-in users create plans" on public.plans for insert with check (owner = auth.uid());
create policy "owner deletes plan" on public.plans for delete using (owner = auth.uid());

create policy "members see members" on public.plan_members for select using (public.is_plan_member(plan_id));
create policy "members set own name" on public.plan_members for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "members leave" on public.plan_members for delete using (user_id = auth.uid());

create policy "members see invites" on public.plan_invites for select using (public.is_plan_member(plan_id));
create policy "members create invites" on public.plan_invites for insert with check (public.is_plan_member(plan_id) and created_by = auth.uid());

-- Live updates for everyone looking at the same plan.
alter publication supabase_realtime add table public.plans;

-- Portfolio dashboard schema
-- Run this once in the Supabase SQL Editor (Dashboard → SQL Editor → New query).
-- Safe to re-run: every statement is idempotent.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.projects (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null unique,
  title           text not null,
  role            text not null default '',
  blurb           text not null default '',
  description     text not null default '',
  skills          text[] not null default '{}',
  cover_url       text,
  published_label text not null default '',
  link_label      text,
  link_url        text,
  link_note       text,
  -- Drag-and-drop order on both the dashboard and the public grid.
  position        integer not null default 0,
  is_published    boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.project_media (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  kind       text not null default 'image' check (kind in ('image', 'video')),
  src        text not null,
  caption    text,
  poster     text,
  position   integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists projects_position_idx on public.projects (position);
create index if not exists project_media_project_id_idx on public.project_media (project_id, position);

-- ---------------------------------------------------------------------------
-- Keep updated_at honest
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
--
-- Anonymous visitors may read published projects and their media, nothing else.
-- Every write requires a logged-in dashboard session.
-- ---------------------------------------------------------------------------

alter table public.projects enable row level security;
alter table public.project_media enable row level security;

drop policy if exists "public reads published projects" on public.projects;
create policy "public reads published projects"
  on public.projects for select
  to anon, authenticated
  using (is_published or auth.role() = 'authenticated');

drop policy if exists "admin writes projects" on public.projects;
create policy "admin writes projects"
  on public.projects for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "public reads media of published projects" on public.project_media;
create policy "public reads media of published projects"
  on public.project_media for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = project_media.project_id
        and (p.is_published or auth.role() = 'authenticated')
    )
  );

drop policy if exists "admin writes media" on public.project_media;
create policy "admin writes media"
  on public.project_media for all
  to authenticated
  using (true)
  with check (true);

-- ---------------------------------------------------------------------------
-- Storage: project screenshots and demo videos
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('portfolio', 'portfolio', true)
on conflict (id) do update set public = true;

drop policy if exists "public reads portfolio bucket" on storage.objects;
create policy "public reads portfolio bucket"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'portfolio');

drop policy if exists "admin writes portfolio bucket" on storage.objects;
create policy "admin writes portfolio bucket"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'portfolio')
  with check (bucket_id = 'portfolio');

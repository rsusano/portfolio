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
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects (id) on delete cascade,
  kind        text not null default 'image' check (kind in ('image', 'video')),
  src         text not null,
  caption     text,
  headline    text,
  description text,
  poster      text,
  position    integer not null default 0,
  created_at  timestamptz not null default now()
);

alter table public.project_media
  add column if not exists headline text,
  add column if not exists description text;

-- Contact form submissions. Anonymous visitors may insert but never read.
create table if not exists public.messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  email      text not null,
  message    text not null,
  is_read    boolean not null default false,
  created_at timestamptz not null default now(),

  -- Cheap server-side spam and abuse limits, enforced by the database itself
  -- so they hold no matter what the client sends.
  constraint messages_name_length check (char_length(name) between 1 and 120),
  constraint messages_email_length check (char_length(email) between 3 and 200),
  constraint messages_email_shape check (email like '%_@_%.__%'),
  constraint messages_body_length check (char_length(message) between 5 and 5000)
);

-- Lead tracking columns, added separately so the file stays re-runnable on a
-- database that already has the original messages table.
alter table public.messages
  add column if not exists status text not null default 'new',
  add column if not exists follow_up_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'messages_status_valid'
  ) then
    alter table public.messages
      add constraint messages_status_valid
      check (status in ('new', 'contacted', 'qualified', 'won', 'lost'));
  end if;
end
$$;

-- Follow-up history kept out of the message body so the client's original
-- words are never edited.
create table if not exists public.message_notes (
  id         uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages (id) on delete cascade,
  body       text not null,
  created_at timestamptz not null default now()
);

-- 'note' is a private reminder to yourself; 'reply' is an email that was
-- actually delivered to the client.
alter table public.message_notes
  add column if not exists kind text not null default 'note';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'message_notes_kind_valid'
  ) then
    alter table public.message_notes
      add constraint message_notes_kind_valid check (kind in ('note', 'reply'));
  end if;
end
$$;

create index if not exists projects_position_idx on public.projects (position);
create index if not exists project_media_project_id_idx on public.project_media (project_id, position);
create index if not exists messages_created_at_idx on public.messages (created_at desc);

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
alter table public.messages enable row level security;
alter table public.message_notes enable row level security;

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

-- Anyone can send a message; only the dashboard can read or manage them.
-- There is deliberately no select policy for anon, so submissions are
-- write-only from the public site.
drop policy if exists "anyone can send a message" on public.messages;
create policy "anyone can send a message"
  on public.messages for insert
  to anon, authenticated
  with check (true);

drop policy if exists "admin reads messages" on public.messages;
create policy "admin reads messages"
  on public.messages for select
  to authenticated
  using (true);

drop policy if exists "admin manages messages" on public.messages;
create policy "admin manages messages"
  on public.messages for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "admin deletes messages" on public.messages;
create policy "admin deletes messages"
  on public.messages for delete
  to authenticated
  using (true);

-- Follow-up notes are dashboard-only in every direction.
drop policy if exists "admin manages notes" on public.message_notes;
create policy "admin manages notes"
  on public.message_notes for all
  to authenticated
  using (true)
  with check (true);

-- ---------------------------------------------------------------------------
-- Realtime: stream new messages to the open dashboard
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'message_notes'
  ) then
    alter publication supabase_realtime add table public.message_notes;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- Homepage sections: order, visibility, headings and copy
-- ---------------------------------------------------------------------------

-- One row per homepage section. `settings` holds the singleton fields for that
-- section (headline, paragraphs, button labels); `heading` holds the shared
-- section header. Both are jsonb so adding a field is a code change only.
create table if not exists public.sections (
  key        text primary key,
  position   integer not null default 0,
  is_visible boolean not null default true,
  heading    jsonb,
  settings   jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Repeatable entries within a section: services, jobs, reviews, stack groups.
create table if not exists public.section_items (
  id          uuid primary key default gen_random_uuid(),
  section_key text not null references public.sections (key) on delete cascade,
  position    integer not null default 0,
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists section_items_section_idx
  on public.section_items (section_key, position);

alter table public.sections enable row level security;
alter table public.section_items enable row level security;

-- Anyone can read the homepage; only the signed-in admin can change it.
drop policy if exists "public reads sections" on public.sections;
create policy "public reads sections"
  on public.sections for select
  to anon, authenticated
  using (true);

drop policy if exists "admin manages sections" on public.sections;
create policy "admin manages sections"
  on public.sections for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists "public reads section items" on public.section_items;
create policy "public reads section items"
  on public.section_items for select
  to anon, authenticated
  using (true);

drop policy if exists "admin manages section items" on public.section_items;
create policy "admin manages section items"
  on public.section_items for all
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

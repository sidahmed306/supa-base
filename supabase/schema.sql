-- VIDEO MIND : à coller dans Supabase > SQL Editor > Run

create table videos (
  id uuid primary key default gen_random_uuid(),
  youtube_url text not null,
  title text,
  summary text,
  created_at timestamptz default now()
);

create table segments (
  id bigint generated always as identity primary key,
  video_id uuid references videos(id) on delete cascade,
  start_sec int not null,
  end_sec int not null,
  text text not null
);

create index on segments (video_id, start_sec);

-- Lecture publique (démo). L'écriture se fait seulement via l'Edge Function (clé service).
alter table videos enable row level security;
alter table segments enable row level security;
create policy "lecture publique videos" on videos for select using (true);
create policy "lecture publique segments" on segments for select using (true);

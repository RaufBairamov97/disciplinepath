create type public.log_note_type as enum ('workout', 'nutrition', 'general');
create type public.log_note_tag as enum ('injury', 'joint_pain', 'substitution_request', 'fatigue', 'nutrition_question', 'general');
create type public.coach_response_type as enum ('feedback', 'adjustment_approved', 'call_flagged');

create table public.client_log_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  coach_id uuid references auth.users(id) on delete set null,
  log_type public.log_note_type not null,
  reference_id text,
  content text not null check (char_length(content) between 1 and 4000),
  tags public.log_note_tag[] not null default '{}',
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now()
);
create index client_log_notes_user_id_idx on public.client_log_notes (user_id, created_at desc);

grant select, insert, update on public.client_log_notes to authenticated;
grant all on public.client_log_notes to service_role;

alter table public.client_log_notes enable row level security;

create policy "Users manage their own log notes"
  on public.client_log_notes for insert to authenticated
  with check (auth.uid() = user_id);
create policy "Users view their own log notes"
  on public.client_log_notes for select to authenticated
  using (auth.uid() = user_id or public.has_role(auth.uid(), 'coach') or public.has_role(auth.uid(), 'admin'));
create policy "Users update their own log notes"
  on public.client_log_notes for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create trigger update_client_log_notes_updated_at before update on public.client_log_notes
  for each row execute function public.update_updated_at_column();

create table public.coach_notes (
  id uuid primary key default gen_random_uuid(),
  client_log_note_id uuid not null references public.client_log_notes(id) on delete cascade,
  coach_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 4000),
  response_type public.coach_response_type not null default 'feedback',
  created_at timestamp with time zone not null default now()
);
create index coach_notes_client_log_note_id_idx on public.coach_notes (client_log_note_id, created_at asc);

grant select, insert on public.coach_notes to authenticated;
grant all on public.coach_notes to service_role;

alter table public.coach_notes enable row level security;

create policy "Coaches post coach notes"
  on public.coach_notes for insert to authenticated
  with check (auth.uid() = coach_id and (public.has_role(auth.uid(), 'coach') or public.has_role(auth.uid(), 'admin')));
create policy "Coaches view all coach notes"
  on public.coach_notes for select to authenticated
  using (
    public.has_role(auth.uid(), 'coach')
    or public.has_role(auth.uid(), 'admin')
    or exists (
      select 1 from public.client_log_notes n
      where n.id = client_log_note_id and n.user_id = auth.uid()
    )
  );
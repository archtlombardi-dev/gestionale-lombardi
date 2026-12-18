-- Gestionale Cantieri: preparazione del progetto Supabase per la sincronizzazione.
-- Incollare tutto nel "SQL Editor" del progetto e premere "Run". Si può rieseguire senza danni.

-- Tabella unica con tutti i dati (cantieri, visite, foto, promemoria, ...)
create table if not exists public.records (
  user_id     uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  store       text        not null,
  id          text        not null,
  cantiere_id text,
  data        jsonb,
  deleted     boolean     not null default false,
  updated_at  timestamptz not null default now(),
  primary key (user_id, store, id)
);
create index if not exists records_user_updated on public.records (user_id, updated_at);

-- La data di modifica la decide il server, così i dispositivi non dipendono dal proprio orologio
create or replace function public.records_tocca()
returns trigger language plpgsql as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;
drop trigger if exists records_tocca on public.records;
create trigger records_tocca before insert or update on public.records
  for each row execute function public.records_tocca();

-- Ogni utente vede e modifica solo i propri dati
grant select, insert, update, delete on public.records to authenticated;
alter table public.records enable row level security;
drop policy if exists "records propri" on public.records;
create policy "records propri" on public.records
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Spazio privato per foto e allegati (cartella con l'id dell'utente)
insert into storage.buckets (id, name, public)
values ('allegati', 'allegati', false)
on conflict (id) do nothing;

drop policy if exists "allegati lettura" on storage.objects;
drop policy if exists "allegati inserimento" on storage.objects;
drop policy if exists "allegati modifica" on storage.objects;
drop policy if exists "allegati eliminazione" on storage.objects;
create policy "allegati lettura" on storage.objects for select to authenticated
  using (bucket_id = 'allegati' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "allegati inserimento" on storage.objects for insert to authenticated
  with check (bucket_id = 'allegati' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "allegati modifica" on storage.objects for update to authenticated
  using (bucket_id = 'allegati' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "allegati eliminazione" on storage.objects for delete to authenticated
  using (bucket_id = 'allegati' and (storage.foldername(name))[1] = auth.uid()::text);

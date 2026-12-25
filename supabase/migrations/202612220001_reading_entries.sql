create table public.reading_entries (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 book_id uuid not null references public.cloud_books(id) on delete cascade,
 entry text not null check (entry in ('position','finished') or entry ~ '^mark-[a-zA-Z0-9-]{1,64}$'),
 changed bigint not null check (changed > 0),
 payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text)<32768),
 primary key(user_id,book_id,entry)
);
alter table public.reading_entries enable row level security;
revoke all on public.reading_entries from public, anon, authenticated;
grant select, insert, update on public.reading_entries to authenticated;
create policy personal_reading on public.reading_entries for all to authenticated
 using(user_id=(select auth.uid()))
 with check(user_id=(select auth.uid()) and exists(select 1 from public.cloud_books b where b.id=book_id and b.user_id=(select auth.uid()) and b.status='ready'));
create function public.keep_newest_reading_entry() returns trigger language plpgsql set search_path='' as $$
begin
 if new.changed <= old.changed then return null; end if;
 return new;
end $$;
create trigger reading_order before update on public.reading_entries for each row execute function public.keep_newest_reading_entry();

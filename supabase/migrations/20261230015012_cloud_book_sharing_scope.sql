-- Keep library-owned shared books separate from a user's private online shelf.
-- Existing library account books remain shared; personal account books become private.
alter table public.cloud_books
  add column if not exists is_shared boolean not null default true;

update public.cloud_books as b
set is_shared = false
from auth.users as u
where u.id = b.user_id
  and coalesce(u.raw_user_meta_data->>'account_type', 'personal') <> 'library';

create index if not exists cloud_books_shared_idx
  on public.cloud_books (user_id, created_at desc)
  where is_shared and status = 'ready';

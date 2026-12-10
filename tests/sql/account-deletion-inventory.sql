select
  conrelid::regclass::text as child_table,
  conname as foreign_key,
  confrelid::regclass::text as parent_table,
  case confdeltype
    when 'a' then 'no action'
    when 'r' then 'restrict'
    when 'c' then 'cascade'
    when 'n' then 'set null'
    when 'd' then 'set default'
  end as on_delete
from pg_constraint
where contype = 'f'
  and connamespace = 'public'::regnamespace
  and confrelid in (
    'auth.users'::regclass,
    'public.threads_entries'::regclass,
    'public.payment_requests'::regclass,
    'public.article_articles'::regclass
  )
order by parent_table, child_table;

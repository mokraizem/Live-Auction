-- Neon can also serve tables over the web, to other database roles. With row security
-- on and no policy, those roles see nothing. The owner, our server, is not affected.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = current_schema() loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

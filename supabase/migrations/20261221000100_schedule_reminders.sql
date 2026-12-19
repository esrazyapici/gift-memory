-- Gift Memory — hatırlatma zamanlayıcısı (her 15 dakikada bir send-reminders Edge Function'ını çağırır)
--
-- ÖNKOŞUL (bir kez, Supabase SQL Editor'de; değerleri kendi projenizle değiştirin):
--   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
--   select vault.create_secret('<SECRET KEY>', 'secret_key');
-- Secret key yalnızca Vault'ta durur; uygulama koduna veya git'e girmez.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'gift-memory-send-reminders',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'secret_key')
    ),
    body := '{}'::jsonb
  ) as request_id;
  $$
);

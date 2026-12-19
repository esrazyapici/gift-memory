import { PGlite } from '@electric-sql/pglite';
// Gift Memory veritabanı testleri: migration'ları bellekte çalışan gerçek bir Postgres'te (PGlite)
// uygular; RLS, tekrar kuralları ve tekrarsız hatırlatma üretimini doğrular.
// Çalıştırma: npm run test:db
// Not: pg_cron/pg_net gerektiren zamanlayıcı migration'ı burada atlanır.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');
const files = readdirSync(dir).filter((f) => f.endsWith('.sql') && !f.includes('schedule')).sort();
const [m1, m2, m3] = files.map((f) => join(dir, f));
const db = new PGlite();
let fails = 0;
const ok = (cond, label) => { console.log((cond ? 'PASS ' : 'FAIL ') + label); if (!cond) fails++; };
await db.exec(`
create role authenticated; create role anon; create role service_role;
create schema auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema public, auth to authenticated, service_role, anon;
alter default privileges in schema public grant all on tables to authenticated, anon, service_role;
`);
await db.exec(readFileSync(m1, 'utf8'));
const A='11111111-1111-1111-1111-111111111111', B='22222222-2222-2222-2222-222222222222';
await db.exec(`insert into auth.users values ('${A}','a@x.com','{"display_name":"Ayşe"}'), ('${B}','b@x.com','{"language":"en"}');`);
const as = async (uid, sql, role='authenticated') => {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub','${uid}',false);`);
  try { return await db.query(sql); } finally { await db.exec('reset role;'); }
};
const pid = (await as(A, `insert into people (name, birthday, interests) values ('Anne','1960-12-27','{fashion,Lavanta}') returning id`)).rows[0].id;
// ---- migration 2 on existing data
await db.exec(readFileSync(m2, 'utf8'));
await db.exec(readFileSync(m3, 'utf8'));
const occ = (await db.query(`select kind, date::text, recurrence, reminder_days from occasions where person_id='${pid}'`)).rows;
ok(occ.length === 1 && occ[0].kind === 'birthday' && occ[0].date === '1960-12-27' && occ[0].recurrence === 'yearly', 'birthday migrated to occasion');
ok(JSON.stringify(occ[0].reminder_days) === '[7,3,1,0]', 'default reminder days 7,3,1,0');
ok((await db.query(`select count(*)::int c from information_schema.columns where table_name='people' and column_name='birthday'`)).rows[0].c === 0, 'people.birthday dropped');
// ---- occurrence rules
const occTest = async (d, r, t) => (await db.query(`select public.gm_is_occurrence('${d}'::date,'${r}','${t}'::date) v`)).rows[0].v;
ok(await occTest('2000-02-29','yearly','2027-02-28'), 'Feb 29 -> Feb 28 in non-leap year');
ok(!(await occTest('2000-02-29','yearly','2028-02-28')), 'Feb 29 not on Feb 28 in leap year');
ok(await occTest('2000-02-29','yearly','2028-02-29'), 'Feb 29 in leap year');
ok(await occTest('2026-01-31','monthly','2026-04-30'), 'monthly 31 -> 30 Apr');
ok(!(await occTest('2026-01-31','monthly','2026-05-30')), 'monthly 31 not 30 May');
ok(await occTest('2026-12-25','once','2026-12-25') && !(await occTest('2026-12-25','once','2027-12-25')), 'once only on date');
ok(!(await occTest('2027-03-01','yearly','2026-03-01')), 'no occurrence before original date');
// ---- multiple occasions per person
await as(A, `insert into occasions (person_id, kind, title, date, recurrence, reminder_days, description) values
  ('${pid}','custom','Emeklilik','2020-12-23','yearly','{3}','Emeklilik yıl dönümü'),
  ('${pid}','wedding_anniversary',null,'1985-06-10','yearly','{7,1}',null)`);
ok((await as(A, `select count(*)::int c from occasions where person_id='${pid}'`)).rows[0].c === 3, 'person has 3 occasions');
for (const [label, sql] of [
  ['custom occasion requires title', `insert into occasions (person_id, kind, date) values ('${pid}','custom','2020-01-01')`],
  ['invalid reminder day rejected', `insert into occasions (person_id, kind, date, reminder_days) values ('${pid}','birthday','2020-01-01','{5}')`],
  ['invalid recurrence rejected', `insert into occasions (person_id, kind, date, recurrence) values ('${pid}','birthday','2020-01-01','weekly')`],
  ['empty interest rejected', `update people set interests='{""}' where id='${pid}'`],
  ['B cannot add occasion to A person', `insert into occasions (person_id, kind, date) values ('${pid}','birthday','2020-01-01')`],
  ['invalid timezone rejected', `update profiles set timezone='Mars/Base' where id=auth.uid()`],
]) {
  let blocked = false;
  try { await as(label.startsWith('B') ? B : A, sql); } catch { blocked = true; }
  ok(blocked, label);
}
await as(A, `update profiles set timezone='Europe/Istanbul' where id=auth.uid()`);
// ---- scheduler
const claim = async (ts) => (await as(null, `select * from public.claim_due_reminders('${ts}'::timestamptz) order by days_before`, 'service_role')).rows;
// 2026-12-20 05:00 UTC = 08:00 Istanbul (before notify hour 9)
ok((await claim('2026-12-20T05:00:00Z')).length === 0, 'nothing before notify hour (local 08:00)');
const r1 = await claim('2026-12-20T07:00:00Z'); // 10:00 Istanbul
console.log('   claimed:', r1.map(r => `${r.occasion_kind}/${r.occurrence_date.toISOString?.().slice(0,10) ?? r.occurrence_date}/-${r.days_before}`).join(', '));
ok(r1.length === 2 && r1.some(r => r.occasion_kind === 'birthday' && r.days_before === 7) && r1.some(r => r.occasion_title === 'Emeklilik' && r.days_before === 3), 'due: birthday -7 days and custom -3 days');
ok(r1[0].language === 'tr' && r1[0].person_name === 'Anne', 'claim returns language and person');
ok((await claim('2026-12-20T07:15:00Z')).length === 0, 'second run same day: no duplicates');
ok((await db.query('select count(*)::int c from notifications')).rows[0].c === 2, 'two in-app notifications stored');
await as(A, `update profiles set notifications_enabled=false where id=auth.uid()`);
ok((await claim('2026-12-24T07:00:00Z')).length === 0, 'disabled notifications: nothing claimed');
await as(A, `update profiles set notifications_enabled=true where id=auth.uid()`);
const r2 = await claim('2026-12-24T07:00:00Z');
ok(r2.length === 1 && r2[0].days_before === 3, 'later day: birthday -3 days');
const r3 = await claim('2026-12-27T07:00:00Z');
ok(r3.length === 1 && r3[0].days_before === 0, 'day-of reminder');
// ---- permissions on notifications / scheduler
const nid = r1[0].notification_id;
let denied = false; try { await as(A, `select * from claim_due_reminders()`); } catch { denied = true; }
ok(denied, 'authenticated cannot call claim_due_reminders');
denied = false; try { await as(A, `insert into notifications (user_id, occasion_id, person_id, person_name, occasion_kind, occurrence_date, days_before) values ('${A}', (select id from occasions limit 1), '${pid}', 'x', 'birthday', '2026-01-01', 0)`); } catch { denied = true; }
ok(denied, 'client cannot create notifications');
ok((await as(A, `update notifications set read_at=now() where id='${nid}' returning id`)).rows.length === 1, 'owner can mark read');
denied = false; try { await as(A, `update notifications set person_name='hack' where id='${nid}'`); } catch { denied = true; }
ok(denied, 'owner cannot change other notification fields');
ok((await as(B, `select * from notifications`)).rows.length === 0, 'B sees no A notifications');
ok((await as(B, `update notifications set read_at=now() where id='${nid}' returning id`)).rows.length === 0, 'B cannot mark A notification');
denied = false; try { await as(A, `select * from notification_log`); denied = (await as(A, `select * from notification_log`)).rows.length === 0; } catch { denied = true; }
ok(denied, 'client cannot read notification_log');
// ---- push token registration
await as(A, `select register_push_token('ExponentPushToken[abc]','ios')`);
ok((await as(A, `select * from push_tokens`)).rows.length === 1, 'A registered push token');
await as(B, `select register_push_token('ExponentPushToken[abc]','ios')`);
ok((await as(A, `select * from push_tokens`)).rows.length === 0 && (await as(B, `select * from push_tokens`)).rows.length === 1, 'device moved to B, A loses token');
denied = false; try { await as(A, `insert into push_tokens (token, user_id, platform) values ('t2','${B}','ios')`); } catch { denied = true; }
ok(denied, 'cannot insert token for other user directly');
await as(A, `select register_web_push('https://push.example.com/x','key','auth')`);
denied = false; try { await as(A, `select register_web_push('http://evil/x','k','a')`); } catch { denied = true; }
ok(denied, 'non-https web push endpoint rejected');
// ---- signup trigger timezone
await db.exec(`insert into auth.users values ('33333333-3333-3333-3333-333333333333','c@x.com','{"timezone":"Asia/Tokyo"}'), ('44444444-4444-4444-4444-444444444444','d@x.com','{"timezone":"Nope/X"}')`);
const tzs = (await db.query(`select timezone from profiles where id in ('33333333-3333-3333-3333-333333333333','44444444-4444-4444-4444-444444444444') order by id`)).rows.map(r=>r.timezone);
ok(tzs[0] === 'Asia/Tokyo' && tzs[1] === 'UTC', 'signup timezone stored, invalid falls back to UTC');
// ---- cross-user isolation for new features
ok((await as(B, `select * from occasions`)).rows.length === 0, 'B cannot read A occasions');
ok((await as(B, `update occasions set title='x' where person_id='${pid}' returning id`)).rows.length === 0, 'B cannot update A occasions');
ok((await as(B, `delete from occasions where person_id='${pid}' returning id`)).rows.length === 0, 'B cannot delete A occasions');
denied = false; try { await as(B, `insert into liked_items (person_id, title) values ('${pid}','x')`); } catch { denied = true; }
ok(denied, 'B cannot attach gift idea to A person');
await as(A, `insert into liked_items (person_id, title) values ('${pid}','Lavanta mum')`);
ok((await as(B, `select * from liked_items`)).rows.length === 0, 'B cannot read A gift ideas');
await as(A, `update people set interests='{technology,coffee,"El yapımı seramik"}' where id='${pid}'`);
ok(JSON.stringify((await as(A, `select interests from people where id='${pid}'`)).rows[0].interests) === '["technology","coffee","El yapımı seramik"]', 'multi-select interests stored (preset + custom)');
ok((await as(A, `select count(*)::int c from people where interests @> '{coffee}'`)).rows[0].c === 1, 'interest containment query works');
// ---- phase 2: memories, gift lists, gift history
const expectBlocked = async (uid, sql, label) => { let b = false; try { await as(uid, sql); } catch { b = true; } ok(b, label); };
const mid = (await as(A, `insert into memories (person_id, body, happened_on) values ('${pid}','Kapadokya gezisi','2024-05-01') returning id`)).rows[0].id;
ok((await as(B, `select * from memories`)).rows.length === 0, 'B cannot read A memories');
ok((await as(B, `update memories set body='x' where id='${mid}' returning id`)).rows.length === 0, 'B cannot update A memories');
await expectBlocked(B, `insert into memories (person_id, body) values ('${pid}','x')`, 'B cannot add memory to A person');
await expectBlocked(A, `insert into memories (person_id, body) values ('${pid}','')`, 'empty memory rejected');
const lid = (await as(A, `insert into gift_lists (person_id, title, budget, currency) values ('${pid}','Yılbaşı',1500,'TRY') returning id`)).rows[0].id;
await expectBlocked(A, `insert into gift_lists (title, budget) values ('Bütçe/para birimi yok',100)`, 'budget requires currency');
const generalList = (await as(A, `insert into gift_lists (title) values ('Genel fikirler') returning id`)).rows[0].id;
ok(!!generalList, 'list without person allowed');
const iid = (await as(A, `insert into gift_list_items (list_id, title, price, note) values ('${lid}','Seramik kupa',450,'Mavi tonlar') returning id`)).rows[0].id;
await expectBlocked(B, `insert into gift_list_items (list_id, title) values ('${lid}','x')`, 'B cannot add item to A list');
ok((await as(B, `update gift_list_items set is_purchased=true where id='${iid}' returning id`)).rows.length === 0, 'B cannot update A list items');
await as(A, `update gift_list_items set is_purchased=true where id='${iid}'`);
const occId = (await as(A, `select id from occasions where person_id='${pid}' and kind='birthday'`)).rows[0].id;
const gid = (await as(A, `insert into gifts_given (person_id, title, given_on, occasion_id, price, currency, rating, reaction, source_list_item_id)
  values ('${pid}','Seramik kupa','2026-12-27','${occId}',450,'TRY',5,'Çok sevdi','${iid}') returning id`)).rows[0].id;
await expectBlocked(A, `insert into gifts_given (person_id, title, source_list_item_id) values ('${pid}','Kopya','${iid}')`, 'same list item cannot be recorded twice');
await expectBlocked(A, `insert into gifts_given (person_id, title, rating) values ('${pid}','x',6)`, 'rating must be 1-5');
await expectBlocked(A, `insert into gifts_given (person_id, title, price) values ('${pid}','x',10)`, 'price requires currency');
ok((await as(B, `select * from gifts_given`)).rows.length === 0, 'B cannot read A gift history');
// B creates own person and tries to link A's occasion / list item
const pidB = (await as(B, `insert into people (name) values ('Bob') returning id`)).rows[0].id;
await expectBlocked(B, `insert into gifts_given (person_id, title, occasion_id) values ('${pidB}','x','${occId}')`, "B cannot link A's occasion");
await expectBlocked(B, `insert into gifts_given (person_id, title, source_list_item_id) values ('${pidB}','x','${iid}')`, "B cannot link A's list item");
// deleting list item / occasion keeps history, clears link
await as(A, `delete from gift_list_items where id='${iid}'`);
ok((await as(A, `select source_list_item_id from gifts_given where id='${gid}'`)).rows[0].source_list_item_id === null, 'deleting list item keeps gift, clears link');
await as(A, `delete from occasions where id='${occId}'`);
const g = (await as(A, `select occasion_id, rating, user_id from gifts_given where id='${gid}'`)).rows[0];
ok(g.occasion_id === null && g.rating === 5 && g.user_id === A, 'deleting occasion keeps gift, clears link (user_id intact)');
// ---- cascade
await as(A, `delete from people where id='${pid}'`);
ok((await db.query(`select (select count(*) from occasions where user_id='${A}')::int o, (select count(*) from notifications where user_id='${A}')::int n, (select count(*) from notification_log where user_id='${A}')::int l`)).rows[0].o === 0, 'deleting person removes occasions/notifications');
const after = (await db.query(`select (select count(*) from memories where user_id='${A}')::int m, (select count(*) from gifts_given where user_id='${A}')::int g, (select person_id from gift_lists where id='${lid}') lp, (select count(*) from gift_lists where user_id='${A}')::int l`)).rows[0];
ok(after.m === 0 && after.g === 0, 'deleting person removes memories and gift history');
ok(after.l === 2 && after.lp === null, 'deleting person keeps lists, detaches them');
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
process.exit(fails ? 1 : 0);

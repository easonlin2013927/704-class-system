import {db} from './db.mjs';
export async function migrateBroadcast(){await db.query(`
 create table if not exists broadcast_jobs(id uuid primary key,author_id uuid references accounts704(id) on delete set null,message text not null,created_at timestamptz not null default now());
 create table if not exists broadcast_targets(id uuid primary key,job_id uuid not null references broadcast_jobs(id) on delete cascade,account_id uuid references accounts704(id) on delete set null,account_name text not null,role text not null,subscription jsonb,status text not null,reason text not null default '',updated_at timestamptz not null default now());
 create index if not exists broadcast_targets_job on broadcast_targets(job_id,status);
 `);}

#!/usr/bin/env bash
set -euo pipefail
# Read-only aggregates; never print recipients, codes, tokens or credentials.
docker exec -i api704 node --input-type=module <<'NODE'
import {db} from './db.mjs';
try{
 const statuses=await db.query("select q.status,count(*)::int as total from school_mail_queue q join account_security_codes704 c on c.id=q.security_code_id where c.action='PASSWORD_RESET' and q.created_at>now()-interval '24 hours' group by q.status");
 const timing=await db.query("select count(*) filter(where q.status='pending' and q.next_attempt>=c.expires_at)::int as retry_after_expiry,count(*) filter(where q.attempts>0)::int as smtp_failures from school_mail_queue q join account_security_codes704 c on c.id=q.security_code_id where c.action='PASSWORD_RESET' and q.created_at>now()-interval '24 hours'");
 const sent=await db.query("select (select count(*) from school_mail_deliveries where sent_at>now()-interval '24 hours')+(select count(*) from school_mail_queue where kind='verification' and sent_at>now()-interval '24 hours') as total");
 console.log(JSON.stringify({smtpConfigured:Boolean(process.env.MAIL_GMAIL_USER&&process.env.MAIL_GMAIL_APP_PASSWORD),resetLast24Hours:statuses.rows,timing:timing.rows[0],sentLast24Hours:Number(sent.rows[0].total),dailyLimit:400},null,2));
}catch(error){console.error('PASSWORD_RESET_DIAGNOSTIC_FAILED',error.code||'UNKNOWN');process.exitCode=1;}
finally{await db.end();}
NODE

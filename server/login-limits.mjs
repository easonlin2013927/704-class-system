import {createHash} from 'node:crypto';
import {isIP} from 'node:net';

export function loginSource(request) {
  const address=request.headers['cf-connecting-ip'];
  return typeof address==='string'&&isIP(address)?address:request.socket?.remoteAddress||'unknown';
}

export async function limitLogin(db,account,source,accountLimit=8) {
  const keys=['login-account-source:'+account+':'+source,'login-source:'+source]
    .map(value=>createHash('sha256').update(value).digest('hex'));
  // Reserve attempts before password work so simultaneous requests share the limit.
  const result=await db.query(`
    insert into account_email_limits704(key)
    select unnest($1::text[])
    on conflict(key) do update set
      attempts=case when account_email_limits704.window_start<=now()-interval '15 minutes'
        then 1 else account_email_limits704.attempts+1 end,
      window_start=case when account_email_limits704.window_start<=now()-interval '15 minutes'
        then now() else account_email_limits704.window_start end
    returning key,attempts`,[keys]);
  if(result.rows.some(row=>row.attempts>(row.key===keys[0]?accountLimit:80))) {
    throw Object.assign(new Error('登入次數過多，請十五分鐘後再試'),{status:429});
  }
}

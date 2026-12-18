const address=value=>typeof value==='string'&&value.length<=254&&/^[A-Za-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(value);
export function mailSettings(env,monitor=false){
 const provider=(monitor?env.MONITOR_MAIL_PROVIDER:env.MAIL_PROVIDER)||'gmail';
 const agent=provider==='agentmail';
 const user=agent?(monitor?env.MONITOR_AGENTMAIL_INBOX_ID:env.AGENTMAIL_INBOX_ID):(monitor?env.MONITOR_GMAIL_USER:env.MAIL_GMAIL_USER);
 const password=agent?(monitor?env.MONITOR_AGENTMAIL_API_KEY:env.AGENTMAIL_API_KEY):(monitor?env.MONITOR_GMAIL_PASSWORD:env.MAIL_GMAIL_APP_PASSWORD);
 const disabled=['true','1'].includes(String(env.MAIL_DELIVERY_DISABLED||''));
 const maximum=agent?100:400,requested=Number(env.MAIL_DAILY_LIMIT);
 const dailyLimit=Number.isInteger(requested)&&requested>=1&&requested<=maximum?requested:agent?75:400;
 return {provider,user,password,host:agent?'smtp.agentmail.to':'smtp.gmail.com',port:465,secure:true,dailyLimit,
  available:!disabled&&['gmail','agentmail'].includes(provider)&&address(user)&&typeof password==='string'&&password.trim().length>0&&!/[\r\n]/.test(password)};
}

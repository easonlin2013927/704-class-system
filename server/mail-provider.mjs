const address=value=>typeof value==='string'&&value.length<=254&&/^[A-Za-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(value);
export function mailSettings(env,monitor=false){
 const provider=(monitor?env.MONITOR_MAIL_PROVIDER:env.MAIL_PROVIDER)||'gmail';
 const agent=provider==='agentmail',brevo=provider==='brevo';
 const user=brevo?(monitor?env.MONITOR_BREVO_SENDER_ADDRESS:env.BREVO_SENDER_ADDRESS):agent?(monitor?env.MONITOR_AGENTMAIL_INBOX_ID:env.AGENTMAIL_INBOX_ID):(monitor?env.MONITOR_GMAIL_USER:env.MAIL_GMAIL_USER);
 const authUser=brevo?(monitor?env.MONITOR_BREVO_SMTP_LOGIN:env.BREVO_SMTP_LOGIN):user;
 const password=brevo?(monitor?env.MONITOR_BREVO_SMTP_KEY:env.BREVO_SMTP_KEY):agent?(monitor?env.MONITOR_AGENTMAIL_API_KEY:env.AGENTMAIL_API_KEY):(monitor?env.MONITOR_GMAIL_PASSWORD:env.MAIL_GMAIL_APP_PASSWORD);
 const disabled=['true','1'].includes(String(env.MAIL_DELIVERY_DISABLED||''));
 const maximum=brevo?300:agent?100:400,requested=Number(env.MAIL_DAILY_LIMIT);
 const dailyLimit=Number.isInteger(requested)&&requested>=1&&requested<=maximum?requested:brevo?270:agent?75:400;
 return {provider,user,authUser,password,host:brevo?'smtp-relay.brevo.com':agent?'smtp.agentmail.to':'smtp.gmail.com',port:465,secure:true,dailyLimit,
  available:!disabled&&['gmail','agentmail','brevo'].includes(provider)&&address(user)&&!(brevo&&/@smtp-brevo\.com$/i.test(user))&&address(authUser)&&typeof password==='string'&&password.trim().length>0&&!/[\r\n]/.test(password)};
}

const encoder=new TextEncoder();
const email=value=>typeof value==='string'&&/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(value)&&value.length<=254;
const failure=code=>Object.assign(new Error(code),{code});
const b64=value=>btoa(String.fromCharCode(...encoder.encode(value)));
export async function sendGmail(socket,{user,password,to},{subject,text,messageId=crypto.randomUUID()},{timeoutMs=15000}={}){
 if(!email(user)||!email(to)||typeof password!=='string'||!password.trim()){socket.close().catch(()=>{});throw failure('SMTP_NOT_CONFIGURED');}
 let reader,writer,buffer='',accepted=false;
 socket.closed?.catch(()=>{});
 const run=async()=>{
  await socket.opened;
  reader=socket.readable.getReader();writer=socket.writable.getWriter();const decoder=new TextDecoder();
  const read=async expected=>{
   let size=0;
   while(true){
    let end;
    while((end=buffer.indexOf('\n'))>=0){
     const line=buffer.slice(0,end).replace(/\r$/,'');buffer=buffer.slice(end+1);
     if(!/^\d{3}[ -]/.test(line))throw failure('SMTP_PROTOCOL');
     if(line[3]===' '){if(Number(line.slice(0,3))!==expected)throw failure(expected===235?'SMTP_AUTH_REJECTED':'SMTP_REJECTED');return;}
    }
    const part=await reader.read();if(part.done)throw failure('SMTP_DISCONNECTED');size+=part.value.byteLength;if(size>16384)throw failure('SMTP_PROTOCOL');buffer+=decoder.decode(part.value,{stream:true});
   }
  };
  const command=async(value,code)=>{await writer.write(encoder.encode(value+'\r\n'));await read(code);};
  await read(220);await command('EHLO 704-system-monitor',250);await command('AUTH LOGIN',334);await command(b64(user),334);await command(b64(password.replace(/\s/g,'')),235);
  await command(`MAIL FROM:<${user}>`,250);await command(`RCPT TO:<${to}>`,250);await command('DATA',354);
  const body=text.replace(/\r?\n/g,'\r\n').replace(/(^|\r\n)\./g,'$1..');
  const id=/^[a-f0-9-]{16,80}$/i.test(messageId)?messageId:crypto.randomUUID();
  await command([`From: 704 System Monitor <${user}>`,`To: <${to}>`,`Subject: =?UTF-8?B?${b64(subject)}?=`,`Date: ${new Date().toUTCString()}`,`Message-ID: <${id}@704-monitor.workers.dev>`,'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: 8bit','',body,'\r\n.'].join('\r\n'),250);
  accepted=true;try{await command('QUIT',221);}catch{}
  return {accepted:true};
 };
 let timer;
 try{return await Promise.race([run(),new Promise((_,reject)=>{timer=setTimeout(()=>{socket.close().catch(()=>{});reject(failure('SMTP_TIMEOUT'));},timeoutMs);})]);}
 catch(error){if(accepted)return {accepted:true};throw error.code?error:failure('SMTP_FAILED');}
 finally{clearTimeout(timer);try{reader?.releaseLock();writer?.releaseLock();}catch{}socket.close().catch(()=>{});}
}

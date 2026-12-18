import {buildMail} from '../../server/mail-template.mjs';
const encoder=new TextEncoder();
const email=value=>typeof value==='string'&&/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(value)&&value.length<=254;
const failure=code=>Object.assign(new Error(code),{code});
const b64=value=>btoa(String.fromCharCode(...encoder.encode(value)));
const mimeBase64=value=>(b64(value).match(/.{1,76}/g)||[]).join('\r\n');
function mimeSubject(value){
 const chunks=[];let chunk='',size=0;
 for(const char of String(value)){const length=encoder.encode(char).length;if(size+length>42&&chunk){chunks.push(chunk);chunk='';size=0;}chunk+=char;size+=length;}
 if(chunk)chunks.push(chunk);
 return chunks.map(value=>`=?UTF-8?B?${b64(value)}?=`).join('\r\n ');
}
export async function sendGmail(socket,{user,authUser=user,password,to},{subject,text,messageId=crypto.randomUUID()},{timeoutMs=15000}={}){
 if(!email(user)||!email(authUser)||!email(to)||typeof password!=='string'||!password.trim()){socket.close().catch(()=>{});throw failure('SMTP_NOT_CONFIGURED');}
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
  await read(220);await command('EHLO 704-system-monitor',250);await command('AUTH LOGIN',334);await command(b64(authUser),334);await command(b64(password.replace(/\s/g,'')),235);
  await command(`MAIL FROM:<${user}>`,250);await command(`RCPT TO:<${to}>`,250);await command('DATA',354);
  const {html}=buildMail({kind:'system-monitor',title:JSON.stringify({subject,text})});
  const boundary='704-alternative-'+crypto.randomUUID();
  const body=[`--${boundary}`,'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',mimeBase64(text),`--${boundary}`,'Content-Type: text/html; charset=UTF-8','Content-Transfer-Encoding: base64','',mimeBase64(html),`--${boundary}--`,''].join('\r\n');
  const id=/^[a-f0-9-]{16,80}$/i.test(messageId)?messageId:crypto.randomUUID();
  await command([`From: =?UTF-8?B?${b64('704班級系統')}?= <${user}>`,`To: <${to}>`,`Subject: ${mimeSubject(subject)}`,`Date: ${new Date().toUTCString()}`,`Message-ID: <${id}@704-monitor.workers.dev>`,'MIME-Version: 1.0',`Content-Type: multipart/alternative; boundary="${boundary}"`,'',body.replace(/(^|\r\n)\./g,'$1..'),'\r\n.'].join('\r\n'),250);
  accepted=true;try{await command('QUIT',221);}catch{}
  return {accepted:true};
 };
 let timer;
 try{return await Promise.race([run(),new Promise((_,reject)=>{timer=setTimeout(()=>{socket.close().catch(()=>{});reject(failure('SMTP_TIMEOUT'));},timeoutMs);})]);}
 catch(error){if(accepted)return {accepted:true};throw error.code?error:failure('SMTP_FAILED');}
 finally{clearTimeout(timer);try{reader?.releaseLock();writer?.releaseLock();}catch{}socket.close().catch(()=>{});}
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {sendGmail} from './smtp.mjs';
import {notificationText} from './control.mjs';
import {buildMail} from '../../server/mail-template.mjs';
function socketFixture({rejectAuth=false,stall=false,failQuit=false}={}){
 let input,closed=false;const commands=[];
 const enc=new TextEncoder();
 const readable=new ReadableStream({start(controller){input=controller;if(!stall)controller.enqueue(enc.encode('220 smtp.example ready\r\n'));}});
 const writable=new WritableStream({write(bytes){
  const text=new TextDecoder().decode(bytes);commands.push(text);const n=commands.length;
  let reply=n===1?'250-smtp.example\r\n250 AUTH LOGIN\r\n':n===2||n===3?'334 continue\r\n':n===4?(rejectAuth?'535 auth rejected\r\n':'235 authenticated\r\n'):n===7?'354 send data\r\n':n===9?'221 goodbye\r\n':'250 accepted\r\n';
  if(n===9&&failQuit){input.error(Error('reset'));return;}input.enqueue(enc.encode(reply));
 }});
 return {commands,opened:Promise.resolve(),closed:Promise.resolve(),readable,writable,close:async()=>{if(!closed){closed=true;try{input.close();}catch{}}}};
}
const config={user:'monitor@example.com',to:'admin@example.com',password:'test-only-secret'};
test('Brevo SMTP authenticates with its technical login while keeping verified From and envelope addresses',async()=>{
 const socket=socketFixture();await sendGmail(socket,{...config,authUser:'12345@smtp-brevo.com'},{subject:'fixture',text:'body'});
 assert.equal(socket.commands[2],Buffer.from('12345@smtp-brevo.com').toString('base64')+'\r\n');
 assert.equal(socket.commands[4],'MAIL FROM:<monitor@example.com>\r\n');
 assert.match(socket.commands[7],/<monitor@example.com>/);assert.doesNotMatch(socket.commands[7],/12345@smtp-brevo.com/);
});
function alternatives(wire){
 const boundary=wire.match(/multipart\/alternative; boundary="([^"]+)"/)?.[1];assert.ok(boundary);
 return Object.fromEntries(wire.split('--'+boundary).slice(1,-1).map(part=>{const [headers,...body]=part.split('\r\n\r\n');assert.match(headers,/Content-Transfer-Encoding: base64/);const kind=headers.match(/Content-Type: text\/(plain|html)/)?.[1];return [kind,Buffer.from(body.join('\r\n\r\n').trim(),'base64').toString('utf8')];}));
}
test('SMTP sends multipart HTML, preserves text and accepts a completed delivery even if QUIT disconnects',async()=>{
 const socket=socketFixture({failQuit:true});const result=await sendGmail(socket,config,{subject:'監測測試',text:'.line\nnormal'});
 assert.equal(result.accepted,true);assert.match(socket.commands[7],/Subject: =\?UTF-8\?B\?/);
 assert.ok(socket.commands[7].includes('From: =?UTF-8?B?'+Buffer.from('704班級系統').toString('base64')+'?= <monitor@example.com>'));
 const parts=alternatives(socket.commands[7]);assert.equal(parts.plain,'.line\nnormal');assert.match(parts.html,/<html lang="zh-Hant">/);assert.match(parts.html,/SYSTEM STATUS/);
 assert.doesNotMatch(socket.commands[7],/[^\x00-\x7f]/);
});

test('outage, recovery, backup and test notifications share the system HTML and safely escape diagnostic content',async()=>{
 for(const kind of ['outage','recovery','backup-failed','backup-stale','test']){
  const event=notificationText({kind,target:'api',createdAt:'2026-12-18T00:00:00Z',reason:'<script>bad</script>\n.\n繁體中文'});
  const socket=socketFixture();await sendGmail(socket,config,event);const parts=alternatives(socket.commands[7]);
  assert.equal(parts.plain,event.text);assert.equal(parts.html,buildMail({kind:'system-monitor',title:JSON.stringify(event)}).html);
  assert.match(parts.html,/704班級系統/);assert.match(parts.html,/&lt;script&gt;/);assert.doesNotMatch(parts.html,/<script>/);
  const subject=socket.commands[7].split('Subject: ')[1].split('\r\nDate:')[0];
  const words=[...subject.matchAll(/=\?UTF-8\?B\?([A-Za-z0-9+/=]+)\?=/g)];
  assert.ok(words.every(word=>word[0].length<=75));assert.equal(words.map(word=>Buffer.from(word[1],'base64').toString('utf8')).join(''),event.subject);
 }
});
test('SMTP authentication and timeout failures expose only safe codes',async()=>{
 await assert.rejects(sendGmail(socketFixture({rejectAuth:true}),config,{subject:'test',text:'body'}),e=>e.code==='SMTP_AUTH_REJECTED'&&!e.message.includes(config.password));
 await assert.rejects(sendGmail(socketFixture({stall:true}),config,{subject:'test',text:'body'},{timeoutMs:10}),e=>e.code==='SMTP_TIMEOUT');
});

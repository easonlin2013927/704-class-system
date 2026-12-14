import test from 'node:test';
import assert from 'node:assert/strict';
import {sendGmail} from './smtp.mjs';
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
test('SMTP accepts multiline replies, encodes subject, dot-stuffs text and recognizes accepted mail even if QUIT disconnects',async()=>{
 const socket=socketFixture({failQuit:true});const result=await sendGmail(socket,config,{subject:'監測測試',text:'.line\nnormal'});
 assert.equal(result.accepted,true);assert.match(socket.commands[7],/Subject: =\?UTF-8\?B\?/);assert.match(socket.commands[7],/\r\n\.\.line\r\nnormal/);
});
test('SMTP authentication and timeout failures expose only safe codes',async()=>{
 await assert.rejects(sendGmail(socketFixture({rejectAuth:true}),config,{subject:'test',text:'body'}),e=>e.code==='SMTP_AUTH_REJECTED'&&!e.message.includes(config.password));
 await assert.rejects(sendGmail(socketFixture({stall:true}),config,{subject:'test',text:'body'},{timeoutMs:10}),e=>e.code==='SMTP_TIMEOUT');
});

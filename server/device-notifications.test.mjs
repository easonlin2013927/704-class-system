import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {PGlite} from '@electric-sql/pglite';
import {disableDeviceNotifications,isDeviceNotificationPath} from './device-notifications.mjs';
test('retired push paths are recognized and existing subscriptions and pending deliveries are revoked',async()=>{
 for(const path of ['/school/push-key','/school/push-subscription','/school/broadcasts','/school/broadcast-latest','/school/broadcasts/latest'])assert.equal(isDeviceNotificationPath(path),true);
 assert.equal(isDeviceNotificationPath('/school/notification-settings'),false);const pg=new PGlite();
 try{await pg.exec("create table school_push_subscriptions(endpoint text);insert into school_push_subscriptions values('fixture');create table broadcast_targets(status text,reason text,subscription jsonb,updated_at timestamptz);insert into broadcast_targets values('pending','','{}',now());");await disableDeviceNotifications(pg);assert.equal((await pg.query('select count(*)::int as n from school_push_subscriptions')).rows[0].n,0);const row=(await pg.query('select * from broadcast_targets')).rows[0];assert.equal(row.status,'disabled');assert.equal(row.subscription,null);}finally{await pg.close();}
});
test('service worker updates unsubscribe and close existing notifications without registering push display handlers',async()=>{
 const listeners={};let unsubscribed=0,closed=0,complete;
 const source=await readFile(new URL('../service-worker.js',import.meta.url),'utf8');runInNewContext(source,{self:{addEventListener:(name,handler)=>{listeners[name]=handler;},registration:{pushManager:{getSubscription:async()=>({unsubscribe:async()=>{unsubscribed++;}})},getNotifications:async()=>[{close(){closed++;}}]},clients:{claim:async()=>{}}},caches:{keys:async()=>[]},Response});
 assert.equal(listeners.push,undefined);assert.equal(listeners.notificationclick,undefined);listeners.activate({waitUntil(value){complete=value;}});await complete;assert.equal(unsubscribed,1);assert.equal(closed,1);
});

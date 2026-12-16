export const deviceNotificationsMessage='裝置通知已停用，請使用電子郵件通知';
export const isDeviceNotificationPath=path=>/^\/school\/(?:push-key|push-subscription|broadcast-latest|broadcasts(?:\/(?:latest|[0-9a-f-]{36}))?)$/i.test(path);
export async function disableDeviceNotifications(db){
 await db.query('delete from school_push_subscriptions');
 await db.query("update broadcast_targets set status='disabled',reason='裝置通知功能已停用',subscription=null,updated_at=now() where status='pending' or subscription is not null");
}

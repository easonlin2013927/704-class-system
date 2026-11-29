async page=>{
 const checks=[],check=(value,label)=>{if(!value)throw Error(label);checks.push(label);};
 await page.context().unroute('**/preview-api/**');await page.unroute('**/preview-api/**');
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 let mode='otp',changed=false,mutations=[],requests=[];
 const profile=()=>({id:'10000000-0000-4000-8000-000000000001',role:'admin',display_name:'Fixture Admin',theme:'dark',must_change_password:!changed});
 await page.context().route('**/preview-api/**',async route=>{
  const path=new URL(route.request().url()).pathname.replace('/preview-api',''),method=route.request().method();let body=[];
  if(path==='/me')body=profile();
  if(path==='/public/auth-config')body={firebase:{enabled:false}};
  if(path==='/public/banner')body={enabled:false,content:''};
  if(path==='/school/permissions')body={permissions:{publish:true,homework:true,records:true,accounts:true,site_settings:true}};
  if(path==='/school/preferences')body={favorites:[]};
  if(path==='/account/security-code/request'){requests.push(route.request().postDataJSON());body={mode,challengeId:'proof',expiresAt:Date.now()+300000,resendAfter:60,maskedAddress:'f***@example.test'};}
  if(path==='/account/password'&&method==='POST'){mutations.push(route.request().postDataJSON());changed=true;body={token:'replacement-fixture-token',remembered:true,profile:profile()};}
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
 });
 await page.setViewportSize({width:1280,height:900});
 const open=()=>page.goto('http://127.0.0.1:4173/?otp-integration='+Date.now()+'#/admin/login');
 const submitPassword=async()=>{
  await page.locator('#change-password-form').waitFor();
  await page.locator('#change-password-form [name=current_password]').fill('old-password');
  await page.locator('#change-password-form [name=new_password]').fill('new-password-123');
  await page.locator('#change-password-form [name=confirmation]').fill('new-password-123');
  await page.locator('#change-password-form [type=submit]').click();
  await page.locator('[data-otp-submit]:enabled').waitFor();
 };
 await open();await submitPassword();
 check(requests[0].action==='PASSWORD_CHANGE'&&mutations.length===0,'Forced password screen requests approval before mutation');
 await page.locator('#security-otp').fill('123456');await page.locator('[data-otp-submit]').click();await page.locator('[data-otp-success]').waitFor();
 check(mutations[0].challengeId==='proof'&&mutations[0].code==='123456','Actual password endpoint receives OTP proof');
 await page.keyboard.press('Escape');await page.locator('.topbar').waitFor();
 check(await page.locator('#change-password-form').count()===0,'Successful password change exits forced screen');
 check(await page.locator('.school-nav [data-school-view=today]').getAttribute('aria-current')==='page','Required password change finishes on Today');
 await page.keyboard.press('Control+k');await page.locator('.video-command').waitFor();await page.locator('[data-command-close]').click();
 check(await page.locator('[data-video-search]').count()===1,'Authenticated dashboard exposes command search');
 mode='password';changed=false;await open();await submitPassword();
 await page.locator('.otp-dialog [name=current_password]').fill('corrected-current');await page.locator('[data-otp-submit]').click();await page.locator('[data-otp-success]').waitFor();
 check(mutations.at(-1).current_password==='corrected-current'&&!('code' in mutations.at(-1)),'No-primary fallback replaces original current password with entered proof');
 await page.locator('[data-otp-cancel]').click();await page.locator('.topbar').waitFor();
 check(errors.length===0,'Real app integration has no uncaught JavaScript errors');
 return {passed:checks.length,checks};
}

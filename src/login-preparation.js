export const loginBlocked=(role,banner)=>role!=='admin'&&banner?.maintenance?.enabled===true;

export function prepareLogin(role,{loadBanner,loadConfig,preloadCaptcha}) {
  // Start independent first-party requests together. The public status gates
  // every third-party verification request.
  const config=loadConfig();
  config.catch(()=>{});
  return loadBanner().catch(error=>{
    if(role==='admin')return {};
    throw error;
  }).then(banner=>{
    if(!loginBlocked(role,banner))config.then(preloadCaptcha).catch(()=>{});
    return {banner,config};
  });
}

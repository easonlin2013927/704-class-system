export function glassModeMarkup(){return `<section class="glass-mode-panel" data-glass-modes hidden aria-label="Liquid Glass 明暗設定"><h3>Liquid Glass 光學材質</h3><p>中性透明灰色導覽、柔和邊光與清晰內容卡片。移動游標可看見導覽表面的追光；減少動態效果與高對比設定會優先套用。</p><div class="segmented-control" role="group" aria-label="玻璃明暗主題"><button type="button" data-glass-mode="dark" aria-pressed="false"><span aria-hidden="true">☾</span> 深色玻璃</button><button type="button" data-glass-mode="light" aria-pressed="false"><span aria-hidden="true">☀</span> 亮色玻璃</button></div><p class="muted">可即時預覽。按下「儲存系統風格」後，明暗選擇會跟隨帳號保留。</p></section>`;}
export function mountThemeChoices(root,{initial,onChange}){
 let theme=initial,mode=initial==='liquid-glass-light'?'light':'dark';
 function update(){
  const glass=theme==='liquid-glass'||theme==='liquid-glass-light';
  for(const button of root.querySelectorAll('[data-theme-choice]'))button.setAttribute('aria-pressed',String(button.dataset.themeChoice===theme||(glass&&button.dataset.themeChoice==='liquid-glass')));
  root.querySelector('[data-glass-modes]').hidden=!glass;
  for(const button of root.querySelectorAll('[data-glass-mode]'))button.setAttribute('aria-pressed',String(button.dataset.glassMode===mode));
 }
 function select(value){theme=value;update();onChange(value);}
 for(const button of root.querySelectorAll('[data-theme-choice]'))button.addEventListener('click',()=>select(button.dataset.themeChoice==='liquid-glass'&&mode==='light'?'liquid-glass-light':button.dataset.themeChoice));
 for(const button of root.querySelectorAll('[data-glass-mode]'))button.addEventListener('click',()=>{mode=button.dataset.glassMode;select(mode==='light'?'liquid-glass-light':'liquid-glass');});
 update();
}

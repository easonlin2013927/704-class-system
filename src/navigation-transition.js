// Shared selection geometry: native Apple materials are not available in CSS.
export function navigationTransition(from,to,{liquid=false,canMove=false,sameRegion=false}={}){
 const options={duration:liquid?420:220,easing:liquid?'cubic-bezier(.22,1,.36,1)':'cubic-bezier(.22,.61,.36,1)'};
 if(!canMove||(!liquid&&!sameRegion)||to.width<=0||to.height<=0)return {frames:[{opacity:0},{opacity:1}],options};
 const dx=from.x-to.x,dy=from.y-to.y,sx=from.width/to.width,sy=from.height/to.height;
 const start={transform:`translate(${dx}px,${dy}px) scale(${sx},${sy})`},end={transform:'none'};
 if(!liquid)return {frames:[start,end],options};
 const distance=Math.hypot(dx,dy),stretch=Math.min(.12,distance/900);
 return {frames:[start,{offset:.58,transform:`translate(${dx*.2}px,${dy*.2}px) scale(${1+(Math.abs(dx)>Math.abs(dy)?stretch:0)},${1+(Math.abs(dy)>=Math.abs(dx)?stretch:0)})`},end],options};
}

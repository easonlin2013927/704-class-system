export function eagerAssets(outputs,entry){
 const seen=new Set();
 function visit(path){
  if(seen.has(path)||!outputs[path])return;
  seen.add(path);
  for(const dependency of outputs[path].imports||[])if(!dependency.external&&dependency.kind!=='dynamic-import')visit(dependency.path);
 }
 visit(entry);return [...seen];
}

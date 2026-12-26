export async function readJsonBody(request,{maxBytes=262144}={}){
 const chunks=[];let length=0;
 for await(const chunk of request){
  const bytes=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);
  length+=bytes.length;
  if(length>maxBytes)throw Object.assign(Error('內容過長'),{status:413});
  chunks.push(bytes);
 }
 const text=Buffer.concat(chunks,length).toString('utf8');
 try{return JSON.parse(text);}catch{throw Object.assign(Error('JSON 格式錯誤'),{status:400});}
}

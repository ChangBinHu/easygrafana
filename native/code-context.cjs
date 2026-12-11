'use strict';
const fs=require('node:fs');const fsp=fs.promises;const path=require('node:path');const os=require('node:os');const {createHash}=require('node:crypto');
const EXT=new Set(['.go','.js','.cjs','.mjs','.ts','.tsx','.jsx','.py','.java','.kt','.rs','.c','.h','.cpp','.cs','.rb','.php','.swift','.vue','.sql','.proto']);
const SKIP=new Set(['node_modules','vendor','dist','build','target','coverage','__pycache__','venv','env','logs','fixtures','testdata']);
const SECRET=/(?:^|[._-])(?:secrets?|credentials?|passwords?|tokens?|private|certificates?|config|settings)(?:[._-]|$)/i;
const LIMIT={entries:10000,files:600,bytes:8*1024*1024,fileBytes:256*1024,snippets:12,characters:48000};
function redact(line){
  return /(?:api[_-]?key|secret|password|passwd|token|authorization|private[_-]?key)\s*[=:]\s*['"`][^'"`]+['"`]|-----BEGIN .*PRIVATE KEY-----|\bsk-[A-Za-z0-9_-]{12,}|\bAKIA[A-Z0-9]{16}\b/i.test(line)?'[REDACTED: possible credential]':line;
}
async function retrieve(project,query,{signal}={}){
  if(typeof project!=='string'||!path.isAbsolute(project)||project.length>4096||typeof query!=='string'||Buffer.byteLength(query)>600000)throw Error('请填写有效的本机项目绝对路径，并缩小检索内容。');
  let root;try{root=await fsp.realpath(project);if(!(await fsp.stat(root)).isDirectory())throw Error();}catch{throw Error('本机项目目录不存在或无法读取。');}
  const home=await fsp.realpath(os.homedir());
  if(root===path.parse(root).root || root===home || home.startsWith(root+path.sep) || ['/etc','/private','/System','/Library','/usr','/var','/tmp','/Users'].includes(root))throw Error('请选择具体项目目录，不能使用系统目录或整个用户目录。');
  const check=()=>{if(signal?.aborted)throw Error('代码检索已取消。');};check();
  const references=[...query.matchAll(/([\w./\\-]+\.(?:go|[cm]?js|tsx?|jsx|py|java|kt|rs|c|h|cpp|cs|rb|php|swift|vue|sql|proto))(?::(\d+))?/g)].slice(0,80).map(m=>({file:m[1].replace(/\\/g,'/'),line:Number(m[2])||1}));
  const stop=new Set(['error','message','request','response','level','info','debug','false','true','null','const','return','function','string','context','content','original_context','completed_turns','current_question']);
  const tokens=[...new Set((query.match(/[A-Za-z_][A-Za-z0-9_]{3,79}/g)||[]).filter(s=>!stop.has(s.toLowerCase())))].sort((a,b)=>Number(/[A-Z_]/.test(b))-Number(/[A-Z_]/.test(a))).slice(0,60);
  let entries=0,scanned=0,bytes=0,truncated=false,unreadable=0;const candidates=[],matches=[];
  async function walk(dir){
    check();let list;try{list=await fsp.readdir(dir,{withFileTypes:true});}catch{unreadable++;return;}
    list.sort((a,b)=>a.name.localeCompare(b.name));
    for(const entry of list){
      check();if(++entries>LIMIT.entries){truncated=true;return;}
      if(entry.name.startsWith('.')||SKIP.has(entry.name)||SECRET.test(entry.name)||entry.isSymbolicLink())continue;
      const full=path.join(dir,entry.name);
      if(entry.isDirectory()){await walk(full);if(entries>LIMIT.entries)return;}
      else if(entry.isFile()&&EXT.has(path.extname(entry.name).toLowerCase())&&!/\.(min|generated)\./i.test(entry.name)){
        const rel=path.relative(root,full).split(path.sep).join('/');
        const ref=references.find(r=>r.file===rel||r.file.endsWith('/'+rel)) || references.find(r=>path.posix.basename(r.file)===entry.name);
        candidates.push({full,rel,ref});
      }
    }
  }
  await walk(root);candidates.sort((a,b)=>Number(!!b.ref)-Number(!!a.ref)||a.rel.localeCompare(b.rel));
  for(const item of candidates){
    check();if(scanned>=LIMIT.files||bytes>=LIMIT.bytes){truncated=true;break;}
    let handle;
    try{
      const real=await fsp.realpath(item.full);if(real!==item.full || !real.startsWith(root+path.sep))continue;
      handle=await fsp.open(item.full,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
      const stat=await handle.stat();if(!stat.isFile()||stat.nlink!==1||stat.size>LIMIT.fileBytes){truncated=true;continue;}
      // Fixed-size read also bounds files that grow after stat().
      const buffer=Buffer.alloc(LIMIT.fileBytes+1);const read=await handle.read(buffer,0,buffer.length,0);
      if(read.bytesRead>LIMIT.fileBytes){truncated=true;continue;}
      bytes+=read.bytesRead;scanned++;const data=buffer.subarray(0,read.bytesRead);if(data.includes(0))continue;
      const lines=data.toString('utf8').split(/\r?\n/);let best=-1,index=0;
      if(item.ref){best=100;index=Math.min(item.ref.line-1,lines.length-1);}
      else for(let i=0;i<lines.length;i++){
        const score=tokens.reduce((n,token)=>n+(lines[i].includes(token)?1:0),0);
        if(score>best && score>0){best=score;index=i;}
      }
      if(best<1)continue;
      const start=Math.max(0,index-15),end=Math.min(lines.length,index+26);
      const text=lines.slice(start,end).map((line,n)=>`${start+n+1}: ${redact(line).slice(0,500)}`).join('\n');
      if(lines.slice(start,end).some(line=>line.length>500))truncated=true;
      matches.push({score:best,path:item.rel,startLine:start+1,endLine:end,sha256:createHash('sha256').update(data).digest('hex'),text});
    }catch{unreadable++;}finally{await handle?.close();}
  }
  check();matches.sort((a,b)=>b.score-a.score||a.path.localeCompare(b.path));let used=0;const files=[];
  for(const {score,...file} of matches){if(files.length>=LIMIT.snippets||used+file.text.length>LIMIT.characters){truncated=true;continue;}files.push(file);used+=file.text.length;}
  return {version:1,files,scannedFiles:scanned,truncated,unreadable,note:'本机当前代码的局部检索，可能与部署版本不同；不是完整调用链。未命中不代表不存在相关实现。疑似凭据行已遮蔽，仍需留意源码中的敏感内容。'};
}
module.exports={retrieve};

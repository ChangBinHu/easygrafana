'use strict';
const fs=require('node:fs');const path=require('node:path');const crypto=require('node:crypto');const {spawnSync}=require('node:child_process');
const FILES=['codex-host.cjs','code-context.cjs','directory-picker.cjs'];
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
function regular(file,max){const st=fs.lstatSync(file);if(!st.isFile()||st.size>max)throw Error('invalid file');return fs.readFileSync(file);}
function bundle(source){
  if(fs.realpathSync(source)!==source)throw Error('extension moved');
  const native=path.join(source,'native');if(fs.realpathSync(native)!==native)throw Error('invalid source');
  const manifest=JSON.parse(regular(path.join(native,'bridge-bundle.json'),16384));
  if(manifest.protocol!==1||!/^\d+\.\d+\.\d+$/.test(manifest.version)||Object.keys(manifest.files||{}).sort().join()!==[...FILES].sort().join())throw Error('invalid manifest');
  const files={};
  for(const name of FILES){const content=regular(path.join(native,name),1024*1024);if(hash(content)!==manifest.files[name])throw Error('hash mismatch');files[name]=content;}
  return {manifest,files,digest:hash(JSON.stringify(manifest))};
}
function health(dir){
  const result=spawnSync(process.execPath,['-e',"const h=require(process.argv[1]); if(typeof h.main!=='function'||typeof h.createSession!=='function')process.exit(1); process.stdout.write('ok');",path.join(dir,'codex-host.cjs')],{encoding:'utf8',timeout:5000,maxBuffer:32768,shell:false,env:{PATH:process.env.PATH}});
  if(result.status!==0||result.stdout!=='ok')throw Error('health check failed');
}
function readCurrent(root,id){
  try{const value=JSON.parse(regular(path.join(root,'current-'+id+'.json'),16384));
    if(!/^[a-f0-9]{64}$/.test(value.digest)||!/^\d+\.\d+\.\d+$/.test(value.version))return null;
    const dir=path.join(root,'releases',value.digest);if(fs.realpathSync(dir)!==dir)return null;
    for(const name of FILES)if(hash(regular(path.join(dir,name),1024*1024))!==value.files[name])return null;
    return {...value,dir};
  }catch{return null;}
}
function writePointer(root,id,value){const file=path.join(root,'current-'+id+'.json'),temp=file+'.'+crypto.randomUUID();try{fs.writeFileSync(temp,JSON.stringify(value),{mode:0o600,flag:'wx'});fs.renameSync(temp,file);}finally{fs.rmSync(temp,{force:true});}}
function newer(a,b){const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i];return false;}
function ensure({root,source,origin}){
  const match=/^chrome-extension:\/\/([a-p]{32})\/$/.exec(origin);if(!match||!path.isAbsolute(source))throw Error('unauthorized source');
  const id=match[1];let current=readCurrent(root,id),locked=false,stage='';const lock=path.join(root,'update-'+id+'.lock');
  try{
    const next=bundle(source);
    if(current?.digest===next.digest)return {...current,state:'current'};
    if(current&&!newer(next.manifest.version,current.version))throw Error('version must increase');
    fs.mkdirSync(root,{recursive:true,mode:0o700});
    try{fs.mkdirSync(lock,{mode:0o700});locked=true;}catch{
      if(Date.now()-fs.statSync(lock).mtimeMs>60000){fs.rmdirSync(lock);fs.mkdirSync(lock,{mode:0o700});locked=true;}else throw Error('update busy');
    }
    // Another process may have completed an update before we acquired the lock.
    current=readCurrent(root,id);
    if(current?.digest===next.digest)return {...current,state:'current'};
    if(current&&!newer(next.manifest.version,current.version))throw Error('version must increase');
    const releases=path.join(root,'releases');fs.mkdirSync(releases,{recursive:true,mode:0o700});
    stage=fs.mkdtempSync(path.join(releases,'.stage-'));
    for(const name of FILES)fs.writeFileSync(path.join(stage,name),next.files[name],{mode:0o600,flag:'wx'});
    health(stage);
    const dir=path.join(releases,next.digest);
    if(!fs.existsSync(dir)){fs.renameSync(stage,dir);stage='';}
    else{for(const name of FILES)if(hash(regular(path.join(dir,name),1024*1024))!==next.manifest.files[name])throw Error('invalid release');health(dir);}
    writePointer(root,id,{version:next.manifest.version,digest:next.digest,files:next.manifest.files});
    return {dir,version:next.manifest.version,digest:next.digest,state:current?'updated':'installed'};
  }catch(error){if(current)return {...current,state:'retained'};throw Error('无法安装桥接版本，请重新运行本机桥接安装器。');}
  finally{if(stage)fs.rmSync(stage,{recursive:true,force:true});if(locked)fs.rmdirSync(lock);}
}
module.exports={FILES,hash,bundle,ensure,readCurrent};

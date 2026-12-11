'use strict';
const fs=require('node:fs');const path=require('node:path');
const {ensure}=require('./bridge-update.cjs');
function emit(message){const data=Buffer.from(JSON.stringify(message)),header=Buffer.alloc(4);header.writeUInt32LE(data.length);process.stdout.write(Buffer.concat([header,data]));}
try{
  const configFile=process.argv[2],origin=process.argv[3];
  const config=JSON.parse(fs.readFileSync(configFile,'utf8'));
  if(!config.origins?.includes(origin)||!config.extensionDirs?.[origin])process.exit(1);
  const installed=ensure({root:__dirname,source:config.extensionDirs[origin],origin});
  emit({type:'bridge-status',state:installed.state,version:installed.version});
  require(path.join(installed.dir,'codex-host.cjs')).main();
}catch{emit({type:'error',message:'本机桥接启动失败，请重新运行安装器。'});process.exitCode=1;}

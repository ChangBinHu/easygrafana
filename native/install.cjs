#!/usr/bin/env node
'use strict';
const fs=require('node:fs');const path=require('node:path');const os=require('node:os');
const {createHash}=require('node:crypto');const {spawnSync}=require('node:child_process');
const {ensure}=require('./bridge-update.cjs');
const NAME='com.easygrafana.codex';
function extensionId(directory,manifest={}) {
  let input=path.resolve(directory);
  if(manifest.key!==undefined) {
    if(typeof manifest.key!=='string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(manifest.key.replace(/\s/g,''))) throw Error('扩展 manifest.key 格式无效。');
    input=Buffer.from(manifest.key.replace(/\s/g,''),'base64');
  }
  return createHash('sha256').update(input).digest('hex').slice(0,32).replace(/[0-9a-f]/g,x=>String.fromCharCode(97+parseInt(x,16)));
}
function executable(value,home=os.homedir()) {
  const candidates=value
    ? path.isAbsolute(value)?[value]:(process.env.PATH || '').split(path.delimiter).filter(Boolean).map(dir=>path.join(dir,value))
    : [...(process.env.PATH || '').split(path.delimiter).filter(Boolean).map(dir=>path.join(dir,'codex')),
      path.join(path.dirname(process.execPath),'codex'),path.join(home,'.local','bin','codex'),
      path.join(home,'.npm-global','bin','codex'),path.join(home,'.volta','bin','codex'),
      '/opt/homebrew/bin/codex','/usr/local/bin/codex'];
  for(const candidate of candidates) {
    try {fs.accessSync(candidate,fs.constants.X_OK);if(fs.statSync(candidate).isFile())return path.resolve(candidate);}catch{}
  }
  throw Error('未找到 Codex CLI。请先在终端运行 npm install -g @openai/codex，再运行 codex login；完成后重新打开本安装文件。已安装在其他位置时可使用 --codex 指定绝对路径。');
}
function checkCodex(codex,run=spawnSync) {
  const options={encoding:'utf8',timeout:10000,maxBuffer:1024*1024,shell:false};
  const help=run(codex,['exec','--help'],options);
  if(help.error || help.status!==0) throw Error('无法检查 Codex CLI，请确认它可以运行后重新安装桥接。');
  const text=(help.stdout || '')+(help.stderr || '');
  if(!['--json','--ephemeral','--ignore-user-config','--ignore-rules','--strict-config'].every(flag=>text.includes(flag)))
    throw Error('Codex CLI 版本过旧，缺少必要的安全选项。请运行 npm install -g @openai/codex 更新后重试。');
  const login=run(codex,['login','status'],options);
  const status=(login.stdout || '')+(login.stderr || '');
  return {loggedIn:!login.error && login.status===0 && /logged in/i.test(status) && !/not logged in/i.test(status)};
}
function plan(argv) {
  const options={};
  for(let i=0;i<argv.length;i++) {
    const key=argv[i];
    if(key==='--dry-run'){options.dryRun=true;continue;}
    if(!['--extension-id','--browser','--codex','--home'].includes(key) || !argv[i+1]) throw Error('参数无效。用法：node native/install.cjs [--extension-id <扩展 ID>] [--browser chrome|edge|all] [--dry-run]');
    options[key.slice(2)]=argv[++i];
  }
  const extensionDir=fs.realpathSync(path.join(__dirname,'..'));
  const id=options['extension-id'] ?? extensionId(extensionDir,JSON.parse(fs.readFileSync(path.join(extensionDir,'manifest.json'),'utf8')));
  if(!/^[a-p]{32}$/.test(id)) throw Error('--extension-id 必须是扩展管理页显示的 32 位扩展 ID。');
  if(!['darwin','linux'].includes(process.platform)) throw Error('目前安装器仅支持 macOS 和 Linux。');
  const browser=options.browser || 'all';
  if(!['chrome','edge','all'].includes(browser)) throw Error('--browser 只能为 chrome、edge 或 all。');
  const home=path.resolve(options.home || os.homedir());
  const installDir=process.platform==='darwin'?path.join(home,'Library','Application Support','EasyGrafana','native'):path.join(home,'.local','share','easygrafana','native');
  const dirs=process.platform==='darwin'
    ? {chrome:path.join(home,'Library','Application Support','Google','Chrome','NativeMessagingHosts'),edge:path.join(home,'Library','Application Support','Microsoft Edge','NativeMessagingHosts')}
    : {chrome:path.join(home,'.config','google-chrome','NativeMessagingHosts'),edge:path.join(home,'.config','microsoft-edge','NativeMessagingHosts')};
  const origin=`chrome-extension://${id}/`;
  let origins=[origin],extensionDirs={};
  try {
    const previous=JSON.parse(fs.readFileSync(path.join(installDir,'config.json'),'utf8'));
    extensionDirs=previous.extensionDirs||{};
    origins=[...new Set([...(previous.origins || []).filter(x=>/^chrome-extension:\/\/[a-p]{32}\/$/.test(x)),origin])];
  }catch{}
  const codex=executable(options.codex,home);
  return {dryRun:!!options.dryRun,installDir,extensionDir,extensionId:id,
    config:{extensionDirs:{...extensionDirs,[origin]:extensionDir},codex,codexHome:path.resolve(process.env.CODEX_HOME || path.join(home,'.codex')),
      runtimePath:[path.dirname(process.execPath),path.dirname(codex),process.env.PATH || ''].join(path.delimiter),origins},
    manifest:{name:NAME,description:'EasyGrafana local Codex log analysis',path:path.join(installDir,'launch.sh'),type:'stdio',allowed_origins:origins},
    manifests:(browser==='all'?Object.values(dirs):[dirs[browser]]).map(dir=>path.join(dir,NAME+'.json'))};
}
const quote=value=>"'"+value.replace(/'/g,"'\\''")+"'";
function install(p) {
  fs.mkdirSync(p.installDir,{recursive:true,mode:0o700});
  const origin=`chrome-extension://${p.extensionId}/`;
  const installed=ensure({root:p.installDir,source:p.extensionDir,origin});
  if(installed.state==='retained')throw Error('新版桥接校验失败，已保留旧版。');
  for(const name of ['bridge-launcher.cjs','bridge-update.cjs']){
    const dest=path.join(p.installDir,name),temp=dest+'.new';fs.copyFileSync(path.join(__dirname,name),temp);fs.renameSync(temp,dest);
  }
  fs.writeFileSync(path.join(p.installDir,'config.json'),JSON.stringify(p.config,null,2)+'\n',{mode:0o600});
  fs.writeFileSync(p.manifest.path,`#!/bin/sh\nexec ${quote(process.execPath)} ${quote(path.join(p.installDir,'bridge-launcher.cjs'))} ${quote(path.join(p.installDir,'config.json'))} "$@"\n`,{mode:0o700});
  fs.chmodSync(p.manifest.path,0o700);
  for(const file of p.manifests){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(p.manifest,null,2)+'\n',{mode:0o600});}
}
if(require.main===module) {
  try {
    const p=plan(process.argv.slice(2));
    if(p.dryRun) console.log(JSON.stringify(p,null,2));
    else {
      const checked=checkCodex(p.config.codex);
      install(p);
      console.log('✓ 本机 Codex 桥接程序已安装，已自动注册浏览器。');
      console.log('扩展目录：'+p.extensionDir+'\n扩展 ID：'+p.extensionId);
      console.log(checked.loggedIn?'✓ 已检测到 Codex 登录，将复用你自己的账号。':'提示：尚未确认 Codex 登录。请在终端运行 codex login，由本人完成登录后即可使用。');
      console.log('请在浏览器加载上述扩展目录（已加载则无需重复），刷新 Grafana 页面后点击“直接分析”。');
      console.log('以后覆盖更新同一扩展目录，本机功能下次连接时会自动更新桥接；失败保留旧版并重试。');
      console.log('以后移动扩展目录或更换 Node/Codex 安装位置时，重新打开本安装文件即可。');
    }
  } catch(error){console.error(error.message);process.exitCode=1;}
}
module.exports={plan,install,extensionId,checkCodex};

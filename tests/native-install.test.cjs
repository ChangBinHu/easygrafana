const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const os=require('node:os');const {spawnSync}=require('node:child_process');
const installer=path.join(__dirname,'../native/install.cjs');
const I=require(installer);
test('extension ID is derived from the loaded directory without manual copying',()=>{
  assert.equal(typeof I.extensionId,'function');
  const dir=path.resolve('/example/extensions/EasyGrafana');
  const expected=require('node:crypto').createHash('sha256').update(dir).digest('hex').slice(0,32).replace(/[0-9a-f]/g,x=>String.fromCharCode(97+parseInt(x,16)));
  assert.equal(I.extensionId(dir,{}),expected);
  assert.notEqual(I.extensionId(dir,{}),I.extensionId(dir+'-copy',{}));
});
test('manifest public key determines ID independent of installation directory',()=>{
  assert.equal(typeof I.extensionId,'function');
  const key=Buffer.from('fictional-public-key').toString('base64');
  assert.equal(I.extensionId('/example/one',{key}),I.extensionId('/example/two',{key}));
});
test('no-argument ID mode creates a complete dry-run plan without writes',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'easygrafana-auto-test-'));
  try {
    const p=I.plan(['--home',dir,'--codex',process.execPath,'--dry-run']);
    assert.equal(p.manifest.allowed_origins[0],`chrome-extension://${I.extensionId(path.resolve(__dirname,'..'),require('../manifest.json'))}/`);
    assert.equal(p.manifests.length,2);assert.deepEqual(fs.readdirSync(dir),[]);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('Codex diagnostics distinguish compatible login, expired login and old CLI',()=>{
  assert.equal(typeof I.checkCodex,'function');
  const help='--json --ephemeral --ignore-user-config --ignore-rules --strict-config';
  const runner=(exe,args)=>args[0]==='exec'?{status:0,stdout:help,stderr:''}:{status:0,stdout:'Logged in using ChatGPT',stderr:''};
  assert.equal(I.checkCodex('/example/codex',runner).loggedIn,true);
  const loggedOut=(exe,args)=>args[0]==='exec'?runner(exe,args):{status:1,stdout:'',stderr:'Not logged in'};
  assert.equal(I.checkCodex('/example/codex',loggedOut).loggedIn,false);
  assert.throws(()=>I.checkCodex('/example/codex',()=>({status:0,stdout:'old help',stderr:''})),/升级|更新/);
});
test('double-click launcher supports dry-run with paths containing spaces',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'easygrafana launch test '));
  try {
    const r=spawnSync('/bin/bash',[path.join(__dirname,'../Install-Codex-Bridge.command'),'--home',dir,'--codex',process.execPath,'--dry-run'],{encoding:'utf8',env:{...process.env,EASYGRAFANA_NODE:process.execPath}});
    assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).manifest.name,'com.easygrafana.codex');assert.deepEqual(fs.readdirSync(dir),[]);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('one-click install works from an extracted directory and reports missing login honestly',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"easygrafana extracted ' "));
  try {
    fs.mkdirSync(path.join(dir,'native'));
    for(const file of ['Install-Codex-Bridge.command','manifest.json','native/install.cjs','native/codex-host.cjs','native/code-context.cjs','native/directory-picker.cjs','native/bridge-bundle.json','native/bridge-update.cjs','native/bridge-launcher.cjs'])
      fs.copyFileSync(path.join(__dirname,'..',file),path.join(dir,file));
    const fake=path.join(dir,'fake codex');
    fs.writeFileSync(fake,`#!${process.execPath}\nif(process.argv[2]==='exec')console.log('--json --ephemeral --ignore-user-config --ignore-rules --strict-config');else {console.error('Not logged in');process.exitCode=1;}`,{mode:0o700});
    const home=path.join(dir,'user home');
    const r=spawnSync('/bin/bash',[path.join(dir,'Install-Codex-Bridge.command'),'--home',home,'--codex',fake],{cwd:'/',encoding:'utf8',env:{...process.env,EASYGRAFANA_NODE:process.execPath}});
    assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/尚未确认.*登录/);assert.doesNotMatch(r.stdout,/已检测到 Codex 登录/);
    const plan=I.plan(['--home',home,'--codex',fake]);
    const config=JSON.parse(fs.readFileSync(path.join(plan.installDir,'config.json'),'utf8'));
    assert.deepEqual(config.origins,[`chrome-extension://${I.extensionId(fs.realpathSync(dir),{})}/`]);
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
test('missing runtime or incompatible CLI does not create a partial installation',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'easygrafana-missing-deps-'));
  try {
    const runtime=spawnSync('/bin/bash',[path.join(__dirname,'../Install-Codex-Bridge.command'),'--home',dir],{encoding:'utf8',env:{...process.env,EASYGRAFANA_NODE:path.join(dir,'missing-node')}});
    assert.notEqual(runtime.status,0);assert.match(runtime.stderr,/Node.js/);assert.deepEqual(fs.readdirSync(dir),[]);
    const fake=path.join(dir,'old-codex');fs.writeFileSync(fake,`#!${process.execPath}\nconsole.log('old CLI');`,{mode:0o700});
    const cli=spawnSync(process.execPath,[installer,'--home',dir,'--codex',fake],{encoding:'utf8'});
    assert.notEqual(cli.status,0);assert.match(cli.stderr,/过旧/);assert.deepEqual(fs.readdirSync(dir),['old-codex']);
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
test('installer rejects invalid origins without making files',()=>{
  const r=spawnSync(process.execPath,[installer,'--extension-id','bad;command','--dry-run'],{encoding:'utf8'});
  assert.notEqual(r.status,0);assert.match(r.stderr,/extension-id/);
});
test('installed launcher exchanges framed messages and rejects unlisted extension origins',async t=>{
  const {spawn}=require('node:child_process');const H=require('../native/codex-host.cjs');const I=require('../native/install.cjs');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'easygrafana-launcher-test-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const fake=path.join(dir,"fake codex's executable");
  fs.writeFileSync(fake,`#!${process.execPath}\nprocess.stdin.resume();process.stdin.on('end',()=>console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'native answer'}})));`,{mode:0o700});
  const p=I.plan(['--extension-id','a'.repeat(32),'--home',dir,'--codex',fake]);I.install(p);
  const result=await new Promise((resolve,reject)=>{
    const child=spawn(p.manifest.path,[p.config.origins[0]]);let messages=[];
    child.on('error',reject);child.stderr.resume();
    child.stdout.on('data',H.decoder(m=>{messages.push(m);if(m.type==='result'||m.type==='error')child.stdin.end();},reject));
    child.on('close',()=>resolve(messages));child.stdin.write(H.frame({type:'analyze',prompt:'fictional log'}));
  });
  assert.deepEqual(result.at(-1),{type:'result',text:'native answer'});
  const rejected=spawnSync(p.manifest.path,[`chrome-extension://${'b'.repeat(32)}/`],{input:H.frame({type:'analyze',prompt:'logs'})});
  assert.equal(rejected.stdout.length,0);
});
test('installer dry run resolves fixed executable paths and manifests without writes',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'easygrafana-install-test-'));
  try {
    const r=spawnSync(process.execPath,[installer,'--extension-id','a'.repeat(32),'--browser','all','--codex',process.execPath,'--home',dir,'--dry-run'],{encoding:'utf8'});
    assert.equal(r.status,0,r.stderr);const plan=JSON.parse(r.stdout);
    assert.equal(plan.manifests.length,2);assert.equal(plan.manifest.name,'com.easygrafana.codex');
    assert.deepEqual(plan.manifest.allowed_origins,[`chrome-extension://${'a'.repeat(32)}/`]);
    assert.equal(path.isAbsolute(plan.manifest.path),true);assert.deepEqual(fs.readdirSync(dir),[]);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

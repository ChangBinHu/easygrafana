const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const file=path.join(__dirname,'../native/codex-host.cjs');
const H=fs.existsSync(file)?require(file):{};
const os=require('node:os');
function runFake(t,body,{timeout=2000,cancel=false}={}) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'easygrafana-host-test-'));
  const executable=path.join(dir,'fake-codex');
  fs.writeFileSync(executable,`#!${process.execPath}\n${body}`,{mode:0o700});
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return new Promise(resolve=>{
    const messages=[];
    const session=H.createSession({config:{codex:executable,codexHome:dir},timeout,send:m=>{
      messages.push(m);if(['result','error','cancelled'].includes(m.type))resolve(messages);
    }});
    session.receive({type:'analyze',prompt:'redacted example'});
    if(cancel)setTimeout(()=>session.receive({type:'cancel'}),30);
  });
}

test('native frames handle fragmented Unicode and multiple frames',()=>{
  assert.equal(typeof H.decoder,'function');
  const messages=[], errors=[];
  const read=H.decoder(m=>messages.push(m),e=>errors.push(e));
  const data=Buffer.concat([H.frame({text:'中文日志'}),H.frame({type:'cancel'})]);
  for(const byte of data) read(Buffer.from([byte]));
  assert.deepEqual(messages,[{text:'中文日志'},{type:'cancel'}]);assert.equal(errors.length,0);
});
test('native decoder rejects oversized and malformed frames',()=>{
  assert.equal(typeof H.decoder,'function');
  for(const data of [Buffer.from([255,255,255,127]),Buffer.from([1,0,0,0,123])]) {
    let failed=0;H.decoder(()=>assert.fail(),()=>failed++)(data);assert.equal(failed,1);
  }
});
test('JSON escaping overhead does not reject input within the UTF-8 prompt limit',()=>{
  const message={type:'analyze',prompt:'"'.repeat(500000)};let received;
  H.decoder(m=>received=m,()=>assert.fail('valid escaped frame rejected'))(H.frame(message));
  assert.equal(received.prompt,message.prompt);
});
test('Codex invocation isolates work and disables execution capabilities without embedding logs',()=>{
  assert.equal(typeof H.codexArgs,'function');
  const args=H.codexArgs('/example/temporary');
  for(const flag of ['--json','--ephemeral','--ignore-user-config','--ignore-rules','--strict-config']) assert.ok(args.includes(flag));
  for(const setting of ['approval_policy="never"','features.shell_tool=false','features.unified_exec=false','features.apps=false','features.plugins=false','features.hooks=false','web_search="disabled"']) assert.ok(args.includes(setting),setting);
  assert.equal(args.at(-1),'-');assert.ok(args.includes('read-only'));
});
test('only final assistant text is accepted, never reasoning or commentary',()=>{
  assert.equal(typeof H.finalText,'function');
  assert.equal(H.finalText({type:'item.completed',item:{type:'reasoning',text:'private'}}),null);
  assert.equal(H.finalText({type:'item.completed',item:{type:'agent_message',phase:'commentary',text:'progress'}}),null);
  assert.equal(H.finalText({type:'item.completed',item:{type:'agent_message',phase:'final_answer',text:'结论'}}),'结论');
  assert.equal(H.finalText({type:'item.completed',item:{type:'agent_message',text:'legacy final'}}),'legacy final');
});
test('native process passes stdin and returns only final text',async t=>{
  const messages=await runFake(t,`let text='';process.stdin.on('data',b=>text+=b);process.stdin.on('end',()=>{
    console.log(JSON.stringify({type:'item.completed',item:{type:'reasoning',text:'private'}}));
    console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:text==='redacted example'?'中文结论':'bad input'}}));
    console.log(JSON.stringify({type:'turn.completed'}));});`);
  assert.deepEqual(messages.at(-1),{type:'result',text:'中文结论'});assert.doesNotMatch(JSON.stringify(messages),/private/);
});
test('nonzero exit cannot turn a partial answer into success',async t=>{
  const messages=await runFake(t,`console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'partial'}}));process.exitCode=1;`);
  assert.equal(messages.at(-1).type,'error');assert.doesNotMatch(JSON.stringify(messages),/partial/);
});
test('native process timeout terminates the job',async t=>{
  const messages=await runFake(t,'setInterval(()=>{},100);',{timeout:40});assert.match(messages.at(-1).message,/停止/);
});
test('native process cancellation returns a single terminal event',async t=>{
  const messages=await runFake(t,'setInterval(()=>{},100);',{cancel:true});assert.equal(messages.at(-1).type,'cancelled');
});
test('unexpected tool events fail closed',async t=>{
  const messages=await runFake(t,`console.log(JSON.stringify({type:'item.started',item:{type:'command_execution',command:'untrusted'}}));setInterval(()=>{},100);`);
  assert.equal(messages.at(-1).type,'error');assert.match(messages.at(-1).message,/工具/);
});
test('empty successful exit is not reported as analysis success',async t=>{
  const messages=await runFake(t,'');assert.match(messages.at(-1).message,/未返回/);
});
test('nonfatal startup diagnostic items do not hide a completed final answer',async t=>{
  const messages=await runFake(t,`console.log(JSON.stringify({type:'item.completed',item:{type:'error',message:'internal diagnostic'}}));console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'answer'}}));`);
  assert.deepEqual(messages.at(-1),{type:'result',text:'answer'});assert.doesNotMatch(JSON.stringify(messages),/internal/);
});
test('native code-context protocol retrieves sources without invoking Codex',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'eg-context-host-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));fs.writeFileSync(path.join(dir,'handler.go'),'func CheckPermission() {}');
 const reply=await new Promise(resolve=>{const session=H.createSession({config:{codex:'/nonexistent'},send:resolve});session.receive({type:'code-context',projectPath:dir,prompt:'handler.go:1 CheckPermission'});});
 assert.equal(reply.type,'code-context');assert.equal(reply.evidence.files[0].path,'handler.go');
});

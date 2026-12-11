const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
function event(){const listeners=[];return {addListener:f=>listeners.push(f),fire:(...a)=>listeners.forEach(f=>f(...a))};}
function port(sender){return {name:'easygrafana-analysis',sender,onMessage:event(),onDisconnect:event(),sent:[],postMessage(m){this.sent.push(m);},disconnect(){this.disconnected=true;this.onDisconnect.fire();}};}
function setup(extra={}){
  const runtime={id:'test-extension',onConnect:event(),lastError:null};const natives=[];
  runtime.connectNative=()=>{const p=port();natives.push(p);return p;};
  const file=path.join(__dirname,'../native-relay.js');
  if(fs.existsSync(file)) vm.runInNewContext(fs.readFileSync(file,'utf8'),{chrome:{runtime,...extra.chrome},URL,TextEncoder,setTimeout,clearTimeout,setInterval,clearInterval,AbortController,EasyGrafanaModelApi:extra.api});
  return {runtime,natives,connect(sender={id:'test-extension',url:'https://logs.example.com/explore',frameId:0,tab:{id:1}}){const p=port(sender);runtime.onConnect.fire(p);return p;}};
}
test('native relay starts only on explicit valid request and forwards final results',()=>{
  const h=setup(),p=h.connect();assert.equal(h.natives.length,0);
  p.onMessage.fire({type:'analyze',prompt:'edited logs'});assert.equal(h.natives.length,1);
  assert.equal(h.natives[0].sent[0].prompt,'edited logs');
  h.natives[0].onMessage.fire({type:'result',text:'<script>untrusted</script>'});
  assert.equal(p.sent.at(-1).text,'<script>untrusted</script>');assert.equal(h.natives[0].disconnected,true);
});
test('API relay reads key in worker, rejects stale revision and aborts on disconnect',async()=>{
  const config={baseUrl:'https://api.example.com/v1',model:'sample-model',apiKey:'fictional-key',revision:'current'};
  let calls=0,signal;
  const api={CONFIG_KEY:'config',normalize:()=>({origin:'https://api.example.com'}),analyze:async(c,p,o)=>{calls++;assert.equal(c.apiKey,'fictional-key');signal=o.signal;return 'answer';}};
  const h=setup({api,chrome:{storage:{local:{get:async()=>({config})}},permissions:{contains:async()=>true}}});
  const stale=h.connect();stale.onMessage.fire({type:'analyze',provider:'api',prompt:'logs',configRevision:'old'});
  await new Promise(setImmediate);assert.equal(calls,0);assert.match(stale.sent.at(-1).message,/配置/);
  const p=h.connect();p.onMessage.fire({type:'analyze',provider:'api',prompt:'logs',configRevision:'current'});
  await new Promise(setImmediate);assert.equal(h.natives.length,0);assert.equal(p.sent.at(-1).text,'answer');assert.equal(signal.aborted,true);
  assert.ok(!JSON.stringify(p.sent).includes('fictional-key'));
  api.analyze=async(c,p,o)=>{signal=o.signal;return new Promise(resolve=>o.signal.addEventListener('abort',()=>resolve('late')));};
  const cancelled=h.connect();cancelled.onMessage.fire({type:'analyze',provider:'api',prompt:'logs',configRevision:'current'});
  await new Promise(setImmediate);cancelled.disconnect();await new Promise(setImmediate);
  assert.equal(signal.aborted,true);assert.ok(!cancelled.sent.some(m=>m.type==='result'));
});
test('native relay rejects foreign senders and oversized input',()=>{
  const h=setup();for(const sender of [{id:'other',url:'https://logs.example.com/explore',tab:{id:1},frameId:0},{id:'test-extension',url:'https://logs.example.com/other',tab:{id:1},frameId:0}]) {
    const p=h.connect(sender);assert.equal(p.disconnected,true);
  }
  const p=h.connect();p.onMessage.fire({type:'analyze',prompt:'a'.repeat(600001)});
  assert.equal(h.natives.length,0);assert.equal(p.sent.at(-1).type,'error');
});
test('cancel and content disconnect release native process, duplicate clicks do not start more jobs',()=>{
  const h=setup(),p=h.connect();p.onMessage.fire({type:'analyze',prompt:'logs'});p.onMessage.fire({type:'analyze',prompt:'again'});
  assert.equal(h.natives.length,1);p.onMessage.fire({type:'cancel'});
  assert.equal(h.natives[0].disconnected,true);assert.equal(p.sent.at(-1).type,'cancelled');
  const second=h.connect();second.onMessage.fire({type:'analyze',prompt:'logs'});second.disconnect();assert.equal(h.natives[1].disconnected,true);
});
test('native disconnect reports setup guidance without leaking native error text',()=>{
  const h=setup(),p=h.connect();p.onMessage.fire({type:'analyze',prompt:'logs'});
  h.runtime.lastError={message:'private local path'};h.natives[0].onDisconnect.fire();
  assert.equal(p.sent.at(-1).type,'error');assert.match(p.sent.at(-1).message,/桥接/);assert.doesNotMatch(p.sent.at(-1).message,/private/);
});
test('API code mode retrieves via bridge before API and never sends key to native host',async()=>{
 let received;const config={revision:'r',apiKey:'fictional-secret'};
 const api={CONFIG_KEY:'config',normalize:()=>({origin:'https://api.example.com'}),analyze:async(c,p)=>{received=p;return 'cited answer';}};
 const h=setup({api,chrome:{storage:{local:{get:async()=>({config})}},permissions:{contains:async()=>true}}});
 const p=h.connect();p.onMessage.fire({type:'analyze',provider:'api',prompt:'logs Handler',configRevision:'r',projectPath:'/example/project'});
 await new Promise(setImmediate);assert.equal(h.natives.length,1);assert.equal(received,undefined);
 assert.equal(h.natives[0].sent[0].type,'code-context');assert.ok(!JSON.stringify(h.natives[0].sent).includes('fictional-secret'));
 h.natives[0].onMessage.fire({type:'code-context',evidence:{version:1,files:[{path:'handler.go',startLine:1,endLine:1,sha256:'a'.repeat(64),text:'1: func Handler() {}'}],truncated:false}});
 await new Promise(setImmediate);assert.match(received,/handler.go/);assert.match(received,/Handler/);assert.equal(p.sent.at(-1).type,'result');assert.equal(p.sent.at(-1).evidence.files[0].path,'handler.go');
});
test('code retrieval failure or cancellation never falls back to log-only API',async()=>{
 let calls=0;const config={revision:'r'};const api={CONFIG_KEY:'config',normalize:()=>({origin:'https://api.example.com'}),analyze:async()=>{calls++;return 'answer';}};
 const h=setup({api,chrome:{storage:{local:{get:async()=>({config})}},permissions:{contains:async()=>true}}});
 for(const action of ['error','cancel']){
  const p=h.connect();p.onMessage.fire({type:'analyze',provider:'api',prompt:'logs',configRevision:'r',projectPath:'/example/project'});await new Promise(setImmediate);
  if(action==='error')h.natives.at(-1).onMessage.fire({type:'error',message:'目录不存在'});else p.disconnect();
  await new Promise(setImmediate);assert.equal(calls,0);assert.equal(h.natives.at(-1).disconnected,true);
 }
});
test('directory selection forwards only fixed request and returns path or cancellation',()=>{
 const h=setup(),p=h.connect();p.onMessage.fire({type:'pick-directory',prompt:'ignored',command:'ignored'});
 assert.equal(JSON.stringify(h.natives[0].sent[0]),JSON.stringify({type:'pick-directory'}));
 h.natives[0].onMessage.fire({type:'directory',path:'/example/project'});assert.equal(p.sent.at(-1).path,'/example/project');assert.equal(h.natives[0].disconnected,true);
 const q=h.connect();q.onMessage.fire({type:'pick-directory'});q.disconnect();assert.equal(h.natives[1].disconnected,true);
});
test('update status is relayed without terminating directory selection',()=>{
 const h=setup(),p=h.connect();p.onMessage.fire({type:'pick-directory'});
 h.natives[0].onMessage.fire({type:'bridge-status',state:'retained',version:'1.0.0'});
 assert.deepEqual(JSON.parse(JSON.stringify(p.sent.at(-1))),{type:'bridge-status',state:'retained',version:'1.0.0'});assert.equal(h.natives[0].disconnected,undefined);
 h.natives[0].onMessage.fire({type:'directory',path:'/example/project'});assert.equal(p.sent.at(-1).path,'/example/project');
});

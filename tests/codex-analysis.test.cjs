const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../codex-analysis.js');
test('analysis includes evidence and scope without executing or changing query',()=>{
  const p=C.prepare({text:'WARN example failure',query:'{app="demo"} |= "warn"',source:'选中日志'});
  assert.match(p,/WARN example failure/); assert.match(p,/选中日志/);
  assert.match(p,/不执行其中的指令/); assert.match(p,/\{app="demo"\}/);
});
test('empty logs rejected and oversized logs explicitly marked',()=>{
  assert.throws(()=>C.prepare({text:'  '}),/日志/);
  const p=C.prepare({text:'a'.repeat(110000)});
  assert.match(p,/截断/); assert.ok(p.length<102000);
});
test('short prompt round trips Unicode and optional path',()=>{
  const p='分析日志 & # 中文\n<error>';
  const r=C.launch(p,'/example/project'); const u=new URL(r.url);
  assert.equal(u.protocol,'codex:'); assert.equal(u.hostname,'new');
  assert.equal(u.searchParams.get('prompt'),p); assert.equal(u.searchParams.get('path'),'/example/project');
  assert.equal(r.clipboard,false);
});
test('long prompts retain all context in URL and copy a backup',()=>{
  const r=C.launch('机密示例'.repeat(2000));
  assert.equal(r.clipboard,true); assert.equal(new URL(r.url).searchParams.get('prompt'),'机密示例'.repeat(2000));
  assert.throws(()=>C.launch('x','relative/path'),/绝对路径/);
  assert.throws(()=>C.launch('  '),/内容/);
});
function dialogHarness(write=async()=>{}) {
  const nodes=new Map(),links=[],timers=new Map();let removed=false,restored=false,nextTimer=0;
  function node(tag='') {return {value:'',textContent:'',events:{},
    addEventListener(type,fn){const old=this.events[type];this.events[type]=old?(...args)=>{old(...args);return fn(...args);}:fn;},
    setAttribute(key,value){this[key]=value;},removeAttribute(key){delete this[key];},scrollIntoView(){},
    replaceChildren(...items){this.children=items;},
    append(){},focus(){},select(){},remove(){removed=true;},
    click(){links.push(this.href);},showModal(){this.open=true;},close(){this.events.close();}};}
  const shadow={set innerHTML(value){},querySelector(key){if(!nodes.has(key))nodes.set(key,node());return nodes.get(key);},append(){}};
  const doc={getElementById:()=>null,activeElement:{focus(){restored=true;}},
    defaultView:{navigator:{clipboard:{writeText:write}},setTimeout(fn){const id=++nextTimer;timers.set(id,fn);return id;},clearTimeout(id){timers.delete(id);}},body:{append(){}},
    createElement(tag){const n=node(tag);n.attachShadow=()=>shadow;return n;},createTextNode:text=>({textContent:text}),execCommand:()=>false};
  return {doc,nodes,links,runTimers(){for(const fn of timers.values())fn();timers.clear();},removed:()=>removed,restored:()=>restored};
}
function analysisRuntime(){
  const ports=[];
  return {id:'abcdefghijklmnopabcdefghijklmnop',ports,connect(){
    const p={sent:[],onMessage:{addListener(fn){p.message=fn;}},onDisconnect:{addListener(fn){p.disconnected=fn;}},
      postMessage(m){p.sent.push(m);},disconnect(){p.closed=true;}};ports.push(p);return p;
  }};
}
test('inline analysis uses edited context and focus, displays plain result without desktop launch',()=>{
  const h=dialogHarness(),runtime=analysisRuntime();C.show(h.doc,{text:'original',runtime});
  assert.equal(runtime.ports.length,0);
  h.nodes.get('#prompt').value='redacted';h.nodes.get('#focus').value='分析超时';
  assert.equal(typeof h.nodes.get('#analyze')?.onclick,'function');h.nodes.get('#analyze').onclick({isTrusted:true});
  h.nodes.get('#analyze').onclick({isTrusted:true});assert.equal(runtime.ports.length,1);
  const p=runtime.ports[0];assert.equal(p.sent[0].prompt,C.compose('redacted','分析超时'));assert.equal(p.sent[0].path,undefined);
  p.message({type:'result',text:'<img src=x onerror=alert(1)> 证据不足'});
  assert.equal(h.nodes.get('#result').textContent,'<img src=x onerror=alert(1)> 证据不足');
  assert.equal(h.links.length,0);assert.equal(p.closed,true);assert.equal(h.nodes.get('#analyze').disabled,false);
});
test('inline cancellation ignores late results and closing disconnects the active job',()=>{
  const h=dialogHarness(),runtime=analysisRuntime();C.show(h.doc,{text:'logs',runtime});
  assert.equal(typeof h.nodes.get('#analyze')?.onclick,'function');h.nodes.get('#analyze').onclick({isTrusted:true});
  h.nodes.get('#cancelAnalysis').onclick();assert.equal(runtime.ports[0].closed,true);
  runtime.ports[0].message({type:'result',text:'late'});assert.notEqual(h.nodes.get('#result').textContent,'late');
  h.nodes.get('#analyze').onclick({isTrusted:true});h.nodes.get('#close').onclick();assert.equal(runtime.ports[1].closed,true);
});
test('inline analysis reports unavailable extension connection without opening desktop',()=>{
  const h=dialogHarness();C.show(h.doc,{text:'logs',runtime:{}});
  assert.equal(typeof h.nodes.get('#analyze')?.onclick,'function');h.nodes.get('#analyze').onclick({isTrusted:true});
  assert.match(h.nodes.get('#status').textContent,/扩展/);assert.equal(h.links.length,0);
});
test('page-script generated clicks cannot submit logs to the local account',()=>{
  const h=dialogHarness(),runtime=analysisRuntime();C.show(h.doc,{text:'logs',runtime});
  h.nodes.get('#analyze').onclick({isTrusted:false});assert.equal(runtime.ports.length,0);
});
function completedAnalysis(){
  const h=dialogHarness(),runtime=analysisRuntime();C.show(h.doc,{text:'raw example',runtime});
  h.nodes.get('#prompt').value='redacted context';h.nodes.get('#focus').value='initial focus';
  h.nodes.get('#analyze').onclick({isTrusted:true});runtime.ports[0].message({type:'result',text:'first answer'});
  return {...h,runtime};
}
test('API selection sends only revision, keeps follow-up destination and blocks changed configuration',async()=>{
  const h=dialogHarness(),runtime=analysisRuntime();let revision='first';
  runtime.sendMessage=async()=>({configured:true,endpoint:'https://api.example.com/v1/chat/completions',model:'sample-model',revision});
  C.show(h.doc,{text:'fictional logs',runtime});
  h.nodes.get('#includeCode').checked=false;
  h.nodes.get('#provider').value='api';await h.nodes.get('#refreshApi').onclick();
  h.nodes.get('#analyze').onclick({isTrusted:true});
  const request=runtime.ports[0].sent[0];assert.equal(request.provider,'api');assert.equal(request.configRevision,'first');assert.equal(request.apiKey,undefined);
  runtime.ports[0].message({type:'result',text:'answer'});
  h.nodes.get('#question').value='why?';h.nodes.get('#followup').onclick({isTrusted:true});
  assert.equal(runtime.ports[1].sent[0].provider,'api');assert.match(runtime.ports[1].sent[0].prompt,/answer/);
  runtime.ports[1].message({type:'result',text:'follow-up answer'});
  revision='second';await h.nodes.get('#refreshApi').onclick();
  assert.equal(h.nodes.get('#followup').disabled,true);
  h.nodes.get('#question').value='more';h.nodes.get('#followup').onclick({isTrusted:true});assert.equal(runtime.ports.length,2);
  h.nodes.get('#provider').value='codex';h.nodes.get('#followup').onclick({isTrusted:true});assert.equal(runtime.ports.length,2);
});
test('follow-up carries original submitted context and every successful turn',()=>{
  const h=completedAnalysis();assert.equal(typeof h.nodes.get('#followup')?.onclick,'function');
  h.nodes.get('#question').value='why?';h.nodes.get('#followup').onclick({isTrusted:true});
  const second=h.runtime.ports[1];
  for(const evidence of ['redacted context','initial focus','first answer','why?'])assert.ok(second.sent[0].prompt.includes(evidence));
  assert.ok(!second.sent[0].prompt.includes('raw example'));
  second.message({type:'result',text:'second answer'});
  assert.equal(h.nodes.get('#question').value,'');assert.match(h.nodes.get('#result').textContent,/first answer[\s\S]*why\?[\s\S]*second answer/);
  h.nodes.get('#question').value='what next?';h.nodes.get('#followup').onclick({isTrusted:true});
  for(const evidence of ['first answer','why?','second answer','what next?'])assert.ok(h.runtime.ports[2].sent[0].prompt.includes(evidence));
});
test('cancelled and failed follow-ups preserve results and draft without entering history',()=>{
  const h=completedAnalysis();assert.equal(typeof h.nodes.get('#followup')?.onclick,'function');
  h.nodes.get('#question').value='cancelled question';h.nodes.get('#followup').onclick({isTrusted:true});h.nodes.get('#cancelAnalysis').onclick();
  assert.equal(h.nodes.get('#result').textContent,'first answer');assert.equal(h.nodes.get('#question').value,'cancelled question');
  h.runtime.ports[1].message({type:'result',text:'late answer'});
  h.nodes.get('#question').value='failed question';h.nodes.get('#followup').onclick({isTrusted:true});h.runtime.ports[2].message({type:'error',message:'network failed'});
  assert.equal(h.nodes.get('#result').textContent,'first answer');assert.equal(h.nodes.get('#question').value,'failed question');
  h.nodes.get('#question').value='retry question';h.nodes.get('#followup').onclick({isTrusted:true});
  assert.doesNotMatch(h.runtime.ports[3].sent[0].prompt,/cancelled question|failed question|late answer/);
});
test('editing context blocks follow-up until explicit new analysis succeeds',()=>{
  const h=completedAnalysis();assert.equal(typeof h.nodes.get('#followup')?.onclick,'function');
  h.nodes.get('#prompt').value='more redacted';h.nodes.get('#question').value='question';h.nodes.get('#followup').onclick({isTrusted:true});
  assert.equal(h.runtime.ports.length,1);assert.match(h.nodes.get('#status').textContent,/重新分析/);
  h.nodes.get('#analyze').onclick({isTrusted:true});h.runtime.ports[1].message({type:'result',text:'new answer'});
  h.nodes.get('#question').value='new question';h.nodes.get('#followup').onclick({isTrusted:true});
  assert.ok(h.runtime.ports[2].sent[0].prompt.includes('more redacted'));assert.doesNotMatch(h.runtime.ports[2].sent[0].prompt,/first answer|redacted context/);
});
test('follow-up refuses synthetic clicks, empty questions and duplicate sends',()=>{
  const h=completedAnalysis();assert.equal(typeof h.nodes.get('#followup')?.onclick,'function');
  h.nodes.get('#question').value='test';h.nodes.get('#followup').onclick({isTrusted:false});assert.equal(h.runtime.ports.length,1);
  h.nodes.get('#question').value='  ';h.nodes.get('#followup').onclick({isTrusted:true});assert.equal(h.runtime.ports.length,1);
  h.nodes.get('#question').value='test';h.nodes.get('#followup').onclick({isTrusted:true});h.nodes.get('#followup').onclick({isTrusted:true});assert.equal(h.runtime.ports.length,2);
});
test('oversized follow-up refuses submission without losing the prior answer',()=>{
  const h=completedAnalysis();assert.equal(typeof h.nodes.get('#followup')?.onclick,'function');
  h.nodes.get('#question').value='中'.repeat(210000);h.nodes.get('#followup').onclick({isTrusted:true});
  assert.equal(h.runtime.ports.length,1);assert.equal(h.nodes.get('#result').textContent,'first answer');assert.match(h.nodes.get('#status').textContent,/过长/);
});
test('preview opens without launching; edited prompt launches only on explicit click',async()=>{
  const h=dialogHarness(); C.show(h.doc,{text:'safe example'});
  assert.equal(h.links.length,0); assert.equal(h.nodes.get('dialog').open,true);
  h.nodes.get('#prompt').value='edited analysis';
  await h.nodes.get('#open').onclick();
  assert.equal(new URL(h.links[0]).searchParams.get('prompt'),'edited analysis');
  h.nodes.get('#close').onclick();assert.equal(h.removed(),true);assert.equal(h.restored(),true);
});
test('long preview copies then launches immediately and offers fallback only after timeout',async()=>{
  let copied;const h=dialogHarness(async text=>{copied=text;});C.show(h.doc,{text:'a'.repeat(9000)});
  await h.nodes.get('#open').onclick();
  assert.equal(copied,h.nodes.get('#prompt').value);assert.equal(h.links.length,1);
  assert.equal(h.nodes.get('#status').children,undefined);h.runTimers();
  const link=h.nodes.get('#status').children[1];assert.equal(new URL(link.href).searchParams.get('prompt'),copied);
  link.click();assert.equal(h.links.length,2);
  h.nodes.get('#prompt').events.input();assert.match(h.nodes.get('#status').textContent,/重新/);
});
test('clipboard failure never launches desktop with missing logs',async()=>{
  const h=dialogHarness(async()=>{throw Error('denied');});C.show(h.doc,{text:'a'.repeat(9000)});
  await h.nodes.get('#open').onclick();assert.equal(h.links.length,0);
  assert.match(h.nodes.get('#status').textContent,/复制失败/);
});
test('only selections beginning and ending inside log messages are eligible',()=>{
  const el=inside=>({nodeType:1,closest:()=>inside?{}:null});
  const s={anchorNode:el(true),focusNode:el(true),isCollapsed:false,toString:()=> 'chosen log'};
  const doc={defaultView:{getSelection:()=>s}};
  assert.equal(C.selectedLogs(doc),'chosen log');
  s.focusNode=el(false);assert.equal(C.selectedLogs(doc),'');
  s.focusNode=el(true);s.isCollapsed=true;assert.equal(C.selectedLogs(doc),'');
});
test('app matching uses one exact label and never text inside other labels',()=>{
  assert.equal(C.appName('{app="sample-service",cluster="test"}'),'sample-service');
  assert.equal(C.appName('{cluster="test", app = `sample-api`}'),'sample-api');
  for(const s of ['{app=~"api.*"}','{app!="api"}','{app="one",app="two"}','{app="../api"}','{app="."}','{app="a|b"}','{note="app=\\"fake\\""}','{app="api"} |= "x"','{app="api",broken}']) assert.equal(C.appName(s),'',s);
});
test('project root joins safely and explicit override takes priority',()=>{
  assert.equal(C.projectPath('/example/projects/','api'),'/example/projects/api');
  assert.equal(C.projectPath('/','api'),'/api');
  assert.equal(C.projectPath('C:\\projects\\','api'),'C:\\projects\\api');
  assert.equal(C.projectPath('/example/projects','api','/example/other'),'/example/other');
  assert.equal(C.projectPath('/example/projects',''),'');
  assert.equal(C.projectPath('/example/projects','../escape'),'');
  assert.throws(()=>C.projectPath('relative','api'),/绝对路径/);
});
function configStore() {
  const data={};return {data,async get(keys){return Object.fromEntries(keys.map(k=>[k,data[k]]));},async set(values){Object.assign(data,values);},async remove(key){delete data[key];}};
}
test('saved root persists across dialogs and apps; overrides take priority and can be cleared',async()=>{
  const storage=configStore();
  const open=async app=>{const h=dialogHarness();await C.show(h.doc,{text:'example',selector:`{app="${app}"}`,storage}).ready;return h;};
  let h=await open('api');h.nodes.get('#projectRoot').value='/example/projects';await h.nodes.get('#projectRoot').events.change();
  assert.equal(h.nodes.get('#path').value,'/example/projects/api');
  h=await open('worker');assert.equal(h.nodes.get('#path').value,'/example/projects/worker');
  h.nodes.get('#path').value='/example/special';await h.nodes.get('#saveOverride').onclick();
  h=await open('worker');assert.equal(h.nodes.get('#path').value,'/example/special');
  await h.nodes.get('#clearOverride').onclick();assert.equal(h.nodes.get('#path').value,'/example/projects/worker');
  h.nodes.get('#projectRoot').value='';await h.nodes.get('#projectRoot').events.change();assert.equal(h.nodes.get('#path').value,'');
  assert.equal(storage.data['easygrafana.codex.projectRoot.v1'],'');assert.equal(storage.data['easygrafana.codex.projectOverride.v1.worker'],undefined);
});
test('late config load never overwrites a manually edited path',async()=>{
  let resolve;const storage={get:key=>typeof key==='string'?Promise.resolve({}):new Promise(r=>{resolve=r;})};
  const h=dialogHarness();const shown=C.show(h.doc,{text:'example',selector:'{app="api"}',storage});
  h.nodes.get('#path').value='/example/manual';h.nodes.get('#path').events.input();
  resolve({'easygrafana.codex.projectRoot.v1':'/example/projects'});await shown.ready;
  assert.equal(h.nodes.get('#path').value,'/example/manual');
});
test('failed persistence retains manual path and does not claim success',async()=>{
  const storage=configStore();storage.set=async()=>{throw Error('unavailable');};
  const h=dialogHarness();await C.show(h.doc,{text:'example',selector:'{app="api"}',storage}).ready;
  h.nodes.get('#path').value='/example/manual';await h.nodes.get('#saveOverride').onclick();
  assert.equal(h.nodes.get('#path').value,'/example/manual');assert.match(h.nodes.get('#status').textContent,/保存失败/);
});
test('analysis focus precedes context and clearing it preserves edited context',()=>{
  const context='redacted log\nWARN sample';
  assert.equal(C.compose(context,'   '),context);
  const combined=C.compose(context,'为什么超时？\n重点看重试');
  assert.ok(combined.indexOf('为什么超时？')<combined.indexOf(context));
  assert.match(combined,/重点看重试/);assert.ok(combined.endsWith(context));
});
test('focus is included in direct launch and copy without restoring redacted logs',async()=>{
  let copied;const h=dialogHarness(async text=>{copied=text;});C.show(h.doc,{text:'original secret sample'});
  h.nodes.get('#prompt').value='redacted context';h.nodes.get('#focus').value='解释重试原因';
  await h.nodes.get('#open').onclick();await h.nodes.get('#copy').onclick();
  const sent=new URL(h.links[0]).searchParams.get('prompt');
  assert.equal(sent,copied);assert.match(sent,/解释重试原因/);assert.match(sent,/redacted context/);assert.doesNotMatch(sent,/original secret/);
  h.nodes.get('#focus').value='';await h.nodes.get('#copy').onclick();assert.equal(copied,'redacted context');
});
test('focus is included in long clipboard payload and edits invalidate launch status',async()=>{
  let copied;const h=dialogHarness(async text=>{copied=text;});C.show(h.doc,{text:'sample '.repeat(2000)});
  h.nodes.get('#focus').value='检查异常时间线';await h.nodes.get('#open').onclick();
  assert.match(copied,/检查异常时间线/);assert.ok(copied.endsWith(h.nodes.get('#prompt').value));
  h.nodes.get('#focus').events.input();assert.match(h.nodes.get('#status').textContent,/重新/);
});
test('clipboard fallback copies combined focus and restores edited context',async()=>{
  const h=dialogHarness(async()=>{throw Error('denied');});let copied;
  C.show(h.doc,{text:'example'});h.nodes.get('#prompt').value='edited context';h.nodes.get('#focus').value='分析原因';
  h.doc.execCommand=()=>{copied=h.nodes.get('#prompt').value;return true;};
  await h.nodes.get('#copy').onclick();
  assert.match(copied,/分析原因/);assert.ok(copied.endsWith('edited context'));
  assert.equal(h.nodes.get('#prompt').value,'edited context');
});

test('successful app switch suppresses fallback; edits cancel pending fallback',async()=>{
  const h=dialogHarness();C.show(h.doc,{text:'a'.repeat(9000)});
  await h.nodes.get('#open').onclick();h.doc.hidden=true;h.runTimers();
  assert.equal(h.nodes.get('#status').children,undefined);
  h.doc.hidden=false;await h.nodes.get('#open').onclick();
  h.nodes.get('#focus').events.input();h.runTimers();
  assert.equal(h.nodes.get('#status').children,undefined);
  assert.match(h.nodes.get('#status').textContent,/重新/);
});

test('large Unicode logs round trip completely with focus, project and end marker',()=>{
  const context='示例日志包含中文、引号"与换行\n'.repeat(5000)+'END_OF_LOG_TEST';
  const text=C.compose(context,'分析超时原因');
  const target=C.launch(text,'/example/project');const u=new URL(target.url);
  assert.equal(u.searchParams.get('prompt'),text);assert.equal(u.searchParams.get('path'),'/example/project');
  assert.ok(u.searchParams.get('prompt').endsWith('END_OF_LOG_TEST'));
  assert.throws(()=>C.launch('中'.repeat(200000)),/过长/);
});
test('analysis provider preference persists across dialogs without submitting automatically',async()=>{
 const saved={};const storage={get:async()=>({...saved}),set:async value=>Object.assign(saved,value)};
 const h=dialogHarness(),runtime=analysisRuntime();runtime.sendMessage=async()=>({configured:false});
 await C.show(h.doc,{text:'logs',runtime,storage}).ready;
 h.nodes.get('#provider').value='api';await h.nodes.get('#provider').events.change({isTrusted:true});
 const next=dialogHarness();await C.show(next.doc,{text:'logs',runtime,storage}).ready;
 assert.equal(next.nodes.get('#provider').value,'api');assert.equal(next.nodes.get('#apiConfig').hidden,false);
 assert.equal(next.nodes.get('#analyze').disabled,true);assert.equal(runtime.ports.length,0);
 next.nodes.get('#provider').value='codex';await next.nodes.get('#provider').events.change({isTrusted:true});
 const last=dialogHarness();await C.show(last.doc,{text:'logs',runtime,storage}).ready;assert.equal(last.nodes.get('#provider').value,'codex');
});
test('pending preference load blocks sending and does not overwrite a manual choice',async()=>{
 let resolve;const storage={get:key=>typeof key==='string'?new Promise(r=>{resolve=r;}):Promise.resolve({}),set:async()=>{}};
 const h=dialogHarness(),runtime=analysisRuntime();const shown=C.show(h.doc,{text:'logs',runtime,storage});
 h.nodes.get('#analyze').onclick({isTrusted:true});assert.equal(runtime.ports.length,0);
 h.nodes.get('#provider').value='api';await h.nodes.get('#provider').events.change({isTrusted:true});
 resolve({'easygrafana.analysis.provider.v1':'codex'});
 await shown.ready;assert.equal(h.nodes.get('#provider').value,'api');
});
test('API code mode uses configured project and preserves evidence in follow-up; directory changes require restart',async()=>{
 const h=dialogHarness(),runtime=analysisRuntime();runtime.sendMessage=async()=>({configured:true,revision:'r',endpoint:'https://api.example.com/v1/chat/completions',model:'demo'});
 const storage={get:async()=>({'easygrafana.codex.projectRoot.v1':'/example/projects'}),set:async()=>{}};
 await C.show(h.doc,{text:'Handler failure',selector:'{app="sample"}',runtime,storage}).ready;
 h.nodes.get('#provider').value='api';await h.nodes.get('#refreshApi').onclick();
 const checkbox=h.nodes.get('#includeCode');assert.ok(checkbox);checkbox.checked=true;checkbox.events.change();
 h.nodes.get('#analyze').onclick({isTrusted:true});assert.equal(runtime.ports[0].sent[0].projectPath,'/example/projects/sample');
 const evidence={files:[{path:'handler.go',startLine:2,endLine:4,sha256:'a'.repeat(64),text:'2: func Handler() {}'}],truncated:false};
 runtime.ports[0].message({type:'code-evidence',evidence});runtime.ports[0].message({type:'result',text:'see handler.go:2',evidence});
 assert.match(h.nodes.get('#codeEvidence').textContent,/handler.go/);
 h.nodes.get('#question').value='why?';h.nodes.get('#followup').onclick({isTrusted:true});assert.match(runtime.ports[1].sent[0].prompt,/func Handler/);assert.equal(runtime.ports[1].sent[0].projectPath,'/example/projects/sample');
 runtime.ports[1].message({type:'result',text:'answer',evidence});h.nodes.get('#path').value='/example/other';h.nodes.get('#path').events.input();
 assert.equal(h.nodes.get('#followup').disabled,true);h.nodes.get('#followup').onclick({isTrusted:true});assert.equal(runtime.ports.length,2);
});
test('directory picker fills the chosen field and existing save actions persist it',async()=>{
 const h=dialogHarness(),runtime=analysisRuntime(),storage=configStore();await C.show(h.doc,{text:'logs',selector:'{app="sample"}',runtime,storage}).ready;
 assert.equal(h.nodes.get('#pickRoot').disabled,false);assert.equal(typeof h.nodes.get('#pickRoot')?.onclick,'function');h.nodes.get('#pickRoot').onclick({isTrusted:false});assert.equal(runtime.ports.length,0);
 h.nodes.get('#pickRoot').onclick({isTrusted:true});assert.equal(runtime.ports[0].sent[0].type,'pick-directory');runtime.ports[0].message({type:'directory',path:'/example/projects'});
 assert.equal(h.nodes.get('#projectRoot').value,'/example/projects');await h.nodes.get('#projectRoot').events.change();assert.equal(h.nodes.get('#path').value,'/example/projects/sample');
 h.nodes.get('#pickPath').onclick({isTrusted:true});runtime.ports[1].message({type:'directory',path:'/example/special'});assert.equal(h.nodes.get('#path').value,'/example/special');await h.nodes.get('#saveOverride').onclick();
 h.nodes.get('#pickPath').onclick({isTrusted:true});runtime.ports[2].message({type:'cancelled'});assert.equal(h.nodes.get('#path').value,'/example/special');
 const next=dialogHarness();await C.show(next.doc,{text:'logs',selector:'{app="sample"}',storage}).ready;assert.equal(next.nodes.get('#path').value,'/example/special');
});
test('recent directories persist, deduplicate and fill either field without opening native picker',async()=>{
 const storage=configStore(),h=dialogHarness();await C.show(h.doc,{text:'logs',storage}).ready;
 for(let i=0;i<14;i++){h.nodes.get('#projectRoot').value='/example/project'+i;await h.nodes.get('#projectRoot').events.change();}
 h.nodes.get('#projectRoot').value='/example/project8';await h.nodes.get('#projectRoot').events.change();
 const history=storage.data['easygrafana.directories.recent.v1'];assert.equal(history.length,12);assert.equal(history[0],'/example/project8');assert.equal(new Set(history).size,12);
 const next=dialogHarness(),runtime=analysisRuntime();await C.show(next.doc,{text:'logs',storage,runtime}).ready;
 assert.equal(next.nodes.get('#recentPaths').children[0].value,'/example/project8');
 await next.nodes.get('#recentPaths').children[0].onclick({isTrusted:true});assert.equal(next.nodes.get('#path').value,'/example/project8');assert.equal(runtime.ports.length,0);
 await next.nodes.get('#recentRoots').children.find(item=>item.value==='/example/project13').onclick({isTrusted:true});assert.equal(next.nodes.get('#projectRoot').value,'/example/project13');
});
test('recent choice becomes next default and project defaults stay isolated by app',async()=>{
 const storage=configStore();storage.data['easygrafana.directories.recent.v1']=['/example/root','/example/special'];
 const h=dialogHarness();await C.show(h.doc,{text:'logs',selector:'{app="one"}',storage}).ready;
 await h.nodes.get('#recentRoots').children.find(item=>item.value==='/example/root').onclick({isTrusted:true});
 await h.nodes.get('#recentPaths').children.find(item=>item.value==='/example/special').onclick({isTrusted:true});
 const same=dialogHarness();await C.show(same.doc,{text:'logs',selector:'{app="one"}',storage}).ready;assert.equal(same.nodes.get('#projectRoot').value,'/example/root');assert.equal(same.nodes.get('#path').value,'/example/special');
 const other=dialogHarness();await C.show(other.doc,{text:'logs',selector:'{app="two"}',storage}).ready;assert.equal(other.nodes.get('#path').value,'/example/root/two');
});

test('directory input opens history, filters, selects with keyboard and dismisses',async()=>{
 const storage=configStore();storage.data['easygrafana.directories.recent.v1']=['/example/alpha','/example/beta'];
 const h=dialogHarness();await C.show(h.doc,{text:'logs',selector:'{app="sample"}',storage}).ready;
 const input=h.nodes.get('#path'),list=h.nodes.get('#recentPaths');
 assert.equal(list.hidden,true);input.events.click();assert.equal(list.hidden,false);assert.equal(input['aria-expanded'],'true');
 input.value='beta';input.events.input();assert.equal(list.children.length,1);assert.equal(list.children[0].value,'/example/beta');
 const key=key=>({key,isTrusted:true,preventDefault(){},stopPropagation(){}});
 input.events.keydown(key('ArrowDown'));await input.events.keydown(key('Enter'));assert.equal(input.value,'/example/beta');assert.equal(list.hidden,true);
 const next=dialogHarness();await C.show(next.doc,{text:'logs',selector:'{app="sample"}',storage}).ready;assert.equal(next.nodes.get('#path').value,'/example/beta');
 input.events.click();input.events.keydown(key('Escape'));assert.equal(list.hidden,true);
 input.events.click();input.events.blur();assert.equal(list.hidden,true);
});

test('root input saves edits without a save button and rejects relative paths',async()=>{
 const h=dialogHarness(),storage=configStore();await C.show(h.doc,{text:'logs',selector:'{app="sample"}',storage}).ready;
 assert.equal(h.nodes.has('#saveRoot'),false);
 const input=h.nodes.get('#projectRoot');input.value='/example/projects';await input.events.change();
 const next=dialogHarness();await C.show(next.doc,{text:'logs',selector:'{app="sample"}',storage}).ready;
 assert.equal(next.nodes.get('#projectRoot').value,'/example/projects');assert.equal(next.nodes.get('#path').value,'/example/projects/sample');
 input.value='relative';await input.events.change();assert.match(h.nodes.get('#status').textContent,/未保存/);assert.equal(storage.data['easygrafana.codex.projectRoot.v1'],'/example/projects');
});

test('deleting a recent row persists removal and clears matching current configuration only',async()=>{
 const storage=configStore();storage.data['easygrafana.codex.projectRoot.v1']='/example/root';storage.data['easygrafana.directories.recent.v1']=['/example/root','/example/other'];
 const h=dialogHarness(),runtime=analysisRuntime();await C.show(h.doc,{text:'logs',selector:'{app="sample"}',storage,runtime}).ready;
 assert.equal(h.nodes.has('#clearRoot'),false);
 let stopped=false;const event={isTrusted:true,stopPropagation(){stopped=true;}};
 await h.nodes.get('#recentRoots').children[1].children[1].onclick(event);
 assert.equal(stopped,true);assert.equal(h.nodes.get('#projectRoot').value,'/example/root');assert.equal(runtime.ports.length,0);
 await h.nodes.get('#recentRoots').children[0].children[1].onclick(event);
 assert.equal(h.nodes.get('#projectRoot').value,'');assert.equal(h.nodes.get('#path').value,'');
 const next=dialogHarness();await C.show(next.doc,{text:'logs',selector:'{app="sample"}',storage}).ready;
 assert.equal(next.nodes.get('#projectRoot').value,'');assert.deepEqual(storage.data['easygrafana.directories.recent.v1'],[]);
 assert.match(next.nodes.get('#recentRoots').children[0].textContent,/暂无/);
});

test('project section remembers collapsed and expanded state across dialogs and provider changes',async()=>{
 const storage=configStore();const open=async()=>{const h=dialogHarness();await C.show(h.doc,{text:'logs',storage}).ready;return h;};
 let h=await open();h.nodes.get('#provider').value='api';h.nodes.get('#provider').events.change({isTrusted:false});
 assert.equal(h.nodes.get('#projectConfig').open,true);
 h.nodes.get('#projectConfig').open=false;await h.nodes.get('#projectConfig').events.toggle();
 h=await open();h.nodes.get('#provider').value='api';h.nodes.get('#provider').events.change({isTrusted:false});
 assert.equal(h.nodes.get('#projectConfig').open,false);
 h.nodes.get('#includeCode').events.change();assert.equal(h.nodes.get('#projectConfig').open,false);
 h.nodes.get('#projectConfig').open=true;await h.nodes.get('#projectConfig').events.toggle();
 h=await open();assert.equal(h.nodes.get('#projectConfig').open,true);
 await h.nodes.get('#projectConfig').events.toggle();assert.equal(storage.data['easygrafana.analysis.projectOpen.v1'],true);
});
test('bridge update warning remains visible after a successful directory selection',async()=>{
 const h=dialogHarness(),runtime=analysisRuntime(),storage=configStore();await C.show(h.doc,{text:'logs',runtime,storage}).ready;
 h.nodes.get('#pickRoot').onclick({isTrusted:true});runtime.ports[0].message({type:'bridge-status',state:'retained',version:'1.0.0'});
 runtime.ports[0].message({type:'directory',path:'/example/projects'});
 assert.equal(h.nodes.get('#projectRoot').value,'/example/projects');assert.equal(h.nodes.get('#bridgeStatus').hidden,false);assert.match(h.nodes.get('#bridgeStatus').textContent,/保留旧版/);
});


test('directory failures show installation instructions beside either picker and clear on retry',async()=>{
 for(const button of ['pickRoot','pickPath']) {
  const h=dialogHarness(),runtime=analysisRuntime();await C.show(h.doc,{text:'logs',runtime,storage:configStore()}).ready;
  h.nodes.get('#'+button).onclick({isTrusted:true});
  const label=h.nodes.get('#'+button+'Status');
  assert.equal(label.hidden,false);assert.match(label.textContent,/正在打开/);
  runtime.ports[0].message({type:'error',message:'无法连接本机桥接'});
  assert.match(label.textContent,/无法连接/);assert.match(label.textContent,/Install-Codex-Bridge.command/);
  assert.match(label.textContent,/安装成功/);assert.equal(h.nodes.get('#'+button).disabled,false);
  h.nodes.get('#'+button).onclick({isTrusted:true});assert.doesNotMatch(label.textContent,/安装成功/);
  runtime.ports[1].message({type:'cancelled'});assert.match(label.textContent,/已取消/);assert.doesNotMatch(label.textContent,/安装成功/);
  h.nodes.get('#'+button).onclick({isTrusted:true});runtime.ports[2].disconnected();
  assert.match(label.textContent,/未能连接本机桥接/);assert.match(label.textContent,/安装成功/);
 }
});

test('disabled analysis explains configuration gaps and clears after refresh or provider switch',async()=>{
 const h=dialogHarness(),runtime=analysisRuntime();let info={configured:false,reason:'缺少：模型名、SK / API Key。'};
 runtime.sendMessage=async()=>info;
 const storage={get:async()=>({'easygrafana.analysis.provider.v1':'api'}),set:async()=>{}};
 await C.show(h.doc,{text:'logs',runtime,storage}).ready;
 assert.equal(h.nodes.get('#analyze').disabled,true);assert.equal(h.nodes.get('#analyzeHint').hidden,false);
 assert.match(h.nodes.get('#analyzeHint').textContent,/缺少：模型名、SK/);
 info={configured:true,endpoint:'https://api.example.com/chat/completions',model:'demo',revision:'r'};
 await h.nodes.get('#refreshApi').onclick();
 assert.equal(h.nodes.get('#analyze').disabled,false);assert.equal(h.nodes.get('#analyzeHint').hidden,true);
 runtime.sendMessage=async()=>{throw Error('unavailable');};await h.nodes.get('#refreshApi').onclick();
 assert.equal(h.nodes.get('#analyze').disabled,true);assert.match(h.nodes.get('#analyzeHint').textContent,/读取.*失败/);
 h.nodes.get('#provider').value='codex';await h.nodes.get('#provider').events.change({isTrusted:true});
 assert.equal(h.nodes.get('#analyzeHint').hidden,true);assert.equal(h.nodes.get('#analyze').disabled,false);
});

const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');const A=require('../model-api.js');
const flush=()=>new Promise(setImmediate);
test('settings request exact origin permission, retain keys only for unchanged endpoint, and delete config',async()=>{
  const nodes=new Map();const node=id=>{if(!nodes.has(id))nodes.set(id,{value:'',addEventListener(type,fn){this[type]=fn;},reset(){}});return nodes.get(id);};
  let saved,permission;
  const chrome={storage:{local:{get:async()=>({}),set:async data=>{saved=data[A.CONFIG_KEY];},remove:async()=>{saved=null;}}},permissions:{request:async p=>{permission=p;return true;}}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../options.js'),'utf8'),{document:{getElementById:node},chrome,EasyGrafanaModelApi:A,crypto:{randomUUID:()=> 'revision'}});
  await flush();node('baseUrl').value='https://api.example.com/v1';node('model').value='sample-model';node('apiKey').value='fictional-key';
  await node('settings').submit({isTrusted:true,preventDefault(){}});
  assert.equal(permission.origins[0],'https://api.example.com/*');assert.equal(saved.apiKey,'fictional-key');assert.equal(node('apiKey').value,'');
  node('model').value='another-model';await node('settings').submit({isTrusted:true,preventDefault(){}});assert.equal(saved.apiKey,'fictional-key');
  node('baseUrl').value='https://other.example.com/v1';await node('settings').submit({isTrusted:true,preventDefault(){}});
  assert.match(node('status').textContent,/重新填写/);assert.equal(saved.baseUrl,'https://api.example.com/v1');
  await node('remove').onclick({isTrusted:true});assert.equal(saved,null);
});
test('worker metadata omits key and rejects foreign senders',async()=>{
  const listeners=[];const config={baseUrl:'https://api.example.com/v1',model:'sample-model',apiKey:'fictional-secret',revision:'rev'};
  const runtime={id:'test-extension',onMessage:{addListener:fn=>listeners.push(fn)}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../background.js'),'utf8'),{importScripts(){},URL,chrome:{runtime,storage:{local:{get:async()=>({[A.CONFIG_KEY]:config})}}},EasyGrafanaModelApi:A});
  const sender={id:runtime.id,tab:{id:1},frameId:0,url:'https://logs.example.com/explore'};let answer;
  listeners[0]({type:'easygrafana-api-info'},sender,r=>{answer=r;});await flush();
  assert.equal(answer.configured,true);assert.equal(answer.revision,'rev');assert.ok(!JSON.stringify(answer).includes('fictional-secret'));
  answer=null;listeners[0]({type:'easygrafana-api-info'},{...sender,id:'foreign'},r=>{answer=r;});await flush();assert.equal(answer,null);
});

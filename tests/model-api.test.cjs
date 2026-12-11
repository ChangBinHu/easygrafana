const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const file=path.join(__dirname,'../model-api.js');const A=fs.existsSync(file)?require(file):{};
const config={baseUrl:'https://api.example.com/v1/',model:'sample-model',apiKey:'fictional-test-key',revision:'test-revision'};
test('model API validates endpoint and accepts HTTPS or loopback HTTP only',()=>{
  assert.equal(typeof A.normalize,'function');
  assert.equal(A.normalize(config).endpoint,'https://api.example.com/v1/chat/completions');
  assert.equal(A.normalize({...config,baseUrl:'http://127.0.0.1:4189/v1/chat/completions'}).endpoint,'http://127.0.0.1:4189/v1/chat/completions');
  for(const baseUrl of ['http://api.example.com/v1','https://user:secret@api.example.com/v1','https://api.example.com/v1?key=secret','file:///tmp/test'])assert.throws(()=>A.normalize({...config,baseUrl}));
  assert.throws(()=>A.normalize({...config,apiKey:'key\r\nheader:value'}));
});
test('API request sends key only as bearer header, omits cookies/tools, and forbids redirects',async()=>{
  assert.equal(typeof A.analyze,'function');let request;
  const text=await A.analyze(config,'redacted logs',{fetch:async(url,init)=>{request={url,init};return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:'结论'}}]}),{headers:{'content-type':'application/json'}});}});
  assert.equal(text,'结论');assert.equal(request.init.headers.Authorization,'Bearer fictional-test-key');
  assert.equal(request.init.credentials,'omit');assert.equal(request.init.redirect,'error');
  const body=JSON.parse(request.init.body);assert.equal(body.model,'sample-model');assert.equal(body.tools,undefined);assert.equal(body.messages[1].content,'redacted logs');assert.ok(!request.init.body.includes(config.apiKey));
});
test('SSE handles UTF-8 fragments and excludes reasoning fields',async()=>{
  assert.equal(typeof A.analyze,'function');
  const wire='data: '+JSON.stringify({choices:[{delta:{reasoning_content:'private',content:'中文'}}]})+'\r\n\r\ndata: '+JSON.stringify({choices:[{delta:{content:'回答'},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n';
  const bytes=new TextEncoder().encode(wire);
  const response=new Response(new ReadableStream({start(c){for(const byte of bytes)c.enqueue(Uint8Array.of(byte));c.close();}}),{headers:{'content-type':'text/event-stream'}});
  assert.equal(await A.analyze(config,'logs',{fetch:async()=>response}),'中文回答');
});
test('API errors are sanitized, incomplete answers and tool calls fail',async()=>{
  assert.equal(typeof A.analyze,'function');
  await assert.rejects(()=>A.analyze(config,'logs',{fetch:async()=>new Response('fictional-test-key',{status:401})}),e=>/SK|密钥/.test(e.message)&&!e.message.includes(config.apiKey));
  for(const data of [{choices:[{finish_reason:'length',message:{content:'partial'}}]},{choices:[{finish_reason:'tool_calls',message:{tool_calls:[{}]}}]},{choices:[{message:{content:''}}]}])
    await assert.rejects(()=>A.analyze(config,'logs',{fetch:async()=>new Response(JSON.stringify(data),{headers:{'content-type':'application/json'}})}));
  await assert.rejects(()=>A.analyze(config,'logs',{fetch:async()=>new Response('data: {"choices":[{"delta":{"content":"partial"}}]}\n\n',{headers:{'content-type':'text/event-stream'}})}),/中断|完整/);
});
test('API cancellation propagates to fetch and output sizes are bounded',async()=>{
  assert.equal(typeof A.analyze,'function');const controller=new AbortController();controller.abort();
  await assert.rejects(()=>A.analyze(config,'logs',{signal:controller.signal,fetch:async(url,init)=>{assert.equal(init.signal,controller.signal);throw new DOMException('aborted','AbortError');}}));
  await assert.rejects(()=>A.analyze(config,'logs',{fetch:async()=>new Response('x'.repeat(1100000))}),/过长/);
});

test('bare service origins append the endpoint without a double slash',()=>{
 for(const baseUrl of ['https://api.example.com','https://api.example.com/','https://api.example.com///'])
  assert.equal(A.normalize({...config,baseUrl}).endpoint,'https://api.example.com/chat/completions');
});

test('configuration summary lists missing fields and never returns credentials',()=>{
 assert.match(A.configInfo().reason,/API 地址、模型名、SK/);
 for(const [key,label] of [['baseUrl','API 地址'],['model','模型名'],['apiKey','SK']]){
  const info=A.configInfo({...config,[key]:' '});assert.equal(info.configured,false);assert.ok(info.reason.includes(label));assert.ok(!JSON.stringify(info).includes(config.apiKey));
 }
 assert.match(A.configInfo({...config,baseUrl:'invalid'}).reason,/地址无效/);
 assert.match(A.configInfo({...config,apiKey:'bad key'}).reason,/有效 SK/);
 const info=A.configInfo(config);assert.equal(info.configured,true);assert.equal(info.apiKey,undefined);assert.ok(!JSON.stringify(info).includes(config.apiKey));
});

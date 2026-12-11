const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
const target=path.join(__dirname,'../native/code-context.cjs');const C=fs.existsSync(target)?require(target):{};
function fixture(t){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'eg-code-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const put=(name,text)=>{fs.mkdirSync(path.dirname(path.join(dir,name)),{recursive:true});fs.writeFileSync(path.join(dir,name),text);};return {dir,put};}
test('retrieves file/line and identifiers with relative paths, hashes and numbered source',async t=>{
 const f=fixture(t);f.put('src/handler.go','package demo\nfunc EditMessage() {\n panic("permission denied")\n}\n');
 assert.equal(typeof C.retrieve,'function');const result=await C.retrieve(f.dir,'/go/project/src/handler.go:3 EditMessage permission denied');
 assert.equal(result.files[0].path,'src/handler.go');assert.match(result.files[0].sha256,/^[a-f0-9]{64}$/);assert.match(result.files[0].text,/3:.*permission denied/);
 assert.ok(!JSON.stringify(result).includes(f.dir));
});
test('excludes secrets, dependencies, symlinks, hardlinks and redacts literal credentials',async t=>{
 const f=fixture(t);for(const name of ['.env','credentials.js','config/secrets.ts','node_modules/example/index.js','.git/test.go','dist/main.js'])f.put(name,'EditMessage SECRET_EXCLUDED');
 f.put('safe.js','function EditMessage() {}\nconst apiKey = "SECRET_LITERAL";\n');f.put('other.txt','EditMessage OUTSIDE');fs.symlinkSync(path.join(f.dir,'other.txt'),path.join(f.dir,'linked.js'));fs.linkSync(path.join(f.dir,'other.txt'),path.join(f.dir,'hard.js'));
 assert.equal(typeof C.retrieve,'function');const result=await C.retrieve(f.dir,'EditMessage');const text=JSON.stringify(result);
 assert.doesNotMatch(text,/SECRET_EXCLUDED|SECRET_LITERAL|OUTSIDE/);assert.match(text,/REDACTED/);assert.deepEqual(result.files.map(f=>f.path),['safe.js']);
});
test('rejects broad roots, reports no match, limits snippets and supports cancellation',async t=>{
 const f=fixture(t);assert.equal(typeof C.retrieve,'function');await assert.rejects(()=>C.retrieve('/', 'anything'));await assert.rejects(()=>C.retrieve(os.homedir(),'anything'));await assert.rejects(()=>C.retrieve('relative','anything'));
 f.put('main.js','const unrelated = 1;');assert.equal((await C.retrieve(f.dir,'MissingSymbol')).files.length,0);
 for(let i=0;i<20;i++)f.put(`src/f${i}.go`,('func FindThing() {}\n').repeat(100));const result=await C.retrieve(f.dir,'FindThing');assert.ok(result.files.length<=12);assert.ok(JSON.stringify(result).length<100000);assert.equal(result.truncated,true);
 const controller=new AbortController();controller.abort();await assert.rejects(()=>C.retrieve(f.dir,'FindThing',{signal:controller.signal}));
});

'use strict';
const fs=require('node:fs');const path=require('node:path');const {FILES,hash}=require('./bridge-update.cjs');
const manifest={protocol:1,version:require('../manifest.json').version,files:Object.fromEntries(FILES.map(name=>[name,hash(fs.readFileSync(path.join(__dirname,name)))]))};
fs.writeFileSync(path.join(__dirname,'bridge-bundle.json'),JSON.stringify(manifest,null,2)+'\n');

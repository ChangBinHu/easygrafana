'use strict';
importScripts('history.js','model-api.js','native-relay.js');
chrome.runtime.onMessage.addListener((request,sender,respond)=>{
  if(!['easygrafana-api-info','easygrafana-open-settings'].includes(request?.type))return;
  try{const url=new URL(sender.url);if(sender.id!==chrome.runtime.id || !sender.tab || sender.frameId!==0 || !/^https?:$/.test(url.protocol) || !/\/explore\/?$/.test(url.pathname))return;}catch{return;}
  if(request.type==='easygrafana-open-settings'){
    chrome.runtime.openOptionsPage().then(()=>respond({ok:true}),()=>respond({error:'无法打开设置页。'}));
  }else{
    const A=globalThis.EasyGrafanaModelApi;
    chrome.storage.local.get(A.CONFIG_KEY).then(data=>{
      try{const c=A.normalize(data[A.CONFIG_KEY]);respond({configured:true,endpoint:c.endpoint,model:c.model,revision:c.revision});}
      catch{respond({configured:false});}
    },()=>respond({configured:false}));
  }
  return true;
});
// Serialize read/modify/write across tabs to keep frequency counts accurate.
let queue = Promise.resolve();
chrome.runtime.onMessage.addListener((request,sender,respond) => {
  if (request?.type !== 'easygrafana-history') return;
  let origin;
  try {
    const url = new URL(sender.url);
    if (!/^https?:$/.test(url.protocol) || !/\/explore\/?$/.test(url.pathname)) return;
    origin = url.origin;
  } catch { return; }
  if (!['shiplog','loki'].includes(request.dialect) || !['get','record','clear'].includes(request.action)) return;
  const task = async () => {
    const H = globalThis.EasyGrafanaHistory;
    const key = H.key(origin,request.dialect);
    if (request.action === 'clear') { await chrome.storage.local.remove(key); return []; }
    const stored = (await chrome.storage.local.get(key))[key] || [];
    if (request.action === 'get') return H.record(stored,'');
    const next = H.record(stored,request.text);
    await chrome.storage.local.set({[key]:next});
    return next;
  };
  queue = queue.then(task,task);
  queue.then(items => respond({items}),() => respond({error:'常用检索记录暂时无法保存。'}));
  return true;
});

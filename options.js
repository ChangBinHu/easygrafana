'use strict';
const $=id=>document.getElementById(id), A=globalThis.EasyGrafanaModelApi;
let saved=null;
const busy=value=>{$('save').disabled=value;$('remove').disabled=value;};
busy(true);
chrome.storage.local.get(A.CONFIG_KEY).then(data=>{
  saved=data[A.CONFIG_KEY] || null;
  if(saved){$('baseUrl').value=saved.baseUrl;$('model').value=saved.model;$('apiKey').placeholder='已保存；留空保留当前密钥';}
}).catch(()=>{$('status').textContent='读取配置失败，请重新打开设置页。';}).finally(()=>busy(false));
$('settings').addEventListener('submit',async event=>{
  event.preventDefault();if(!event.isTrusted)return;
  busy(true);
  try{
    const baseUrl=$('baseUrl').value.trim(), model=$('model').value.trim(), entered=$('apiKey').value.trim();
    if(saved && saved.baseUrl!==baseUrl && !entered)throw Error('更换服务地址时请重新填写 SK，避免将旧密钥发送给其他服务。');
    const next={baseUrl,model,apiKey:entered || saved?.apiKey || '',revision:crypto.randomUUID()};
    const c=A.normalize(next);
    if(!await chrome.permissions.request({origins:[c.origin+'/*']}))throw Error('未授予此服务的访问权限，配置未保存。');
    await chrome.storage.local.set({[A.CONFIG_KEY]:next});saved=next;
    $('apiKey').value='';$('apiKey').placeholder='已保存；留空保留当前密钥';
    $('status').textContent='配置已保存。返回 Grafana，选择“模型 API”并点击“刷新配置”后开始分析。尚未测试真实模型连接。';
  }catch(error){$('status').textContent=error.message;}finally{busy(false);}
});
$('remove').onclick=async event=>{
  if(!event.isTrusted)return;busy(true);
  try{await chrome.storage.local.remove(A.CONFIG_KEY);saved=null;$('settings').reset();$('apiKey').placeholder='填写服务提供方的 API Key';$('status').textContent='配置和密钥已删除。';}
  catch{$('status').textContent='删除失败，请重试。';}finally{busy(false);}
};

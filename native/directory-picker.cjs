'use strict';
const fs=require('node:fs').promises;const path=require('node:path');
const {StringDecoder}=require('node:string_decoder');
async function pick({platform=process.platform,spawn=require('node:child_process').spawn,signal}={}){
  if(!['darwin','linux'].includes(platform))throw Error('目录选择目前仅支持 macOS / Linux。请手动填写路径。');
  if(signal?.aborted)return {cancelled:true};
  // Fixed program and script: no path, log content or command is supplied by the page.
  const command=platform==='darwin'?'/usr/bin/osascript':'/usr/bin/zenity';
  const args=platform==='darwin'?['-e','try\n tell application "Finder"\n  activate\n  set chosenFolder to choose folder with prompt "EasyGrafana：选择项目目录"\n end tell\n return POSIX path of chosenFolder\non error number -128\n return ""\nend try']:['--file-selection','--directory','--title=EasyGrafana：选择项目目录'];
  const selected=await new Promise((resolve,reject)=>{
    let child,output='',settled=false,timer;const decoder=new StringDecoder('utf8');
    const finish=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);if(error)reject(error);else resolve(value);};
    const abort=()=>{child?.kill('SIGTERM');finish(null,'');};
    try{
      child=spawn(command,args,{shell:false,stdio:['ignore','pipe','pipe']});
      signal?.addEventListener('abort',abort,{once:true});
      timer=setTimeout(()=>{child.kill('SIGTERM');finish(Error('目录选择超时，请重试。'));},120000);
      child.stdout.on('data',chunk=>{output+=decoder.write(chunk);if(Buffer.byteLength(output)>16384){child.kill('SIGTERM');finish(Error('目录选择返回的数据过长。'));}});
      child.stderr.on('data',()=>{});
      child.on('error',()=>finish(Error(platform==='linux'?'无法打开目录窗口，请安装 Zenity 或手动填写路径。':'无法打开系统目录窗口，请手动填写路径。')));
      child.on('close',code=>{output+=decoder.end();if(platform==='linux'&&code===1)finish(null,'');else if(code!==0)finish(Error('目录窗口异常退出，请重试或手动填写路径。'));else finish(null,output.replace(/[\r\n]+$/,''));});
    }catch{finish(Error('无法启动本机目录选择窗口。'));}
  });
  if(!selected)return {cancelled:true};
  if(!path.isAbsolute(selected)||/[\x00-\x1f\x7f]/.test(selected))throw Error('请选择有效目录，路径不能包含控制字符。');
  try{const real=await fs.realpath(selected);if(!(await fs.stat(real)).isDirectory())throw Error();return {path:real};}catch{throw Error('所选目录不存在或无法访问。');}
}
module.exports={pick};

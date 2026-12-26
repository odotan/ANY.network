// Runs the desktop without a browser: jsdom for behavior, Takumi for layout and pictures.
import fs from 'fs';import {JSDOM,VirtualConsole} from 'jsdom';import {Renderer} from '@takumi-rs/core';import {fromHtml} from '@takumi-rs/helpers/html';
export const D=process.env.OURS||new URL('../desktop/',import.meta.url).pathname;
export async function start({w=1280,h=800,dark=false,coarse=false,store={}}={}){
  const vc=new VirtualConsole();vc.on('jsdomError',e=>console.log('JSDOM',e.message.slice(0,200)));vc.on('error',(...a)=>console.log('ERR',...a));
  const html=fs.readFileSync(D+'index.html','utf8').replace(/<script.*?<\/script>|<link.*?>/g,'');
  const dom=new JSDOM(html,{url:'https://ours.test/',pretendToBeVisual:true,virtualConsole:vc});const W=dom.window;
  for(const[k,v]of Object.entries(store))W.localStorage.setItem('any-start:'+k,JSON.stringify(v));
  Object.defineProperties(W,{innerWidth:{value:w,writable:true},innerHeight:{value:h,writable:true}});
  W.matchMedia=q=>({matches:/dark/.test(q)?dark:/coarse/.test(q)?coarse:/reduced/.test(q)?true:false,addEventListener(){}});
  W.PointerEvent=class extends W.MouseEvent{constructor(t,o={}){super(t,o);this.pointerId=o.pointerId??1;this.pointerType=o.pointerType||'mouse';this.pressure=.5}};
  const rects=new WeakMap();const R0={left:0,top:0,width:0,height:0,right:0,bottom:0,x:0,y:0};
  const P=W.HTMLElement.prototype;W.Element.prototype.getBoundingClientRect=function(){return rects.get(this)||R0};
  for(const[k,f]of[['offsetWidth',r=>r.width],['offsetHeight',r=>r.height],['clientHeight',r=>r.height],['clientWidth',r=>r.width]])Object.defineProperty(k.startsWith('client')?W.Element.prototype:P,k,{get(){return Math.round(f(rects.get(this)||R0))},configurable:true});
  for(const[k,q]of[['offsetLeft','left'],['offsetTop','top']])Object.defineProperty(P,k,{get(){const r=rects.get(this)||R0,p=rects.get(this.offsetParent||this.parentElement)||R0;return Math.round(r[q]-p[q])},configurable:true});
  W.Element.prototype.scrollIntoView=()=>{};
  const hit=(x,y)=>{const all=[...W.document.querySelectorAll('body *')];let best=null,bz=-1e9;for(const el of all){if(el.closest('svg')&&el.tagName!=='svg')continue;const r=rects.get(el);if(!r||!r.width||x<r.left||x>=r.right||y<r.top||y>=r.bottom)continue;if(el.closest('[style*="pointer-events: none"],[hidden],#dim,.fghost,.dock-tip,#snap')||el.matches('#over,#banners,#spaces,.space,#deskwidgets,.lasso')||el.closest('[inert]'))continue;let z=0;for(let e=el;e&&e!==W.document.body;e=e.parentElement){z+=(Zs(e)||0)*(e.parentElement===W.document.body?1e6:1)}if(z>=bz){bz=z;best=el}}return best};
  const Zs=e=>{if(e.style?.zIndex)return +e.style.zIndex*(e.classList?.contains('win')?100:1);const id={wall:0,desk:1,spaces:2,overview:8,dock:10,bar:11,over:20,banners:45,lock:200,snap:3,dim:300}[e.id];if(id!=null)return id;const c=e.classList;return c?.contains('menu')?40:c?.contains('dialog-back')?50:c?.contains('dock-peek')||c?.contains('dock-tip')?30:c?.contains('lights')||c?.contains('rz')?6:c?.contains('win-bar')?4:0};
  W.document.elementFromPoint=hit;W.document.execCommand=()=>false;
  W.HTMLCanvasElement.prototype.getContext=()=>({fillRect(){},drawImage(){},getImageData:()=>({data:[]}),putImageData(){},beginPath(){},moveTo(){},quadraticCurveTo(){},stroke(){}});W.HTMLCanvasElement.prototype.toDataURL=()=>'data:image/png;base64,iVBORw0KGgo=';
  const g=globalThis;for(const k of['document','localStorage','location','Node','DOMParser','MutationObserver','CSS','getSelection','HTMLElement','Image'])Object.defineProperty(g,k,{value:W[k],configurable:true,writable:true});
  if(!g.CSS)g.CSS={escape:s=>s.replace(/["\\]/g,'\\$&')};
  g.window=W;Object.defineProperty(g,'navigator',{value:{platform:'MacIntel',userAgent:'test',onLine:true,clipboard:{writeText:async t=>{g.clip=t}}},configurable:true});
  for(const k of['matchMedia','requestAnimationFrame','addEventListener','removeEventListener','getComputedStyle'])g[k]=W[k].bind(W);
  for(const k of['innerWidth','innerHeight'])Object.defineProperty(g,k,{get:()=>W[k],configurable:true});
  g.fetch=async u=>({ok:true,text:async()=>fs.readFileSync(new URL(u),'utf8')});
  await import(D+'js/main.js');
  const {wm}=await import(D+'js/shell/wm.js'),{shell}=await import(D+'js/shell/shell.js'),{settings}=await import(D+'js/core/settings.js'),{files}=await import(D+'js/core/files.js');
  const T={W,doc:W.document,wm,shell,settings,files,$:q=>W.document.querySelector(q),$$:q=>[...W.document.querySelectorAll(q)],rects};
  const cssText=['tokens','base','parts','windows','shell','files','apps','start'].map(f=>fs.readFileSync(D+`css/${f}.css`,'utf8')).join('\n');
  const css0=cssText.replace(/@font-face\s*{[^}]*}/g,'').replace(/@media \(pointer: coarse\)\s*{((?:[^{}]*{[^}]*})*)\s*}/g,coarse?'$1':'').replace(/@media \(prefers-reduced-motion[^{]*{((?:[^{}]*{[^}]*})*)\s*}/g,'').replace(/@media \(max-width: 699px\)\s*{((?:[^{}]*{[^}]*})*)\s*}/g,w<700?'$1':'').replace(/-webkit-backdrop-filter:[^;]*;/g,'').replace(/(transition|animation):[^;}]*(;|(?=}))/g,'');
  const R=new Renderer();const fonts=[{name:'Inter',data:fs.readFileSync(D+'fonts/inter.woff2')},{name:'JetBrains Mono',data:fs.readFileSync(D+'fonts/mono.woff2')}];
  const gl='fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round';
  function build(){
    const map=[];let n=0;const body=W.document.body.cloneNode(true);const a=[...W.document.body.querySelectorAll('*')],b=[...body.querySelectorAll('*')];
    b.forEach((e,i)=>{if(e.closest('svg')&&e.tagName!=='svg')return;e.setAttribute('class',(e.getAttribute('class')||'')+' m-'+i)});
    body.querySelectorAll('noscript,#snap:not(.on)').forEach(x=>x.remove());b.forEach((e,i)=>{const o=a[i];if(!e.isConnected&&!body.contains(e))return;if(e.hidden||e.hasAttribute('hidden')||(e.matches('.win-side')&&!e.closest('.has-side'))||e.matches('.win-bar>.win-title,.win:not(.slim) .win-menus.row .more,.slim .win-menus.row .bar-title:not(.more),.is-web .win-bar>.gap,.app-files .win-bar>.gap,.no-tools .win-bar,.slim .hide-slim,.slim .fa-pane,.cap-dot,.st-hit small:empty')){e.remove();return}
      if(e.tagName==='svg'&&e.classList.contains('gl')){const sw=o.closest('.light')?1.4:1.7;e.setAttribute('style',(e.getAttribute('style')||'')+';fill:none');const p=e.querySelector('path');p.setAttribute('style',`fill:none;stroke:currentColor;stroke-width:${sw};stroke-linecap:round;stroke-linejoin:round`)}
      if(e.tagName==='TEXTAREA'||(e.tagName==='INPUT'&&e.type!=='range')){const d=W.document.createElement('div');for(const x of e.attributes)d.setAttribute(x.name,x.value);d.classList.add('x-'+e.tagName.toLowerCase());d.textContent=o.value||e.placeholder||' ';if(!o.value)d.style.color='var(--ink-3)';d.style.whiteSpace=e.tagName==='TEXTAREA'?'pre-wrap':'nowrap';d.style.overflow='hidden';e.replaceWith(d)}
      else if(e.tagName==='INPUT'){const d=W.document.createElement('div');d.setAttribute('class','m-'+i);const at=parseFloat(o.style.getPropertyValue('--at'));const tile=o.closest('.tile');d.setAttribute('style',`flex:1;height:${tile?22:5}px;border-radius:99px;min-width:80px;position:relative;background:linear-gradient(90deg,${tile?'#fff':'var(--accent)'} ${at}%,var(--line-2) ${at}%)`);const k=W.document.createElement('div');k.setAttribute('style',`position:absolute;left:calc(${at}% - 14px);top:${tile?0:-6.5}px;width:${tile?22:28}px;height:${tile?22:18}px;border-radius:99px;background:#fff;box-shadow:0 1px 5px rgba(0,0,0,.3)`);d.append(k);e.replaceWith(d)}
    });
    const mode=W.document.documentElement.dataset.mode,rs=W.document.documentElement.getAttribute('style');
    const root=`<div class="ROOT" data-mode="${mode}" ${W.document.documentElement.hasAttribute('data-borders')?'data-borders':''} style="${rs?.replace(/"/g,"'")};position:relative;width:${w}px;height:${h}px;overflow:hidden"><div class="BODY ${W.document.body.className}" style="position:absolute;inset:0;width:${w}px;height:${h}px">${body.innerHTML.replace(/>\s*\n\s*</g,'><')}</div></div>`;
    let css=css0.replace(/:root\[/g,'.ROOT[').replace(/:root\b/g,'.ROOT').replace(/\bhtml, body\b/g,'.HB').replace(/^body\s*{/gm,'.BODY {').replace(/position: fixed/g,'position: absolute').replace(/100vh/g,h+'px').replace(/(\d+)vh/g,(m,n)=>(n*h/100)+'px').replace(/100vw/g,w+'px').replace(/([\d.]+)vw/g,(m,n)=>(n*w/100)+'px').replace(/ textarea\b/g,' .x-textarea').replace(/\.field input/g,'.field .x-input').replace(/\.find-top input/g,'.find-top .x-input').replace(/\.t-in input/g,'.t-in .x-input');
    css='b,strong{font-weight:650}i{font-style:normal}'+css+'.x-input{flex:1}';
    const vars={'--ink-2':mode==='dark'?'#a9b2bf':'#545d6a','--ink':mode==='dark'?'#eef1f6':'#14181f','--red':'#e2463a'};return {node:fromHtml(root.replace(/="var\((--[\w-]+)\)"/g,(m,v)=>`="${vars[v]||'#888'}"`)).node,css};
  }
  const mute=console.log;
  T.layout=async()=>{const {node,css}=build();const e=console.error,l=console.log;const m=await R.measure(node,{width:w,height:h,css:[css],fonts});const walk=(n,m2,ox,oy)=>{};T.m=m;T.node=node;
    const miss=[];T.miss=miss;const all=[...W.document.body.querySelectorAll('*')];const rec=(nd,ms)=>{const id=/(?:^| )m-(\d+)/.exec(nd.className||'')?.[1];const t=ms.transform;const x=t[4],y=t[5],sx=Math.hypot(t[0],t[1]);if(id!=null&&all[id]){const wd=ms.width*sx,ht=ms.height*sx;rects.set(all[id],{left:x,top:y,width:wd,height:ht,right:x+wd,bottom:y+ht,x,y})}let k=nd.children||[],mc=ms.children||[];if(k.length!==mc.length)k=k.filter(c=>c.type!=='text'||c.tagName);if(false){k=k.map((c,i)=>[c,i,Zs(all[/m-(\d+)/.exec(c.className)?.[1]])||0]).sort((a,b)=>a[2]-b[2]||a[1]-b[1]).map(x=>x[0])}if(/win-bar|ov-win/.test(nd.className||'')&&mc.length===k.length+1)mc=mc.slice(1);if(k.length!==mc.length&&mc.length)miss.push([nd.className,k.length,mc.length]);k.forEach((c,i)=>mc[i]&&rec(c,mc[i]))};
    for(const el of all)rects.delete(el);rec(/ROOT/.test(node.className||'')?node:node.children.find(c=>/ROOT/.test(c.className||'')),m);return m};
  T.shot=async(f,scale=1)=>{const {node,css}=build();fs.writeFileSync(f,await R.render(node,{width:w*scale,height:h*scale,css:[css],fonts,devicePixelRatio:scale}))};
  T.wait=ms=>new Promise(r=>setTimeout(r,ms));
  const ev=(t,x,y,o={})=>{const el=hit(x,y)||W.document.body;const e=new W.PointerEvent(t,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0,buttons:t==='pointerup'?0:1,...o});el.dispatchEvent(e);return el};
  T.hit=hit;T.ev=ev;
  T.click=(x,y,o={})=>{const el=ev('pointerdown',x,y,o);ev('pointerup',x,y,o);const e2=hit(x,y);(e2||el).dispatchEvent(new W.MouseEvent('click',{bubbles:true,cancelable:true,clientX:x,clientY:y,...o}));return e2};
  T.on=(el,o)=>{if(typeof el==='string')el=T.$(el);const r=rects.get(el);if(!r)throw new Error('no box for '+(el?.outerHTML||el).slice(0,120));return T.click(r.left+r.width/2,r.top+r.height/2,o)};
  T.dbl=(el)=>{if(typeof el==='string')el=T.$(el);T.on(el);T.on(el);const r=rects.get(el);(hit(r.left+r.width/2,r.top+r.height/2)).dispatchEvent(new W.MouseEvent('dblclick',{bubbles:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2}))};
  T.dragTo=async(x,y,x2,y2,o={})=>{ev('pointerdown',x,y,o);for(let i=1;i<=5;i++){ev('pointermove',x+(x2-x)*i/5,y+(y2-y)*i/5,o)}await T.layout();ev('pointermove',x2,y2,o);ev('pointerup',x2,y2,o);await T.layout()};
  T.key=(s,o={})=>{const m={};let r=s;for(;;){const k={'⌘':'metaKey','⇧':'shiftKey','⌥':'altKey','⌃':'ctrlKey'}[r[0]];if(!k)break;m[k]=true;r=r.slice(1)}const code={Space:'Space',' ':'Space',Enter:'Enter',Escape:'Escape','`':'Backquote',',':'Comma','[':'BracketLeft',']':'BracketRight','/':'Slash','+':'Equal','-':'Minus','⇥':'Tab','⌫':'Backspace'}[r]||(/^\d$/.test(r)?'Digit'+r:/^[A-Za-z]$/.test(r)?'Key'+r.toUpperCase():r);const key={Space:' ','⇥':'Tab','⌫':'Backspace'}[r]||r.length===1&&!m.shiftKey?({Space:' ','⇥':'Tab','⌫':'Backspace'}[r]||r.toLowerCase()):r;const t=W.document.activeElement||W.document.body;const e=new W.KeyboardEvent('keydown',{bubbles:true,cancelable:true,code,key,...m,...o});t.dispatchEvent(e);return e.defaultPrevented};
  T.type=(el,t)=>{if(typeof el==='string')el=T.$(el);el.focus();el.value=t;el.dispatchEvent(new W.Event('input',{bubbles:true}))};
  await T.wait(30);await T.layout();return T;
}

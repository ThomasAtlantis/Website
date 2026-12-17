(async()=>{
'use strict';
const m=window.TOWN.motion,plane=document.querySelector('#plane'),quiet=matchMedia('(prefers-reduced-motion:reduce)');
const css=document.createElement('style');css.textContent=`.nightLayer{position:absolute;pointer-events:none;user-select:none}#playback{position:fixed;left:max(16px,env(safe-area-inset-left));bottom:max(15px,env(safe-area-inset-bottom));border:1px solid #fbe6bb44;border-radius:50%;width:38px;height:38px;background:#0c1a2c99;color:#ffe8c6;cursor:pointer;opacity:.72;display:grid;place-items:center}#playback:hover,#playback:focus-visible{opacity:1;border-color:#ffe8c6}#playback:before{content:'';display:block;width:4px;height:11px;border:solid currentColor;border-width:0 2px}#playback.off:before{width:0;height:0;border-width:6px 0 6px 9px;border-color:transparent transparent transparent currentColor;margin-left:3px}@media(max-width:650px){#playback{bottom:auto;top:max(8px,env(safe-area-inset-top));left:9px}}`;document.head.append(css);
function mount(el,x,y,w,h){el.className='nightLayer';el.setAttribute('aria-hidden','true');Object.assign(el.style,{left:x/19.2+'%',top:y/10.8+'%',width:w/19.2+'%',height:h/10.8+'%'});plane.append(el);return el}
function layer(x,y,w,h){const c=mount(document.createElement('canvas'),x,y,w,h);c.width=w;c.height=h;return c.getContext('2d')}
const cache=new Map;function fetchImage(src){const a=new Image();a.src=src;cache.set(src,a);return a.decode()}
await Promise.all([m.depth,m.water,m.mask,...m.bus.views.map(v=>v[4]),...m.car.views.map(v=>v[4]),...m.wins.map(v=>v[2])].map(fetchImage));
const windows=m.wins.map(([x,y,src])=>mount(cache.get(src),x,y,76,88));const road=layer(0,520,1920,560),water=layer(0,0,1920,380),air=layer(977,737,85,90);
const mix=document.createElement('canvas');mix.width=370;mix.height=230;const brush=mix.getContext('2d');
const clamp=t=>Math.max(0,Math.min(1,t)),smooth=t=>clamp(t)**2*(3-2*clamp(t));
function halo(ctx,x,y,w,h,color,alpha){ctx.save();ctx.translate(x,y);ctx.scale(w,h);let g=ctx.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,`rgba(${color},${alpha})`);g.addColorStop(1,`rgba(${color},0)`);ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()}
function vehicle(kind,x){
 const {lane,views}=m[kind],bus=kind==='bus',u=(x+50)/5,i=Math.floor(u),[X,Y,Z]=lane[i].map((a,j)=>a+(lane[i+1][j]-a)*(u-i));
 if(X < -250||X>2150||Y>1290)return;
 let k=0;while(k<views.length-2&&views[k+1][0]<x)k++;const a=views[k],b=views[k+1],blend=smooth((x-a[0])/(b[0]-a[0]));
 brush.clearRect(0,0,370,230);brush.globalCompositeOperation='lighter';
 for(const [[,dx,dy,z,url],f] of [[a,1-blend],[b,blend]]){if(!f)continue;const img=cache.get(url),q=z/Z;brush.globalAlpha=f;brush.drawImage(img,185+dx*q,165+dy*q,img.width*q,img.height*q)}
 road.save();road.translate(X,Y-520);road.rotate(bus?.289:.298);let q=220/Z;road.scale(q,q);halo(road,0,0,bus?165:94,bus?33:28,'0,6,14',.9);halo(road,bus?141:-88,0,58,22,'186,215,222',.4);halo(road,bus?-123:60,0,27,16,'232,84,32',.13);road.restore();road.drawImage(mix,X-185,Y-685);
}
// Cruise, decelerate to the platform, wait, then accelerate away.
function drawTraffic(t){const b=(t+4.4)%39,c=(t+1.7)%24;road.clearRect(0,0,1920,560);
 if(b<21.3){const x=b<3.2?-35+5.5*b:b<6.4?-8.6-8.8*((6.4-b)/3.2)**2:b<10.8?-8.6:b<14?-8.6+8.8*((b-10.8)/3.2)**2:.2+5.5*(b-14);vehicle('bus',x)}
 if(c<9)vehicle('car',28-c*7.35);
 road.globalCompositeOperation='destination-out';road.drawImage(cache.get(m.mask),0,0);road.globalCompositeOperation='source-over';
}
const offsets=[.9,15.1,7.8,26.3].map(t=>t+Math.random()*2);
const {sin,cos,PI}=Math,tau=2*PI;
const people=layer(0,100,1920,860);people.canvas.id='pedestrians';water.canvas.id='river';road.canvas.id='traffic';road.canvas.style.zIndex='2';air.canvas.style.zIndex='3';
// All geometry is projected through the original 135 mm camera. Keep the matte in RAM only.
function surface(w,h,read=false){const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',{willReadFrequently:read})}
const depth=(()=>{const ctx=surface(1920,1080,true);ctx.drawImage(cache.get(m.depth),0,0);const p=ctx.getImageData(0,0,1920,1080).data;const arr=new Uint8Array(1920*1080);for(let i=0;i<arr.length;i++)arr[i]=p[4*i];return arr})();
const tile=surface(96,100,true);
function project(x,y,z){const p=m.matrix.map(([a,b,c,d])=>a*x+b*y+c*z+d);return [p[0]/p[2],p[1]/p[2],p[2]]}
const cloth=[['#ae6544','#74412d','#d8905c'],['#54777c','#254554','#82a3a6'],['#b79971','#856044','#dbc39c'],['#6f4651','#3e2939','#a06663'],['#48546e','#222f49','#70809b']];
function drawPerson({x,y,a,hue,phase=0,scale=1,mode,speed=0,alpha=1,feet},t){
 const [xx,yy,zz]=project(x,y,0),ox=Math.round(xx)-48,oy=Math.round(yy)-77;if(xx< -38||xx>1960||yy<100||yy>980)return;
 const ca=cos(a),sa=sin(a),seat=mode==='seat',reader=mode==='read',amp=clamp(speed/1.12),bob=.026*amp*sin(phase)**2+.005*sin(t*2+hue),hip=seat?.60:.762+bob;
 const palette=cloth[hue],pants=['#252c3e','#151d2c','#344358'],skin=['#bd8969','#815441','#d3a27d'],hair=['#222332','#111827','#393c48'];
 const surfaceZ=seat?1.13:1.65;
 function pt([u,v,w]){return project(x+scale*(u*ca-v*sa),y+scale*(u*sa+v*ca),scale*w)}
 tile.resetTransform();tile.clearRect(0,0,96,100);tile.translate(-ox,-oy);halo(tile,xx-4,yy,18,6,'3,8,19',.65);
 const faces=[];
 function block(start,end,width,thick,colors){
  const [u,v,w]=start,[U,V,W]=end,dx=U-u,dz=W-w,L=Math.hypot(dx,dz)||1;
  const verts=[];for(let p of [start,end])for(let [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]])verts.push(pt([p[0]+i*width*dz/L*.5,p[1]+j*thick*.5,p[2]-i*width*dx/L*.5]));
  for(let [idx,color] of [[[4,5,6,7],2],[[3,2,1,0],1],[[0,1,5,4],0],[[1,2,6,5],0],[[2,3,7,6],1],[[3,0,4,7],1]]){
   const q=idx.map(i=>verts[i]);if((q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[2][0]-q[0][0])*(q[1][1]-q[0][1])>=0)continue;
   faces.push([q,colors[color],q.reduce((s,p)=>s+p[2],0)/4]);
  }
 }
 for(const sign of [-1,1]){
  const {u,lift,pitch}=feet?.[sign===1?1:0]||{u:0,lift:0,pitch:0},side=sign*.095;
  const foot=seat?.381:u,heel=.082+lift+.045*Math.abs(pitch),dz=hip-heel,L=Math.hypot(foot,dz);
  const bend=Math.sqrt(Math.max(0,.38**2-L**2/4))*(.58+lift*3.8);
  const knee=seat?.38:foot*.5+bend*dz/L,kz=seat?.56:heel+.5*dz+bend*foot/L;
  block([foot,side,heel],[knee,side,kz+.015],.135,.135,pants);block([knee,side,kz],[0,side,hip+.035],.154,.148,pants);block([foot+.035+.05*sin(pitch),side,heel-.069],[foot+.035-.05*sin(pitch),side,heel+.03],.229,.145,hair);
  const swing=Math.tanh(u*3.9)*.91,hand=reader||seat?.235:-swing*.199+.038;const elbow=reader||seat?.044:-swing*.092;const sy=sign*.239;
  block([elbow,sy,hip+.25],[0,sy,hip+.549],.142,.13,palette);block([hand,sy,hip+(reader?.377:seat?.134:.036)],[elbow,sy,hip+.275],.117,.119,palette);
 }
 block([0,0,hip-.082],[.016,0,hip+.579],.313,.389,palette);
 const nod=(reader||seat?.087:.018)+.018*sin(t*1.3+hue);block([nod,0,hip+.556],[nod,0,hip+.855],.286,.288,skin);block([nod-.038,0,hip+.73],[nod-.038,0,hip+.915],.32,.322,hair);
 if(reader||seat)block([.3,0,hip+(seat?.14:.34)],[.324,0,hip+(seat?.18:.41)],.19,.344,['#bd9464','#855638','#f3daac']);
 faces.sort((a,b)=>b[2]-a[2]);tile.lineWidth=.52;tile.lineJoin='round';for(const [q,color] of faces){tile.fillStyle=tile.strokeStyle=color;tile.beginPath();for(let p of q)tile.lineTo(p[0],p[1]);tile.closePath();tile.fill();tile.stroke()}
 const pix=tile.getImageData(0,0,96,100),p=pix.data;
 for(let j=0;j<100;j++){
  const z=zz-Math.min(surfaceZ,Math.max(0,(yy-oy-j)/29))*.5-.23;const index=(oy+j)*1920+ox;
  for(let i=0;i<96;i++){const k=(j*96+i)*4+3;if(p[k]&&depth[index+i]<(z-182)*4)p[k]=0}
 }
 tile.putImageData(pix,0,0);people.globalAlpha=alpha;people.drawImage(tile.canvas,ox,oy-100);
}
// Distances in metres. The integral of a smooth speed ramp avoids position or acceleration jumps.
function excursion(x,y,X,Y,duration,rest,look1,look2,shift,hue,scale,period=2*(duration+rest)){
 const a=Math.atan2(Y-y,X-x);
 return {period,shift,hue,scale,legs:[{x,y,X,Y,start:0,end:duration,a,look:look1},{x:X,y:Y,X:x,Y:y,start:duration+rest,end:2*duration+rest,a:a+PI,look:look2}]};
}
const tracks=[
 excursion(-15.7,-5.49,3.53,-5.49,18,4,1.75,1.35,11.1,2,1.015),
 excursion(-15.7,-6.32,3.53,-6.32,18,4,1.67,1.48,11.04,1,.935),
 excursion(18.53,-4.49,8.5,-4.49,9.8,4.5,1.72,1.51,15.3,0,.95),
 excursion(-7.5,20.43,12.5,20.43,18.6,4.1,1.48,1.68,4.8,2,1.03),
 excursion(-18.65,-1.93,-11.42,-1.93,7.9,3.7,1.05,1.96,5,4,1),
 {period:39,shift:4.4,hue:2,scale:.99,passenger:true,legs:[
 {x:-6.75,y:-7.03,X:-6.75,Y:-10.81,start:6.65,end:10.59,a:-PI/2,look:-PI/2},
 {x:-19.3,y:-7.03,X:-6.75,Y:-7.03,start:24.4,end:36.55,a:0,look:-1.87}]}
];
const turn=(a,b,u)=>a+Math.atan2(sin(b-a),cos(b-a))*smooth(u);
function sample(track,t){
 const {period,shift,hue,scale,legs,passenger}=track,now=(t+shift)%period;
 if(passenger&&now>=10.59&&now<24.4)return null;
 const index=now<legs[0].start?1:now<legs[1].start?0:1;
 const {x,y,X,Y,start,end,a,look}=legs[index],next=legs[1-index],duration=end-start;
 const elapsed=now-start+(now<start?period:0),gap=next.start+(index?period:0)-end;
 const L=Math.hypot(X-x,Y-y),ramp=Math.min(1.24,duration*.27),cruise=L/(duration-ramp);
 const integral=u=>{const f=clamp(u/ramp);return ramp*f*f*f*(1-.5*f)};
 const dist=s=>s<ramp?cruise*integral(s):s>duration-ramp?L-cruise*integral(duration-s):cruise*(s-ramp*.5);
 const d=dist(elapsed),speed=cruise*smooth(elapsed/ramp)*smooth((duration-elapsed)/ramp);
 const steps=Math.round(duration/(.545*scale)),interval=duration/steps;
 // Each foot alternates a planted interval with a swing to a fixed world target.
 const feet=[0,1].map(side=>{
  const n=2*Math.floor((elapsed/interval-side)/2)+side;
  const f=clamp((elapsed/interval-n-.06)/.88);
  const from=dist((n-.5)*interval),to=dist((n+1.5)*interval);
  const travel=to-from;
  return {u:(from+travel*smooth(f)-d)/scale,lift:.104*sin(PI*f)**2*clamp(travel/scale),pitch:-.21*sin(tau*f)*clamp(travel/scale)};
 });
 const wait=elapsed-duration;
 let heading=turn(a,look,(wait+.29)/1.19);
 if(wait>gap-1.18)heading=turn(look,next.a,(wait-gap+1.18)/1.18);
 const turnLift=wait>0?Math.max(0,sin(PI*clamp(wait/.93)),sin(PI*clamp((wait-gap+1.18)/1.18))):0;
 if(turnLift>0)feet[wait<1?0:1].lift+=turnLift*.037;
 const alpha=passenger?(index===0?1-smooth((elapsed-3.45)/.48):smooth(elapsed/1.6)):1;
 return {x:x+(X-x)*d/L,y:y+(Y-y)*d/L,a:heading,hue,scale,alpha,phase:PI*Math.min(steps,elapsed/interval),speed,feet};
}
function crowd(t){return [
 {x:-10.2,y:-.64,a:1.51+.12*sin(.43*t),hue:0,mode:'read'},
 {x:2.74,y:-2.81,a:-1.57,hue:4,scale:.98,mode:'seat'},
 {x:13.23,y:-3.58,a:1.35+.20*sin(.5*t),hue:3,scale:.97},
 ...tracks.map(tr=>sample(tr,t)).filter(Boolean)];}
function walk(t){people.clearRect(0,0,1920,860);const actors=crowd(t);
 for(const p of actors)p.d=project(p.x,p.y,0)[2];
 actors.sort((a,b)=>b.d-a.d);for(const person of actors)drawPerson(person,t);people.globalAlpha=1;
}

// A slow current, short wave crests and fragmented amber reflections, clipped to the model's river.
const waves=surface(960,190),field=waves.createImageData(960,190),pixels=field.data;
const bands=Array.from({length:190},(_,j)=>Array.from({length:960},(_,i)=>sin(.068*i+.17*j)));
function river(t){
 for(let y=0;y<190;y++){
  const drift=6*sin(.145*y+t*.74)+3*sin(.23*y-t*1.31),a=.35*y+.99*t+drift*.11,b=.22*y-.78*t;
  for(let x=0;x<960;x++){
   if((x>112&&x<329)||(x>671&&x<844)||y>183)continue;
   const w=sin(a-.082*x+.42*sin(.043*x-t))+sin(b-.05*x+drift*.07)*.74+.38*bands[y][(x+Math.floor(t*5))%960];const k=4*(960*y+x);
   pixels[k]=17+w*5;pixels[k+1]=58+w*10;pixels[k+2]=89+w*13;pixels[k+3]=139;
  }
 }
 waves.putImageData(field,0,0);water.clearRect(0,0,1920,380);water.drawImage(waves.canvas,0,0,1920,380);
 for(let i=0;i<222;i++){
  const y=(i*41.31)%302,x=645+(i*19.3+t*(4+2*sin(i)))%684,f=sin(i*57.1+t*1.22),w=6+16*(.5+.5*f);water.fillStyle=`rgba(145,191,213,${.062+.054*f})`;water.fillRect(x,y+sin(i+t)*2,w,1.4);
 }
 for(const [x,y,len] of [[796,176,98],[955,207,135],[1119,249,131],[1282,296,128],[1798,261,89]]){
  halo(water,x,y-len*.29,28,len*.72,'246,165,84',.13);
  for(let i=0;i<37;i++){
   const p=i/37,phase=t*1.75+i*2.39+x,dx=(4+9*p)*sin(.41*i+t*1.5)+sin(phase)*5,dy=p*len+2*sin(t*1.34+i*.34),w=(6+19*(.5+.5*sin(phase)))*(1-p*.57);
   water.fillStyle=`rgba(255,188,106,${(.48+.32*cos(phase*.93))*(1-p)**.75})`;water.fillRect(x+dx-w*.5,y-dy,w,1.5+sin(phase)*.52);
  }
 }
 water.globalCompositeOperation='destination-in';water.drawImage(cache.get(m.water),0,0);water.globalCompositeOperation='source-over';
}

function ambient(t){river(t);
 windows.forEach((w,i)=>{const p=(t+47-offsets[i])%47;w.style.opacity=(smooth(p/.85)*(1-smooth((p-10-i*1.13)/1.6))*.89).toFixed(3)});
 air.clearRect(0,0,85,90);let a=(t+17)%31;if(a<5.2){const x=39+Math.cos(a*3.6)*15+Math.sin(a*5.1)*4,y=39+Math.sin(a*4.8)*10;air.globalAlpha=smooth(a)*(1-smooth(a-4.2));halo(air,x,y,3.3,2.8,'255,214,163',.6);air.fillStyle='#ffe3ab';air.fillRect(x,y,1.5+.7*Math.cos(a*37),1.1)}
}
const button=document.createElement('button');button.id='playback';button.type='button';document.body.append(button);
let paused=quiet.matches,time=0,last=0,lastAmbient=-1,raf=0;
function tick(now){raf=requestAnimationFrame(tick);if(now-last<1000/32-1)return;if(last)time+=Math.min(.1,(now-last)/1000);last=now;const b=(time+4.4)%39,c=(time+1.7)%24;if(b<21.5||c<9.2)drawTraffic(time);walk(time);if(time-lastAmbient>.064){ambient(time);lastAmbient=time}}
function sync(){cancelAnimationFrame(raf);last=0;button.title=paused?'播放街景':'暂停街景';button.setAttribute('aria-label',button.title);button.classList.toggle('off',paused);if(!paused&&!document.hidden)raf=requestAnimationFrame(tick)}
button.addEventListener('click',()=>{paused=!paused;sync()});quiet.addEventListener('change',()=>{paused=quiet.matches;sync()});document.addEventListener('visibilitychange',sync);drawTraffic(0);walk(0);ambient(0);sync();
})().catch(e=>console.error('街景动画加载失败',e));

;(()=>{
'use strict';
const {poems,qr,photos}=window.TOWN.keepsakes;
const list=[['长椅上的诗集','读一首诗',1003,723,75,52],['邮局门前','给清川写信',521,531,48,59],['街角报刊架','半梦游记',870,604,57,59],['树下棋桌','解一道死活题',628,630,75,49],['二楼阳台','拨一根弦',515,395,41,69],['清川站牌','人生专线',573,707,54,57],['美术馆外墙','旧首页影像',1340,743,128,105]];
const style=document.createElement('style');style.textContent=`
#seal,.found,#leaves button,#leaves a{font:inherit;cursor:pointer;color:inherit;-webkit-tap-highlight-color:transparent}
#seal{position:fixed;right:max(19px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));width:41px;height:41px;background:#842e21c9;color:#fff1d9;border:1px solid #ffd6a57a;border-radius:6px 3px 6px 3px;box-shadow:inset 0 0 0 3px #842e21aa,inset 0 0 0 4px #ffe5bf66;letter-spacing:.05em;font:16px SimSun,serif;padding:0;z-index:3}
.found{position:absolute;z-index:4;transform:translate(-50%,-50%);padding:0;border:0;background:transparent;min-width:25px;min-height:26px;touch-action:pan-x;border-radius:48%}
.found:focus-visible,#seal:focus-visible{outline:1px solid #fff4cc;outline-offset:4px}
.found:after{content:attr(aria-label);display:none;position:absolute;left:50%;transform:translateX(-50%);bottom:100%;color:#fff3d6;font-size:13px;letter-spacing:.12em;white-space:nowrap;padding:5px 10px;background:#091421d9;border-radius:4px;pointer-events:none}
@media(hover:hover){.found:hover{background:radial-gradient(#ffcf7d33,transparent 73%);box-shadow:0 0 24px #ffdb931f}.found:hover:after{display:block}#seal:hover{background:#a63e30}}
@media(max-width:650px){#seal{bottom:auto;top:max(8px,env(safe-area-inset-top));right:9px;width:37px;height:37px;font-size:14px}.found{min-width:36px;min-height:38px}}
#leaves{color-scheme:light;width:min(420px,calc(100vw - 32px));max-height:85dvh;overflow:auto;overscroll-behavior:contain;border:0;padding:0;color:#312e28;background:linear-gradient(110deg,#fff9e9,#f5efdf);border-radius:4px 13px 4px 5px;box-shadow:0 28px 85px #01070f80;font:16px/1.9 'Songti SC',STZhongsong,SimSun,serif}
#leaves::backdrop{background:#040d19a1;backdrop-filter:blur(3px)}
#leaves header{position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;pointer-events:auto;padding:10px 16px 8px 26px;background:#fbf5e6;color:#815739;text-shadow:none;letter-spacing:.16em;font-size:12px;border-bottom:1px solid #ac886d34}
#leaves button,#leaves a{background:none;border:none;color:#84432e;padding:6px 0;text-decoration:none;display:inline-block}
#leaves :is(button,a):focus-visible{outline:2px solid #963e27;outline-offset:1px}#leaves :is(button,a):hover{color:#bd4a28}
#leaves .close{width:36px;height:36px;font:23px/1 sans-serif}#leaves section{padding:20px clamp(18px,5vw,32px) 10px}#leaves h2{margin:0 0 9px;font-size:23px;line-height:1.55;font-weight:500;letter-spacing:.06em}#leaves p{white-space:pre-wrap;margin:10px 0 16px;overflow-wrap:anywhere}#leaves small{font:12px/1.8 system-ui;color:#735f4a;letter-spacing:.08em}#leaves footer{display:flex;align-items:center;justify-content:space-between;margin:0 26px;padding:10px 0 16px;border-top:1px solid #ac886d54;font-size:14px}#leaves img{display:block;width:100%;height:auto;margin:12px auto}#leaves .qr{width:min(212px,85%)}#leaves .row{display:flex;justify-content:space-between;align-items:center;width:100%;border-bottom:1px dotted #bd99775e;text-align:left;padding:9px 0}#leaves .row:last-child{border:none}
#leaves.journey{font-family:system-ui,'PingFang SC','Microsoft YaHei',sans-serif;width:min(524px,calc(100vw - 28px))}
#leaves.journey header{inset:0 0 auto;padding:14px 16px 12px 26px;color:#234d45;font-size:20px;font-weight:600;letter-spacing:.14em}
#leaves.journey section{padding:12px clamp(18px,5vw,26px)}
#leaves .route{list-style:none;margin:0;padding:0}
#leaves .route li{position:relative;padding:9px 0 10px 28px;font-size:15px;line-height:1.65;color:#524b41}
#leaves .route li::before,#leaves .route li::after{content:'';position:absolute;left:8px;transform:translateX(-50%);background:#38685c}
#leaves .route li::before{width:2px;top:0;bottom:0}
#leaves .route li:first-child::before{top:21px}#leaves .route li:last-child::before{height:21px}
#leaves .route li::after{top:21px;transform:translate(-50%,-50%);width:7px;height:7px;border:2px solid #38685c;border-radius:50%;background:#fbf5e6}
#leaves .station{display:flex;align-items:baseline;line-height:24px;gap:3px;margin-bottom:3px;color:#647368;font-size:14px;letter-spacing:.08em}
#leaves .station strong{font-size:17px;font-weight:600;color:#234d45}
#leaves .verse span{display:inline-block;max-width:100%}
#leaves .route [aria-current]::after{background:#ac402c;border-color:#fbf5e6;box-shadow:0 0 0 2px #ac402c;width:9px;height:9px}
#leaves .route [aria-current] strong{color:#9c3423}
@media(max-width:420px){#leaves .route li{font-size:14px;padding-left:23px}#leaves .station{font-size:13px}#leaves .station strong{font-size:16px}}
#leaves .board{display:grid;grid-template-columns:repeat(7,1fr);aspect-ratio:1;background:#e1b679;padding:9px;box-shadow:inset 0 0 30px #974f2821;border-radius:4px;margin:10px auto;max-width:278px}#leaves .board button{display:grid;place-items:center;background:linear-gradient(#694323,#694323) center/1px 100% no-repeat,linear-gradient(#694323,#694323) center/100% 1px no-repeat;padding:0}#leaves .board button::after{content:'';width:84%;aspect-ratio:1;border-radius:50%}#leaves .board .black:after{background:radial-gradient(circle at 34% 23%,#54504c,#141719 62%)}#leaves .board .white:after{background:radial-gradient(circle at 34% 23%,white,#ebe5d7 58%,#bab3a6)}#leaves .board .last:after{box-shadow:inset 0 0 0 3px #b24732}#leaves .board .empty:hover:after{background:#33292144}#leaves .string{display:flex;width:100%;align-items:center;gap:16px;height:39px;font:13px Georgia,serif}#leaves .string:after{content:'';height:var(--h);background:linear-gradient(90deg,#694634,#d6ab63,#694634);flex:1;border-radius:4px}#leaves .string:active:after{transform:translateY(3px)}
#leaves .branches,#leaves .goNote,#leaves .board{font:14px/1.6 system-ui,"Microsoft YaHei",sans-serif}
#leaves .branches{display:flex;align-items:center;justify-content:space-between;margin:9px auto 0;color:#67523b}
#leaves .branches button{width:13%;padding:6px 0;border-bottom:2px solid transparent}
#leaves .branches [aria-pressed=true]{border-color:#99492e;font-weight:bold}
#leaves .goNote{min-height:3.2em;margin:6px 0 2px}#leaves footer button:disabled{opacity:.45;cursor:default}
#leaves .board{box-sizing:border-box;grid-template-rows:repeat(7,1fr);width:100%;max-width:320px;padding:16px 8px 8px 16px}
#leaves .board button{position:relative;min-width:0;min-height:0;cursor:default}#leaves .board .empty{cursor:pointer}
#leaves .board .guide:after,#leaves .board .eye:after{box-shadow:inset 0 0 0 2px #a63624;width:58%}#leaves .board .eye:after{box-shadow:inset 0 0 0 2px #1b6154}
#leaves .board span{position:absolute;color:#694323;font:11px/1 system-ui;pointer-events:none}#leaves .board .col{top:-13px}#leaves .board .rank{left:-12px}
`;document.head.append(style);
function el(parent,tag,text='',cls=''){const e=document.createElement(tag);e.className=cls;e.textContent=text;parent.append(e);return e}
function btn(p,name,fn,c=''){const b=el(p,'button',name,c);b.type='button';b.onclick=fn;return b}
const seal=btn(document.body,'拾遗',()=>open(-1));seal.id='seal';seal.setAttribute('aria-label','拾遗 · 街巷里的七件小事');
const dlg=el(document.body,'dialog');dlg.id='leaves';dlg.setAttribute('aria-labelledby','places');const head=el(dlg,'header'),label=el(head,'span');label.id='places';const close=btn(head,'×',()=>dlg.close(),'close');close.setAttribute('aria-label','关闭');const body=el(dlg,'section'),foot=el(dlg,'footer');
const title=text=>el(body,'h2',text),note=text=>el(body,'small',text),para=text=>el(body,'p',text),link=(text,url)=>{const a=el(foot,'a',text);a.href=url;return a};
let audio,poem=-1,photo=0;
function nextPoem(){poem=(poem+1+Math.floor(Math.random()*(poems.length-1)))%poems.length;open(0,true)}
function play(f){audio??=new AudioContext();audio.resume();const now=audio.currentTime;for(const [ratio,gain] of [[1,.115],[2.001,.044],[3,.021],[4.003,.009]]){const o=audio.createOscillator(),v=audio.createGain();o.frequency.value=f*ratio;v.gain.setValueAtTime(.0001,now);v.gain.exponentialRampToValueAtTime(gain,now+.008);v.gain.exponentialRampToValueAtTime(.0001,now+2.9/Math.sqrt(ratio));o.connect(v).connect(audio.destination);o.start();o.stop(now+3)}}
// A sealed local position. White's enclosing string has no outside liberties.
function lifeDeath(points=[17,23,24,25,30,31]){
 const around=Array.from({length:49},(_,k)=>[k-7,k+7,k-1,k+1].filter(j=>j>=0&&j<49&&Math.abs(k%7-j%7)<=1));
 const start=Array.from({length:49},(_,k)=>{const x=k%7,y=Math.floor(k/7);return points.includes(k)||[0,6,42,48].includes(k)?0:x*y===0||x===6||y===6?1:2});
 function group(board,k){const stones=new Set([k]),air=new Set();for(const p of stones)for(const q of around[p]){if(!board[q])air.add(q);else if(board[q]===board[k])stones.add(q)}return {stones,air}}
 function move(board,k,side){if(k===-1)return board;if(board[k]||!points.includes(k))return null;const b=board.slice();b[k]=side;
  for(const q of around[k])if(b[q]===3-side){const g=group(b,q);if(!g.air.size)for(const j of g.stones)b[j]=0}
  return group(b,k).air.size?b:null;
 }
 function eyes(b){const wall=group(b,8).stones;return points.filter(k=>!b[k]&&around[k].every(q=>wall.has(q)))}
 const cache=new Map();
 // Black minimizes moves to capture, White maximizes resistance. Infinity = alive.
 function value(b,side){if(!b[8])return 0;const key=side+':'+b.join('');if(cache.has(key))return cache.get(key);
  let v=Infinity;if(eyes(b).length<2){const a=choices(b,side);if(a.length)v=a[0].score}
  cache.set(key,v);return v;
 }
 function choices(b,side){const a=[];for(const k of side===1?points:[...points,-1]){const next=move(b,k,side);if(next)a.push({k,next,score:1+value(next,3-side)})}
 return a.sort((x,y)=>(side===1?1:-1)*(x.score-y.score));}
 function reply(b,opening){
  const all=choices(b,2),local=all.filter(m=>m.k!==-1),alive=all.filter(m=>!isFinite(m.score));
  // Prefer a concrete refutation; once lost, resist locally rather than playing elsewhere.
  if(alive.length)return alive.sort((a,z)=>eyes(z.next).length-eyes(a.next).length||Number(z.k===24)-Number(a.k===24))[0];
  return local.find(m=>m.k===opening)||local[0]||all[0];
 }
 return {start,points,choices,value,eyes,group,move,reply};
}

function puzzle(){
 const game=lifeDeath(),lines=[23,31,17,25,30],history=[];
 let line=0,b=game.start,last=-1,done=false,pending=false,failed=false,serial=0;
 const coord=k=>'ABCDEFG'[k%7]+(7-Math.floor(k/7));
 title('黑先杀白');note('局部死活 · 外围已封，请在白棋眼位内落子。');
 const bar=el(body,'div','','branches');el(bar,'span','白棋应法');
 const tabs=lines.map((_,j)=>btn(bar,'一二三四五'[j],()=>reset(j)));
 const grid=el(body,'div','','board'),cells=Array.from({length:49},(_,k)=>btn(grid,'',()=>playAt(k)));
 for(let i=0;i<7;i++){el(cells[i],'span','ABCDEFG'[i],'col');el(cells[i*7],'span',String(7-i),'rank')}
 const status=para('');status.setAttribute('role','status');status.className='goNote';
 const undo=btn(foot,'悔棋',()=>{if(!history.length)return;serial++;pending=done=false;({b,last,failed}=history.pop());draw('已退回一回合，黑棋先行。')});
 const hint=btn(foot,'提示',()=>{
  if(done||pending)return;
  if(failed){status.textContent='白棋已有活路。悔棋回到失着前，别让白棋分出两个眼位。';return}
  const best=game.choices(b,1)[0];cells[best.k].classList.add('guide');status.textContent=`试试 ${coord(best.k)}。`+(history.length===0?'先占能同时影响四个方向的要点。':game.group(b,8).air.size===1?'收掉最后一口气。':'缩小眼位，别让白棋把两边分开。');
 });
 btn(foot,'重摆',()=>reset(line));
 function reset(j){serial++;line=j;history.length=0;b=game.start;last=-1;pending=done=failed=false;tabs.forEach((t,i)=>t.setAttribute('aria-pressed',i===j));draw('你执黑。选择不同应法，可从头试下五种变化。')}
 function draw(text){
  cells.forEach((c,k)=>{const playable=game.points.includes(k)&&!b[k]&&!done;
   c.className=(b[k]===1?'black':b[k]===2?'white':playable?'empty':'outside')+(k===last?' last':'');
   c.setAttribute('aria-label',coord(k)+' '+(b[k]===1?'黑子':b[k]===2?'白子':playable?'落子':'局外'));c.tabIndex=playable?0:-1;
  });undo.disabled=!history.length;hint.disabled=pending||done;status.textContent=text;
 }
 function playAt(k){
  if(done||pending||b[k])return;
  if(!game.points.includes(k)){status.textContent='外势固定，请在白棋围住的空点落子。';return}
  const next=game.move(b,k,1);if(!next){status.textContent='这里没有气，也提不到白子。请换一处。';return}
  history.push({b,last,failed});b=next;last=k;
  if(!b[8]){done=true;draw(`第 ${history.length*2-1} 手 · 白棋被提，黑胜。`+(failed?'':'换一种白棋应法再试试？'));return}
  pending=true;draw(`黑 ${coord(k)}，白棋应手中…`);const turn=++serial;
  setTimeout(()=>{
   if(turn!==serial||!grid.isConnected||!dlg.open)return;
   const r=game.reply(b,history.length===1?lines[line]:null);const taken=b.filter(v=>v===1).length-r.next.filter(v=>v===1).length;
   b=r.next;last=r.k;pending=false;failed=!isFinite(r.score);const eyes=game.eyes(b);
   const msg=(last<0?'白棋脱先':`白 ${coord(last)}`)+(taken?`，提掉 ${taken} 颗黑子`:'')+'。';
   if(eyes.length>=2||!game.choices(b,1).length){done=true;draw(msg+'白棋已活，黑棋失败。可悔棋重试。');for(const eye of eyes)cells[eye].classList.add('eye');return}
   draw(msg+(failed?'白棋已有做活的手段。可继续看变化，或悔棋。':taken?'黑子虽被提，白棋还没活。轮到你了。':'轮到黑棋。'));
  },360);
 }
 reset(0);
}

function open(i,again=false){
 body.replaceChildren();foot.replaceChildren();dlg.classList.toggle('journey',i===5);label.textContent=i<0?'清川':list[i][i===5?1:0];if(i>=0)btn(foot,'‹ 拾遗',()=>open(-1));
 if(i===-1){title('街巷里的七件小事');list.forEach(([place,name],n)=>{const row=btn(body,place,()=>open(n),'row');el(row,'small',name+'　›')});el(foot,'small','回到街上，也可以直接轻触这些物件。')}
 if(i===0){if(!again)poem=Math.floor(Math.random()*poems.length);const p=poems[poem];title(p.title);note('清川　·　'+p.createdAt.slice(0,10).replaceAll('-','.'));para(p.content);btn(foot,'再翻一首',nextPoem);link('原文 ↗','/literature/'+encodeURIComponent(p._id))}
 if(i===1){title('寄给清川');note('清川　·　半梦书局隔壁');const mail='hi@qingchuan.online';para(mail).style.userSelect='all';btn(body,'复制邮箱',async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(mail);b.textContent='已复制'}catch{const r=document.createRange();r.selectNodeContents(body.querySelector('p'));getSelection().removeAllRanges();getSelection().addRange(r);b.textContent='已选中，请手动复制'}});link('写封信 ↗','mailto:'+mail)}
 if(i===2){title('半梦游记');note('清川的微信公众号');const q=el(body,'img','','qr');q.alt='半梦游记公众号二维码';q.src=qr;para('微信扫一扫，或在公众号里搜索「半梦游记」。')}
 if(i===3)puzzle();
 if(i===4){title('阳台上的六根弦');note('喜民谣，弹吉他只为治疗五音不全。');para('轻触琴弦，听听它的声音。');[82.41,110,146.83,196,246.94,329.63].forEach((f,j)=>{const b=btn(body,['E₂','A₂','D₃','G₃','B₃','E₄'][j],()=>play(f),'string');b.style.setProperty('--h',`${3-j*.37}px`);b.setAttribute('aria-label',`弹奏第${6-j}弦`)})}
 if(i===5){
  const stops=[
   ['重庆·大足','白鹭立于卧榻，群山便紧闭如蚌，直到惊雷叩响一场大梦'],
   ['江西·黎川','山火、蛇潮，我赤脚的伙伴，可泥石流下了无痕迹'],
   ['河北·唐山','分不清尘灰和飞雪，钢铁尚有余温，可噩梦里的试卷终年未化'],
   ['河南·宝丰','县城藏起铁道下的针脚，将暗渠缝进一条北去的河'],
   ['陕西·西安','一口蒸馍，参谋皇帝事，白鹿原外乡音喧闹'],
   ['辽宁·沈阳','行道木架起双拐。西风推搡下，绊倒过一个春天'],
   ['上海·闵行','尚未发生的事物已经有迹可循，你我皆是未来的容器'],
   ['浙江·杭州','山水被反复装裱，宋人的月亮也有了适宜拍照的角度'],
   ['浙江·桐乡','江南如此稠密，四围古镇中一处清雅的留白']
  ];
  const route=el(body,'ol','','route');
  for(const [place,words] of stops){
   const stop=el(route,'li'),[province,city]=place.split('·');
   if(place==='浙江·桐乡')stop.setAttribute('aria-current','location');
   const station=el(stop,'div','','station');el(station,'span',province+'·');el(station,'strong',city);
   const verse=el(stop,'div','','verse');
   for(const part of words.match(/[^，。]+[，。]?/g))el(verse,'span',part);
  }
 }
 if(i===6){title(['水中树影','港口暮色'][photo]);note(`旧首页影像　0${photo+1} / 02`);const pic=el(body,'img');pic.alt=body.querySelector('h2').textContent;pic.src=photos[photo];btn(foot,'换一幅',()=>{photo=1-photo;open(6)})}
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0;close.focus({preventScroll:true});
}
dlg.addEventListener('click',e=>{if(e.target!==dlg)return;const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()});
list.forEach(([place,name,x,y,w,h],i)=>{const item=btn(document.getElementById('plane'),'',()=>open(i),'found');item.tabIndex=-1;item.setAttribute('aria-label',name);item.dataset.gift=i;Object.assign(item.style,{left:x/19.2+'%',top:y/10.8+'%',width:w/19.2+'%',height:h/10.8+'%'})});
})();

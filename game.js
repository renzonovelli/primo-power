const $=id=>document.getElementById(id),canvas=$('game'),gl=canvas.getContext('webgl2',{antialias:true,alpha:false});
if(!gl){$('loading').textContent='WebGL 2 no está disponible en este dispositivo.';throw Error('WebGL2 required')}
const vs=`#version 300 es
precision highp float;
in vec3 p;in vec3 n;in vec2 uv;uniform mat4 mvp,world;out vec3 norm;out vec2 tex;out vec3 wpos;
void main(){vec4 wp=world*vec4(p,1.);wpos=wp.xyz;norm=normalize(mat3(world)*n);tex=uv;gl_Position=mvp*vec4(p,1.);}`,fs=`#version 300 es
precision highp float;in vec3 norm;in vec2 tex;in vec3 wpos;uniform sampler2D base;uniform vec4 tint;uniform int mode;out vec4 outColor;
void main(){if(mode==1){float d=length(tex*2.-1.);outColor=vec4(0.07,0.08,0.09,(1.-smoothstep(.15,1.,d))*.30*tint.a);return;}
if(mode==4){
 float u=tex.x,v=tex.y;
 float sw=sin(6.283185*(v*5.8-u*2.0+.10*sin(u*18.849+v*10.)));
 float sw2=sin(6.283185*(v*11.5-u*3.0+.07*sin(u*25.133)));
 float stripe=smoothstep(.17,.75,sw);
 vec3 c=mix(vec3(.54,.19,.16),vec3(.96,.34,.21),stripe);
 c=mix(c,vec3(1.,.83,.61),.81*smoothstep(.72,.94,sw2));
 c*=.80+.20*max(0.,dot(normalize(norm),normalize(vec3(-.5,1.,.65))));
 outColor=vec4(c,tint.a);return;
 }
 vec3 c=mode==2||mode==5?tint.rgb:texture(base,tex).rgb*tint.rgb;float l=.70+.27*max(0.,dot(normalize(norm),normalize(vec3(-.5,1.,.65))))+.10*max(0.,dot(normalize(norm),normalize(vec3(.6,.6,-.7))));if(mode==3){vec2 g=abs(fract(wpos.xz+.5)-.5);float line=1.-smoothstep(.012,.045,min(g.x,g.y));c=mix(c,vec3(.46,.48,.50),.30*line);float edge=1.-smoothstep(.03,.09,abs(max(abs(wpos.x),abs(wpos.z))-5.8));c=mix(c,vec3(.87,.89,.91),edge*.82);}outColor=vec4(c*l,tint.a);}`;
function shader(type,src){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
let prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,vs));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
const A={p:gl.getAttribLocation(prog,'p'),n:gl.getAttribLocation(prog,'n'),uv:gl.getAttribLocation(prog,'uv')},U=Object.fromEntries(['mvp','world','base','tint','mode'].map(k=>[k,gl.getUniformLocation(prog,k)]));
const identity=()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function mul(a,b,out=new Float32Array(16)){for(let c=0;c<4;c++)for(let r=0;r<4;r++)out[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return out}
function trs(t,q,s,out=identity()){let[x,y,z,w]=q,xx=x*x,yy=y*y,zz=z*z,xy=x*y,xz=x*z,yz=y*z,wx=w*x,wy=w*y,wz=w*z;out.set([(1-2*(yy+zz))*s[0],2*(xy+wz)*s[0],2*(xz-wy)*s[0],0,2*(xy-wz)*s[1],(1-2*(xx+zz))*s[1],2*(yz+wx)*s[1],0,2*(xz+wy)*s[2],2*(yz-wx)*s[2],(1-2*(xx+yy))*s[2],0,...t,1]);return out}
const norm=a=>{let l=Math.hypot(...a)||1;return a.map(x=>x/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function view(eye,look){let z=norm(eye.map((v,i)=>v-look[i])),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function perspective(fov,aspect,near,far){let f=1/Math.tan(fov/2);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0])}
function mix(a,b,f){return a.map((x,i)=>x+(b[i]-x)*f)}
function qmix(a,b,f){let d=dot(a,b);return norm(mix(a,d<0?b.map(x=>-x):b,f))}
function buffer(data,target=gl.ARRAY_BUFFER,usage=gl.STATIC_DRAW){let b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,data,usage);return b}
function geom(pos,nor,uv,idx,dynamic=false){return {p:buffer(pos,gl.ARRAY_BUFFER,dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW),n:buffer(nor,gl.ARRAY_BUFFER,dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW),uv:buffer(uv),idx:buffer(idx,gl.ELEMENT_ARRAY_BUFFER),count:idx.length}}
function plane(size){let h=size/2;return geom(new Float32Array([-h,0,-h,h,0,-h,h,0,h,-h,0,h]),new Float32Array([0,1,0,0,1,0,0,1,0,0,1,0]),new Float32Array([0,0,1,0,1,1,0,1]),new Uint16Array([0,2,1,0,3,2]))}
const floor=plane(60),shadow=plane(1);
// Thin segmented rings make power effects legible without obscuring the characters.
function ringGeom(radius,thickness,segments=64,start=0,angle=2*Math.PI){
 let p=[],n=[],uv=[],idx=[];for(let i=0;i<=segments;i++){let a=start+angle*i/segments;for(let r of [radius-thickness/2,radius+thickness/2]){p.push(Math.cos(a)*r,0,Math.sin(a)*r);n.push(0,1,0);uv.push(0,0)}if(i<segments){let j=i*2;idx.push(j,j+1,j+2,j+2,j+1,j+3)}}
 return geom(new Float32Array(p),new Float32Array(n),new Float32Array(uv),new Uint16Array(idx))
}
const fxRing=ringGeom(1,.06),fxArc=ringGeom(1,.085,32,0,Math.PI*1.15);
// A solid, irregular, top-heavy silhouette: not a stack of horizontal rings.
function lathe(profile,segments=64){
 let p=[],n=[],uv=[],idx=[];
 for(let i=0;i<profile.length;i++){
  let [y,rad]=profile[i],v=i/(profile.length-1);
  let [y0,r0]=profile[Math.max(0,i-1)],[y1,r1]=profile[Math.min(profile.length-1,i+1)];
  for(let j=0;j<=segments;j++){
   let u=j/segments,a=u*Math.PI*2,wave=1+.085*Math.sin(a*3+v*8)+.035*Math.sin(a*7-v*8),rr=rad*wave;
   p.push(Math.cos(a)*rr,y,Math.sin(a)*rr);
   let nn=norm([Math.cos(a),-(r1-r0)/Math.max(.001,y1-y0),Math.sin(a)]);n.push(...nn);uv.push(u,v);
   if(i+1<profile.length&&j<segments){let k=i*(segments+1)+j;idx.push(k,k+1,k+segments+1,k+1,k+segments+2,k+segments+1)}
  }
 }
 return geom(new Float32Array(p),new Float32Array(n),new Float32Array(uv),new Uint16Array(idx))
}
const vortex=lathe([[.01,.015],[.055,.16],[.15,.23],[.27,.33],[.42,.42],[.58,.51],[.75,.65],[.91,.73],[1.05,.78],[1.16,.84],[1.26,.77],[1.32,.64],[1.35,.51],[1.37,.26],[1.38,.015]]);
function spiralRibbon(){
 let p=[],n=[],uv=[],idx=[],steps=124;
 for(let i=0;i<=steps;i++){
   let t=i/steps,a=t*4.7*Math.PI,r=.12+.79*t;
   let width=.12*Math.pow(Math.sin(Math.PI*t),.55);
   for(let sign of [-1,1]){p.push(Math.cos(a)*r,.05+1.30*t+sign*width,Math.sin(a)*r);n.push(Math.cos(a),.15,Math.sin(a));uv.push(t,sign*.5+.5)}
   if(i<steps){let k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}
 }
 return geom(new Float32Array(p),new Float32Array(n),new Float32Array(uv),new Uint16Array(idx));
}
const windRibbon=spiralRibbon();
const dustPuff=lathe([[-1,.005],[-.85,.48],[-.55,.84],[0,1],[.55,.84],[.85,.48],[1,.005]],14);
function drawDust(vp,x,y,z,r,a,alpha){
 draw(dustPuff,trs([x,y,z],spinQ(a),[r,r*.68,r]),vp,white,2,[.81,.76,.68,alpha]);
}
function axisQ(axis,a){let h=a/2;return [...axis.map(x=>x*Math.sin(h)),Math.cos(h)]}
function qmul(a,b){let [x,y,z,w]=a,[X,Y,Z,W]=b;return [w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z]}
function spinQ(a){return [0,Math.sin(a/2),0,Math.cos(a/2)]}
function effectDraw(vp,shape,x,y,z,r,a,col,alpha){
 draw(shape,trs([x,y,z],spinQ(a),[r,1,r]),vp,white,2,[...col,alpha]);
}
let white=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,white);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
function draw(g,world,vp,texture,mode,tint){gl.uniformMatrix4fv(U.mvp,false,mul(vp,world));gl.uniformMatrix4fv(U.world,false,world);gl.uniform4fv(U.tint,tint);gl.uniform1i(U.mode,mode);gl.bindTexture(gl.TEXTURE_2D,texture||white);for(let k of ['p','n','uv']){gl.bindBuffer(gl.ARRAY_BUFFER,g[k]);gl.enableVertexAttribArray(A[k]);gl.vertexAttribPointer(A[k],k==='uv'?2:3,gl.FLOAT,false,0,0)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.idx);gl.drawElements(gl.TRIANGLES,g.count,gl.UNSIGNED_SHORT,0)}
async function load(name){let res=await fetch('models/'+(name==='CPU'?'Mateo':name)+'.glb');if(!res.ok)throw Error(name+' '+res.status);let b=await res.arrayBuffer(),dv=new DataView(b),len=dv.getUint32(12,true),j=JSON.parse(new TextDecoder().decode(new Uint8Array(b,20,len))),bin=20+len+8;function read(i){let a=j.accessors[i],v=j.bufferViews[a.bufferView],ctor={5126:Float32Array,5123:Uint16Array,5121:Uint8Array}[a.componentType],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type];return new ctor(b,bin+(v.byteOffset||0)+(a.byteOffset||0),a.count*n)}
let prim=j.meshes[0].primitives[0],at=prim.attributes,P=read(at.POSITION),N=read(at.NORMAL),uv=read(at.TEXCOORD_0),J=read(at.JOINTS_0),W=read(at.WEIGHTS_0),index=read(prim.indices),skin=j.skins[0],ib=read(skin.inverseBindMatrices),outP=new Float32Array(P.length),outN=new Float32Array(N.length),g=geom(P,N,uv,index,true),nodes=j.nodes.map(v=>({name:v.name||"",t:v.translation||[0,0,0],q:v.rotation||[0,0,0,1],s:v.scale||[1,1,1],kids:v.children||[],m:identity(),local:identity()})),parents=nodes.map(()=>-1);nodes.forEach((n,i)=>n.kids.forEach(k=>parents[k]=i));let clips={};for(let a of j.animations){let tracks=a.channels.map(c=>{let sa=a.samplers[c.sampler],times=read(sa.input),values=read(sa.output);return {node:c.target.node,path:c.target.path,times,values,stride:c.target.path==='rotation'?4:3}});clips[a.name]={tracks,duration:Math.max(...tracks.map(t=>t.times[t.times.length-1]))}}
let iv=j.bufferViews[j.images[0].bufferView],blob=new Blob([b.slice(bin+(iv.byteOffset||0),bin+(iv.byteOffset||0)+iv.byteLength)],{type:j.images[0].mimeType}),bitmap=await createImageBitmap(blob),texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);bitmap.close();let bone=skin.joints.map(()=>identity());let order=[];function traverse(i){order.push(i);nodes[i].kids.forEach(traverse)}nodes.forEach((_,i)=>{if(parents[i]===-1)traverse(i)});
// Retain the original textured head from the bind-pose mesh for the tornado form.
let headGeom=null;
if(name==='Luca'){
 let selected=[];
 for(let i=0;i<index.length;i+=3){
   let a=index[i],b=index[i+1],c=index[i+2];
   if(Math.min(P[a*3+1],P[b*3+1],P[c*3+1])>=.565)selected.push(a,b,c);
 }
 headGeom=geom(P,N,uv,new Uint16Array(selected));
}
return {name,nodes,parents,order,clips,g,texture,P,N,J,W,ib,bone,skin,outP,outN,headGeom}}
function sample(track,t){let ts=track.times,v=track.values,n=track.stride,l=0,h=ts.length-1;if(t<=ts[0])return Array.from(v.subarray(0,n));if(t>=ts[h])return Array.from(v.subarray(h*n,h*n+n));while(h-l>1){let m=(h+l)>>1;if(ts[m]<=t)l=m;else h=m}let f=(t-ts[l])/(ts[h]-ts[l]),a=Array.from(v.subarray(l*n,l*n+n)),b=Array.from(v.subarray(h*n,h*n+n));return n===4?qmix(a,b,f):mix(a,b,f)}
function pose(model,clip,time){let p=model.nodes.map(n=>({t:n.t,q:n.q,s:n.s}));let c=model.clips[clip];if(!c)return p;let t=clip==='jump'?Math.min(time,c.duration):time%c.duration;for(let tr of c.tracks){let prop={translation:'t',rotation:'q',scale:'s'}[tr.path];p[tr.node][prop]=sample(tr,t)}return p}
function aimBone(q,parent,dir){
 let t=norm([parent[0]*dir[0]+parent[1]*dir[1]+parent[2]*dir[2],parent[4]*dir[0]+parent[5]*dir[1]+parent[6]*dir[2],parent[8]*dir[0]+parent[9]*dir[1]+parent[10]*dir[2]]);
 let m=trs([0,0,0],q,[1,1,1]),from=norm([m[4],m[5],m[6]]),d=dot(from,t),axis=cross(from,t);
 if(d<-.999){axis=norm(cross(from,Math.abs(from[0])<.9?[1,0,0]:[0,1,0]));d=-.999}
 return qmul(norm([...axis,1+d]),q)
}
function nodePosition(parent,t){return [parent[0]*t[0]+parent[4]*t[1]+parent[8]*t[2]+parent[12],parent[1]*t[0]+parent[5]*t[1]+parent[9]*t[2]+parent[13],parent[2]*t[0]+parent[6]*t[1]+parent[10]*t[2]+parent[14]]}
function armIK(shoulder,wrist,l1,l2,side){
 let delta=wrist.map((v,i)=>v-shoulder[i]),distance=Math.hypot(...delta)||.001,dir=norm(delta),d=Math.min(distance,l1+l2-.0005);
 let bend=[side*.8,-.7,-.10],parallel=dot(bend,dir);bend=norm(bend.map((v,i)=>v-parallel*dir[i]));
 let along=(l1*l1-l2*l2+d*d)/(2*d),out=Math.sqrt(Math.max(0,l1*l1-along*along));
 let elbow=shoulder.map((v,i)=>v+dir[i]*along+bend[i]*out);
 let end=shoulder.map((v,i)=>v+dir[i]*d);
 return {elbow,end}
}
function skin(model,clip,t,prev,pt,blend,powerAmount=0,action=null){let a=pose(model,clip,t);if(prev&&blend<1){let b=pose(model,prev,pt);a=a.map((v,i)=>({t:mix(b[i].t,v.t,blend),q:qmix(b[i].q,v.q,blend),s:mix(b[i].s,v.s,blend)}))}
let goals={};
let actualStretch=action?.stretch||0;
if(actualStretch&&action?.target){
 const reach=Math.hypot(action.target[0],action.target[2]);
 const upper=model.nodes.find(n=>n.name==='L_Forearm'),lower=model.nodes.find(n=>n.name==='L_Hand');
 const len=Math.hypot(...upper.t)+Math.hypot(...lower.t);
 actualStretch=Math.max(actualStretch,Math.max(0,reach/Math.max(.01,len)-1)*1.03*(action.amount||1));
}

// Authored combat curves: windup, held anticipation, fast contact, follow-through.
for(let i of model.order){let n=model.nodes[i],p=a[i];
 if(action){
  let nm=n.name,side=nm.startsWith('L_')?1:-1,kind=action.kind,phase=action.phase||0,weight=action.amount??1;
  let burst=kind==='burst',ready=kind==='ready',wind=kind==='wind',guard=kind==='block',grip=kind==='grab'||kind==='hold'||kind==='throw',react=kind==='stun'||kind==='caught'||kind==='air',strike=kind==='hit'||wind;
  if(/^(Spine01|Spine02|Waist)$/.test(nm)){
    // Body counter-rotation adds weight rather than swinging just one arm.
    let twist=(wind?-.20:kind==='hit'?(action.finisher?.40:.28):kind==='throw'?.42:react?-.10:ready?.10:0)*(action.side||-1)*weight;
    let lean=(wind?-.10:kind==='hit'?.14:guard?.10:react?-.15:0)*weight;
    p.q=qmul(p.q,qmul(axisQ([0,1,0],twist),axisQ([1,0,0],lean)));
  }
  if(/^[LR]_(Forearm$|Hand$|UpperarmTwist|ForearmTwist|ElbowShareBone)/.test(nm)&&action.stretch&& (burst||grip||side===(action.side||-1))){
   p.t=p.t.map(x=>x*(1+actualStretch));
  }
  if(/^[LR]_(Index|Mid|Ring|Pinky)[123]$/.test(nm)){
   let curl=kind==='hit'||wind||guard||ready?1:kind==='hold'?.65:kind==='grab'?.32:kind==='throw'?.18:0;
   if(curl){let angle=nm.endsWith('1')?.42:nm.endsWith('2')?.75:.48;p.q=qmix(p.q,qmul(n.q,axisQ([0,0,1],side*angle)),weight*curl*.7)}
  }
  if(/^[LR]_Thumb[123]$/.test(nm)&&(kind==='hit'||wind||guard||ready||kind==='hold'))p.q=qmix(p.q,qmul(n.q,axisQ([1,0,0],-.23)),weight*.55);
  if(/^[LR]_(Upperarm|Forearm|Hand)$/.test(nm)){
   let upper=nm.endsWith('Upperarm'),hand=nm.endsWith('Hand'),lead=action.both||side===(action.side||-1),support=(kind==='hit'||wind)&&!lead,eng=burst||ready||guard||grip||react||lead||support;
   if(eng){
    let angle=burst?Math.sin((action.phase||0)*Math.PI*3+side*.6)*1.25+side*.60:0;
    let dir=burst?[Math.sin(angle),.13+.27*Math.sin((action.phase||0)*Math.PI*4+side),Math.cos(angle)]:(ready||support)?(upper?[side*(model.name==='Mica'?.30:.44),model.name==='Mateo'?-.32:-.47,.60]:[-side*.18,model.name==='Luca'?.96:.82,.50]):guard?(upper?[side*.35,.13,.88]:[-side*.33,.90,.52]):
      react?(kind==='caught'?(upper?[side*.50,.35,.65]:[side*.10,.95,.45]):(upper?[side*.38,-.20,.55]:[-side*.18,.72,.60])):
      wind?(upper?[side*.67,.11,-.62]:[-side*.27,.65,.68]):
      grip?(kind==='throw'?(upper?[side*.28,.36,.92]:[-side*.13,.20,.98]):(upper?[side*.30,.13,.95]:[-side*.20,.08,1])):
      (upper?[side*.12,.08,1]:[0,.04,1]);
    let par=model.nodes[model.parents[i]].m;
    const arm=nm[0], contact=action.target&&(!wind&&!ready&&!guard&&!react&&!support);if(support)weight=.70;
    if(contact){
      if(upper){
        let shoulder=nodePosition(par,p.t),target=action.target.slice();
        if(grip)target[0]+=side*(action.gripWidth||.14);
        // Contact point is the wrist just before the knuckles, not the origin of the opponent.
        let l1=Math.hypot(...model.nodes.find(n=>n.name===arm+'_Forearm').t)*(1+actualStretch);
        let l2=Math.hypot(...model.nodes.find(n=>n.name===arm+'_Hand').t)*(1+actualStretch);
        let goal=armIK(shoulder,target,l1,l2,side);goals[arm]=goal;
        dir=norm(goal.elbow.map((v,i)=>v-shoulder[i]));
      }else if(goals[arm]){
        let origin=nodePosition(par,p.t),target=goals[arm].end;
        dir=hand?norm(action.target.map((v,i)=>v-origin[i]+(i===2?.12:0))):norm(target.map((v,i)=>v-origin[i]));
      }
    }
    if(hand&&!contact){dir=kind==='block'||ready?[side*.04,.88,.5]:dir;weight*=.55}
    let target=norm([par[0]*dir[0]+par[1]*dir[1]+par[2]*dir[2],par[4]*dir[0]+par[5]*dir[1]+par[6]*dir[2],par[8]*dir[0]+par[9]*dir[1]+par[10]*dir[2]]);
    let cur=trs([0,0,0],p.q,[1,1,1]),from=norm([cur[4],cur[5],cur[6]]),d=dot(from,target),axis=cross(from,target);
    if(d<-.999){axis=norm(cross(from,Math.abs(from[0])<.9?[1,0,0]:[0,1,0]));d=-.999}
    let rq=qmul(norm([...axis,1+d]),p.q);
    p.q=qmix(p.q,rq,clamp(weight));
   }
  }
 }
 trs(p.t,p.q,p.s,n.local);if(model.parents[i]<0)n.m.set(n.local);else mul(model.nodes[model.parents[i]].m,n.local,n.m)}
model.skin.joints.forEach((j,i)=>mul(model.nodes[j].m,model.ib.subarray(i*16,i*16+16),model.bone[i]));
let {P,N,J,W,bone,outP,outN}=model;let minY=Infinity;
for(let v=0,k=0;v<P.length;v+=3,k+=4){let x=P[v],y=P[v+1],z=P[v+2],nx=N[v],ny=N[v+1],nz=N[v+2],px=0,py=0,pz=0,ax=0,ay=0,az=0;for(let k2=k;k2<k+4;k2++){let w=W[k2];if(w===0)continue;let m=bone[J[k2]];px+=w*(m[0]*x+m[4]*y+m[8]*z+m[12]);py+=w*(m[1]*x+m[5]*y+m[9]*z+m[13]);pz+=w*(m[2]*x+m[6]*y+m[10]*z+m[14]);ax+=w*(m[0]*nx+m[4]*ny+m[8]*nz);ay+=w*(m[1]*nx+m[5]*ny+m[9]*nz);az+=w*(m[2]*nx+m[6]*ny+m[10]*nz)}outP[v]=px;outP[v+1]=py;outP[v+2]=pz;outN[v]=ax;outN[v+1]=ay;outN[v+2]=az;minY=Math.min(minY,py)}
// Pin the skinned lowest point to the physics floor; the jump height is controlled by gameplay.
for(let i=1;i<outP.length;i+=3)outP[i]-=minY;
gl.bindBuffer(gl.ARRAY_BUFFER,model.g.p);gl.bufferSubData(gl.ARRAY_BUFFER,0,outP);gl.bindBuffer(gl.ARRAY_BUFFER,model.g.n);gl.bufferSubData(gl.ARRAY_BUFFER,0,outN)}
// Suppress iOS/Android long-press text-selection and context menus on all controls.
for(const event of ['contextmenu','selectstart','dragstart'])document.addEventListener(event,e=>e.preventDefault(),{passive:false});
let kidMode=false,unlockTimer=null,unlockPointer=null,kidRespawn=0;
function setKidMode(value){
 kidMode=value;document.body.classList.toggle('kid-mode',value);
 $('labSettings').open=false; $('unlockKids').classList.remove('holding');
 if(unlockTimer!==null){clearTimeout(unlockTimer);unlockTimer=null}
 unlockPointer=null;kidRespawn=0;
 try{localStorage.setItem('cousins-rumble-kid-mode',value?'1':'0')}catch{}
}
$('kidMode').onclick=()=>setKidMode(true);
const kidUnlock=$('unlockKids');
function cancelUnlock(){if(unlockTimer!==null)clearTimeout(unlockTimer);unlockTimer=null;unlockPointer=null;kidUnlock.classList.remove('holding')}
kidUnlock.onpointerdown=e=>{if(!kidMode||unlockPointer!==null)return;e.preventDefault();unlockPointer=e.pointerId;kidUnlock.setPointerCapture(e.pointerId);kidUnlock.classList.add('holding');unlockTimer=setTimeout(()=>setKidMode(false),2000)};
kidUnlock.onpointerup=kidUnlock.onpointercancel=kidUnlock.onlostpointercapture=cancelUnlock;
kidUnlock.onkeydown=e=>{if(e.code==='Space'||e.code==='Enter'){e.preventDefault();if(!e.repeat&&unlockTimer===null){kidUnlock.classList.add('holding');unlockTimer=setTimeout(()=>setKidMode(false),2000)}}};
kidUnlock.onkeyup=cancelUnlock;kidUnlock.onblur=cancelUnlock;
try{if(localStorage.getItem('cousins-rumble-kid-mode')==='1')setKidMode(true)}catch{}
const keys=new Set();let jx=0,jy=0,joystick=null,sprint=false,queuedJump=false,character='Luca',model=null,models={},pos=[0,0],vel=[0,0],yaw=0,h=0,vy=0,clip='idle',prev='',ct=0,pt=0,fade=1,cam=[0,0],last=performance.now(),speed=0;
const heights={Luca:1.35,Mateo:1.56,Mica:1.22};
const powers={
 Luca:{name:'TURBO TORNADO',desc:'¡Corre y gira a toda velocidad!',color:'#c73536',rgb:[1,.20,.12],duration:4,cooldown:3},
 Mateo:{name:'ELASTIC SLAM',desc:'Atrapa, lanza y remata automáticamente.',color:'#285fc1',rgb:[.12,.55,1],duration:7,cooldown:1.5},
 Mica:{name:'MEGA MICA',desc:'Pisadas que aturden. Mantén golpe para pisotón.',color:'#8d49b9',rgb:[.76,.33,1],duration:6,cooldown:3}
};
let powerRemaining=0,cooldown=0,powerElapsed=0,queuedPower=false,shock=0,wasAirborne=false;
let unlimitedSuper=true;
let charge=100,hp=100,cpuHP=100,cpuPos=[2.25,0],cpuYaw=-Math.PI/2,cpuT=0,cpuWait=1.5,cpuStun=0,cpuFlash=0,playerFlash=0,queuedNormal='',queueTTL=0,actionType='',actionTime=0,blocking=false,superHit=0,notice=0,noticeText='',cpuMode=1,cpuKO=0,engaged=false;
let autoFollowup=false,automaticGrab=false;
let megaStepCooldown=0,megaStepWave=0,megaStepPhase=0,elasticIntro=0;
let lastGuardAt=-10,guardWas=false,dash=0,dashCooldown=0,dashDir=[0,1],queuedDash=false,hitPressedAt=0,landingPlayer=0,landingCPU=0,knockback=null,tornadoHits=0,tornadoBounce=0,difficulty=1,audioCtx=null,autoElastic=false,playerMove=null,cpuMove=null,hold=null,flight=null,playerStun=0,cpuGuard=false,hitStop=0,shake=0,impact=null,comboSide=-1,cpuSide=-1,comboCount=0,comboTimer=0,gameClock=0,cpuSequence=0;
const timings={heavy:{wind:.38,contact:.49,end:1.02},airHit:{wind:.12,contact:.20,end:.43},doubleHit:{wind:.30,contact:.44,end:.83},hit:{wind:.23,contact:.31,end:.61},grab:{wind:.25,contact:.36,end:.72},elasticHit:{wind:.28,contact:.42,end:.73},elasticGrab:{wind:.31,contact:.48,end:.82}};
function addCharge(n){charge=Math.min(100,charge+n)}
function say(msg){notice=1.25;noticeText=msg}
const capPosition=p=>p.map(v=>Math.max(-5.15,Math.min(5.15,v)));
const playerGuard=()=>hp>0&&!playerMove&&!playerStun&&!hold&&!flightPlayer()&&(blocking||keys.has('KeyK'));
const flightPlayer=()=>flight&&flight.victim==='player';
const isMega=()=>activeSuper()&&character==='Mica';
const isElastic=()=>activeSuper()&&character==='Mateo';
function attackProfile(kind,side,elapsed,end,stretch=0,custom=null){
 if(kind==='ready')return {kind,amount:.64,side};
 if(kind==='block')return {kind,amount:.94,side};
 if(kind==='stun'||kind==='caught'||kind==='air')return {kind,amount:.9,side};
 if(kind==='hold'||kind==='throw')return {kind,amount:.98,side,stretch,both:true};
 let t=custom||timings[kind],grab=kind.endsWith('Grab')||kind==='grab',w=t.wind,c=t.contact;
 if(elapsed<w){let a=ease(Math.min(1,elapsed/(w*.62)));return {kind:'wind',amount:a,side,stretch:0,both:grab||kind==='doubleHit'}}
 let linger=.12;let punch=elapsed<c?ease((elapsed-w)/(c-w)):1-ease((elapsed-c-linger)/(end-c-linger));
 return {kind:grab?'grab':'hit',amount:Math.max(.03,punch),side,stretch:stretch*punch,both:kind==='doubleHit'}
}
function fighterPos(w){return w==='player'?pos:cpuPos}
function setFighterPos(w,p){if(w==='player')pos=capPosition(p);else cpuPos=capPosition(p)}
function fighterYaw(w){return w==='player'?yaw:cpuYaw}
function setFacing(w,a){if(w==='player')yaw=a;else cpuYaw=a}
function setStun(w,t){if(w==='player'){playerStun=Math.max(playerStun,t);playerMove=null;vel=[0,0]}else{cpuStun=Math.max(cpuStun,t);cpuMove=null}}
function isGuard(w){return w==='player'?playerGuard():cpuGuard&&!cpuMove&&!cpuStun&&!hold&&!flight}
function isAir(w){return w==='player'?h>.3||flightPlayer():flight&&flight.victim==='cpu'}
function armAudio(){try{if(!audioCtx&&typeof AudioContext!=='undefined')audioCtx=new AudioContext();if(audioCtx?.state==='suspended')audioCtx.resume()}catch{}}
function hitSound(kind){
 if(!audioCtx||audioCtx.state!=='running')return;
 try{let t=audioCtx.currentTime,o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=kind==='guard'?'triangle':'sine';o.frequency.setValueAtTime(kind==='guard'?580:kind==='grab'?220:150,t);o.frequency.exponentialRampToValueAtTime(kind==='guard'?230:55,t+.12);g.gain.setValueAtTime(.11,t);g.gain.exponentialRampToValueAtTime(.001,t+.14);o.connect(g).connect(audioCtx.destination);o.start(t);o.stop(t+.15)}catch{}
}
function showImpact(w,kind){hitSound(kind);try{if(typeof navigator!=='undefined'&&navigator.vibrate)navigator.vibrate(kind==='throw'?35:kind==='guard'?12:20)}catch{}let p=fighterPos(w);impact={p:[...p],kind,t:.38};hitStop=kind==='guard'?.055:kind==='throw'?.1:.072;shake=kind==='throw'?.24:kind==='guard'?.07:.14}
function damage(w,n,force=0,stun=.42,kind='hit'){
 if(w==='cpu'&&cpuKO>0||w==='player'&&hp<=0)return;
 let victim=fighterPos(w),att=fighterPos(w==='cpu'?'player':'cpu'),dir=norm([victim[0]-att[0],victim[1]-att[1]]);
 if(w==='cpu'){cpuHP=Math.max(0,cpuHP-n);cpuFlash=.25;if(cpuHP<=0){cpuKO=2.3;cpuMove=null;cpuGuard=false;say('¡K.O.!')}}
 else{hp=Math.max(0,hp-n);playerFlash=.25;addCharge(5);if(hp<=0)say('¡VUELVE A INTENTARLO!')}
 setStun(w,stun);
 if(force)knockback={victim:w,from:[...victim],to:capPosition(victim.map((v,i)=>v+dir[i]*force)),t:0,duration:.17};
 showImpact(w,kind);
}
function hurtCPU(n,force=0){damage('cpu',n,force)}
function fightUI(){
 $('hp').style.width=hp+'%';$('cpuHP').style.width=cpuHP+'%';$('hpLabel').textContent=Math.round(hp);$('cpuLabel').textContent=Math.round(cpuHP);
 $('chargeLabel').textContent=activeSuper()?'SÚPER ACTIVO':unlimitedSuper?'∞':Math.floor(charge)+'%';
 $('block').classList.toggle('held',playerGuard());
 $('notice').textContent=notice>0?noticeText:'';
 $('cpuState').textContent=cpuKO>0?'K.O.':hold?.victim==='cpu'?'AGARRADO':flight?.victim==='cpu'?'EN EL AIRE':cpuStun>0?'STUN':cpuGuard?'BLOQUEO':cpuMove?(cpuMove.elapsed<cpuMove.wind?'PREPARANDO':cpuMove.kind==='grab'?'AGARRE':'GOLPE'):'LISTO';
}
function activeSuper(){return powerRemaining>0}
$('superToggle').onclick=()=>{unlimitedSuper=!unlimitedSuper;charge=unlimitedSuper?100:0;cooldown=0;$('superToggle').textContent=unlimitedSuper?'SÚPER: ∞':'SÚPER: CARGA';$('superToggle').setAttribute('aria-pressed',String(unlimitedSuper));powerUI();fightUI()};
function resetCombat(){autoFollowup=automaticGrab=false;megaStepCooldown=megaStepWave=megaStepPhase=elasticIntro=0;charge=unlimitedSuper?100:0;hp=cpuHP=100;cpuPos=[2.25,0];cpuYaw=-Math.PI/2;cpuT=0;cpuWait=1.5;cpuStun=playerStun=0;cpuFlash=playerFlash=0;actionType=queuedNormal='';actionTime=queueTTL=0;blocking=false;superHit=notice=cpuKO=0;engaged=false;autoElastic=false;lastGuardAt=-10;guardWas=false;dash=dashCooldown=0;queuedDash=false;hitPressedAt=0;landingPlayer=landingCPU=0;knockback=null;tornadoHits=tornadoBounce=0;playerMove=cpuMove=hold=flight=impact=null;cpuGuard=false;hitStop=shake=comboCount=comboTimer=gameClock=cpuSequence=0;comboSide=cpuSide=-1;fightUI()}
function queueAction(a){if(model&&hp>0){queuedNormal=a;queueTTL=.38}}
const hitButton=$('hit');
hitButton.onpointerdown=e=>{e.preventDefault();armAudio();hitPressedAt=performance.now();hitButton.setPointerCapture(e.pointerId)};
hitButton.onpointerup=e=>{e.preventDefault();queueAction(performance.now()-hitPressedAt>330?'heavy':'hit');hitPressedAt=0};
hitButton.onpointercancel=()=>hitPressedAt=0;hitButton.onclick=e=>{if(e.detail===0){armAudio();queueAction('hit')}};
$('grab').onpointerdown=e=>{e.preventDefault();armAudio();queueAction('grab')};$('grab').onclick=e=>{if(e.detail===0){armAudio();queueAction('grab')}};
if($('dash')){$('dash').onpointerdown=e=>{e.preventDefault();queuedDash=true};$('dash').onclick=e=>{if(e.detail===0)queuedDash=true}};
if($('difficulty'))$('difficulty').onclick=()=>{difficulty=(difficulty+1)%3;$('difficulty').textContent=['FÁCIL','MEDIO','DIFÍCIL'][difficulty]};

const blockButton=$('block');
blockButton.onpointerdown=e=>{e.preventDefault();blockButton.setPointerCapture(e.pointerId);blocking=true};
blockButton.onpointerup=blockButton.onpointercancel=blockButton.onlostpointercapture=()=>blocking=false;
$('cpuToggle').onclick=()=>{cpuMode=(cpuMode+1)%3;$('cpuToggle').textContent=['CPU: QUIETO','CPU: ACTIVO','CPU: BLOQUEO'][cpuMode];cpuMove=null;cpuGuard=false;cpuWait=.6};
function startMove(w,kind){
 let victim=w==='player'?'cpu':'player',p=fighterPos(w),q=fighterPos(victim);
 setFacing(w,Math.atan2(q[0]-p[0],q[1]-p[1]));
 let side=w==='player'?(comboSide*=-1):(cpuSide*=-1);
 if(w==='player'&&kind==='elasticHit'&&comboCount%3===2)kind='doubleHit';
 let m={kind,side,elapsed:0,done:false,...timings[kind],from:[...p],stage:w==='player'?comboCount%3:0};
 if(w==='player'){playerMove=m;vel=[0,0]}else{cpuMove=m;cpuGuard=false}
}
function resolveMove(w,m){
 let v=w==='player'?'cpu':'player',a=fighterPos(w),b=fighterPos(v),dist=Math.hypot(b[0]-a[0],b[1]-a[1]);
 let elastic=m.kind.startsWith('elastic')||m.kind==='doubleHit',heavy=m.kind==='heavy',grab=m.kind.toLowerCase().includes('grab'),mega=w==='player'&&isMega();
 let reach=elastic?(grab?3.35:3.85):grab?(mega?1.65:1.22):(mega?1.85:1.42);
 if(mega&&heavy){shock=1;superHit=.65;if(dist<2.5&&cpuKO<=0&&!isAir(v)){if(isGuard(v)){showImpact(v,'guard');setStun(w,.66);say('¡PISOTÓN BLOQUEADO!')}else{damage(v,28,.88,.65);say('¡PISOTÓN!')}}else say('FUERA DE ALCANCE');return}
 let angle=Math.atan2(b[0]-a[0],b[1]-a[1]);
 if(dist>reach||Math.cos(angle-fighterYaw(w))<.25||(isAir(v)&&m.kind!=='airHit')||(v==='player'&&dash>0)||(v==='cpu'?cpuKO>0:hp<=0)){if(w==='player')say('FUERA DE ALCANCE');return}
 if(!grab&&isGuard(v)){
  let perfect=v==='player'&&gameClock-lastGuardAt<.22;setStun(w,perfect?1.05:.66);showImpact(v,'guard');
  if(v==='player'){addCharge(12);say(perfect?'¡BLOQUEO PERFECTO!':'¡BLOQUEO! CONTRAATACA')}else say('¡BLOQUEADO!');return
 }
 if(grab){
  hold={owner:w,victim:v,automatic:w==='player'&&elastic&&automaticGrab,t:0,duration:elastic?.58:.49,elastic,mega,angle,start:[...b],side:m.side};
  if(w==='player')automaticGrab=false;setStun(v,.9);if(v==='cpu')cpuGuard=false;
  if(w==='player'){playerMove=null;vel=[0,0]}else cpuMove=null;
  showImpact(v,'grab');say(elastic?'¡AGARRE ELÁSTICO!':'¡AGARRE!');return
 }
 let count=w==='player'?++comboCount:1;if(w==='player')comboTimer=1.05;
 let finisher=count%3===0, n=w==='player'?(mega?(heavy?35:finisher?31:25):elastic?(m.kind==='doubleHit'?28:18):heavy?19:10+(finisher?7:count>1?3:0)):8;
 damage(v,n,mega?.82:elastic?.64:finisher||heavy?.66:.37,mega?.58:heavy?.58:.42);
 if(w==='player'&&!activeSuper())addCharge(14);
 if(w==='player'&&cpuHP>0)say(elastic?'¡PUÑO ELÁSTICO!':count>1?'¡COMBO ×'+count+'!':mega?'¡GOLPE MEGA!':'¡GOLPE!');
 else if(w==='cpu'&&hp>0)say('¡CUIDADO!');
}
function updateCombat(dt,active,powerAmount){
 gameClock+=dt;cpuT+=dt;megaStepCooldown=Math.max(0,megaStepCooldown-dt);megaStepWave=Math.max(0,megaStepWave-dt);elasticIntro=Math.max(0,elasticIntro-dt);
 if(playerGuard()&&!guardWas)lastGuardAt=gameClock;guardWas=playerGuard();
 dashCooldown=Math.max(0,dashCooldown-dt);dash=Math.max(0,dash-dt);landingPlayer=Math.max(0,landingPlayer-dt);landingCPU=Math.max(0,landingCPU-dt);tornadoBounce=Math.max(0,tornadoBounce-dt);
 if(knockback&&!hold&&!flight){let k=knockback;k.t+=dt;setFighterPos(k.victim,mix(k.from,k.to,ease(k.t/k.duration)));if(k.t>=k.duration)knockback=null}
notice=Math.max(0,notice-dt);cpuFlash=Math.max(0,cpuFlash-dt);playerFlash=Math.max(0,playerFlash-dt);cpuStun=Math.max(0,cpuStun-dt);playerStun=Math.max(0,playerStun-dt);superHit=Math.max(0,superHit-dt);
 if(impact){impact.t-=dt;if(impact.t<=0)impact=null}shake=Math.max(0,shake-dt*1.8);comboTimer-=dt;if(comboTimer<=0)comboCount=0;
 queueTTL-=dt;if(queueTTL<=0)queuedNormal='';
 if(Math.hypot(jx,jy)>.12||queuedNormal||blocking||keys.size||active)engaged=true;
 if(cpuKO>0){cpuKO=Math.max(0,cpuKO-dt);if(cpuKO===0){cpuHP=100;cpuPos=[2.25,0];cpuWait=1.4;cpuStun=0;cpuGuard=false;flight=null}}
 if(cpuMode===2&&!cpuMove&&!cpuStun&&!hold&&!flight&&cpuKO<=0)cpuGuard=true;
 if(cpuMode===0)cpuGuard=false;
 if(autoElastic&&isElastic()&&!playerMove&&!playerStun&&!hold&&!flight&&cpuKO<=0&&Math.hypot(cpuPos[0]-pos[0],cpuPos[1]-pos[1])<3.35){queuedNormal='';queueTTL=0;autoElastic=false;startMove('player','elasticGrab');if(playerMove){playerMove.wind=.14;playerMove.contact=.28;playerMove.end=.56;playerMove.fastStart=true}}
 if(hold?.victim==='player'&&hold.t>.12&&hold.t<.36&&(blocking||keys.has('KeyK'))&&!guardWas){let owner=hold.owner;hold=null;playerStun=.08;setStun(owner,.55);say('¡ESCAPE!')}
 if(autoFollowup&&isElastic()&&!playerMove&&!playerStun&&!hold&&!flight&&cpuKO<=0){autoFollowup=false;startMove('player','elasticHit')}
 if(queuedNormal&&elasticIntro<=0&&!playerMove&&!playerStun&&!hold&&!flightPlayer()&&!playerGuard()&&!dash&&(h<.15||queuedNormal==='hit')&&hp>0&&!(active&&character==='Luca')){
  startMove('player',isElastic()?(queuedNormal==='grab'?'elasticGrab':'elasticHit'):h>.15?'airHit':queuedNormal);queuedNormal='';queueTTL=0
 }
 // Both actors share the same contact timing. Hits interrupt an unconnected grip; grabs ignore guard.
 for(let w of ['player','cpu']){
  let m=w==='player'?playerMove:cpuMove;if(!m)continue;
  m.elapsed+=dt;
  if(!m.done&&!m.kind.startsWith('elastic')&&m.kind!=='doubleHit'){
   let v=w==='player'?'cpu':'player',a=fighterPos(w),b=fighterPos(v),d=Math.hypot(b[0]-a[0],b[1]-a[1])||.001;
   let reach=w==='player'&&isMega()?1.08:.65,limit=w==='player'&&isMega()?1.86:1.45;
   if(m.elapsed>=m.wind*.72&&m.elapsed<=m.contact&&d<limit&&d>reach){let step=Math.min(d-reach,dt*(w==='player'&&isMega()?8:10));setFighterPos(w,a.map((x,i)=>x+(b[i]-x)/d*step));}
  }
  if(!m.done&&m.elapsed>=m.contact){m.done=true;resolveMove(w,m)}
  if(m.elapsed>=m.end){if(w==='player'&&m===playerMove)playerMove=null;if(w==='cpu'&&m===cpuMove)cpuMove=null}
 }
 if(hold){
  let g=hold;g.t+=dt;
  let p=fighterPos(g.owner),sgn=g.elastic?-1:1,f=[Math.sin(g.angle),Math.cos(g.angle)],r=[f[1],-f[0]],v=g.victim;
  let pull=ease(g.t/.17),swing=ease((g.t-.17)/Math.max(.1,g.duration-.17)),offset=g.elastic?.74:.62;
  let steer=g.owner==='player'&&!g.elastic&&Math.hypot(jx,jy)>.45?Math.atan2(jx,jy):g.angle;let a=g.angle+(g.elastic?Math.PI*swing:Math.atan2(Math.sin(steer-g.angle),Math.cos(steer-g.angle))*swing),target=[p[0]+Math.sin(a)*offset,p[1]+Math.cos(a)*offset];
  setFighterPos(v,mix(g.start,target,pull));setFacing(v,a+Math.PI);setFacing(g.owner,a);
  if(g.t>=g.duration){
   let dir=[Math.sin(a),Math.cos(a)],from=[...fighterPos(v)],range=g.elastic?2.30:g.mega?2.25:1.65;
   flight={victim:v,owner:g.owner,automatic:g.automatic,from,to:capPosition(from.map((x,i)=>x+dir[i]*range)),t:0,duration:.55,height:g.mega?1.35:1.0,damage:g.owner==='player'?(g.mega?34:g.elastic?27:18):14};
   if(g.owner==='player'&&!active)addCharge(23);hold=null;
   say(g.elastic?'¡LANZAMIENTO ELÁSTICO!':'¡LANZAMIENTO!');
  }
 }
 if(flight){
  let f=flight;f.t+=dt;let u=clamp(f.t/f.duration);setFighterPos(f.victim,mix(f.from,f.to,ease(u)));
  if(u===1){flight=null;if(f.victim==='player')landingPlayer=.75;else landingCPU=.75;damage(f.victim,f.damage,0,.68,'throw');if(f.victim==='cpu'&&cpuHP>0){say('¡TOMA!');if(f.automatic&&isElastic())autoFollowup=true}}
 }
 let dx=cpuPos[0]-pos[0],dz=cpuPos[1]-pos[1],dist=Math.hypot(dx,dz)||.001;
 if(active&&character==='Mica'&&powerAmount>.4&&speed>.20&&!playerMove&&!playerStun&&!hold&&!flight&&hp>0){
   megaStepPhase+=dt*Math.max(1.6,speed*1.8);
   if(megaStepPhase>=.75){megaStepPhase=0;megaStepWave=.38;
     if(dist<1.75&&megaStepCooldown<=0&&cpuKO<=0){setStun('cpu',.48);cpuGuard=false;megaStepCooldown=1.05;showImpact('cpu','step');say('¡TEMBLOR!')}
   }
 }else megaStepPhase=0;
 if(active&&character==='Luca'&&superHit<=0&&cpuKO<=0&&h<.45&&!hold&&!flight&&powerAmount>.45&&dist<1.12){
  if(isGuard('cpu')){superHit=.50;setStun('player',.42);showImpact('cpu','guard');say('¡TORNADO BLOQUEADO!')}
  else{tornadoHits++;tornadoBounce=.21;hurtCPU(13,.85);superHit=.48;if(cpuHP>0){say('¡TORNADO!');if(tornadoHits%3===0){let from=[...cpuPos],direction=norm([cpuPos[0]-pos[0],cpuPos[1]-pos[1]]);knockback=null;flight={victim:'cpu',owner:'player',from,to:capPosition(from.map((x,i)=>x+direction[i]*1.1)),t:0,duration:.62,height:1.3,damage:7}}}}
 }
 if(shock>.9&&active&&character==='Mica'&&dist<2.5&&superHit<=0&&cpuKO<=0&&!hold&&!flight){if(isGuard('cpu')){showImpact('cpu','guard');say('¡PISOTÓN BLOQUEADO!')}else{hurtCPU(22,1);say('¡PISOTÓN!')}superHit=.65}
 let cpuMoving=false;
 if(cpuKO<=0&&hp>0&&!hold&&!flight){
  if(!cpuMove)cpuYaw=Math.atan2(-dx,-dz);
  cpuWait=Math.max(0,cpuWait-dt);
  if(cpuStun>0){cpuMove=null;cpuGuard=false}
  else if(cpuMode===1&&engaged&&!cpuMove){
   if(dist>1.13){cpuGuard=false;let sp=Math.min([1.1,1.65,2.45][difficulty],Math.max(0,(dist-1.10)*4));cpuPos=capPosition(cpuPos.map((v,i)=>v-(i===0?dx:dz)/dist*sp*dt));cpuMoving=sp>.12}
   else if(cpuGuard&&cpuWait<=0){cpuGuard=false;cpuWait=.35}
   else if(!cpuGuard&&cpuWait<=0){cpuSequence++;if(cpuSequence%3===0){cpuGuard=true;cpuWait=1.0}else{startMove('cpu',cpuSequence%4===2?'grab':'hit');cpuWait=[2.0,1.35,.78][difficulty]}}
  }
  if(dist<.67&&dist>.005){cpuPos=capPosition([pos[0]+dx/dist*.67,pos[1]+dz/dist*.67])}
 }
 actionType=playerMove?.kind||'';actionTime=playerMove?Math.max(0,playerMove.end-playerMove.elapsed):0;
 powerUI();fightUI();return cpuMoving
}
function targetPose(w,p,grip=false){
 let v=w==='player'?'cpu':'player',a=fighterPos(w),b=fighterPos(v),ang=fighterYaw(w),dx=b[0]-a[0],dz=b[1]-a[1];
 let sc=w==='player'?heights[character]*(isMega()?2.15:1):1.46,vs=v==='player'?heights[character]*(isMega()?2.15:1):1.46;
 let distance=Math.hypot(dx,dz)||.001,forward=Math.sin(ang)*dx+Math.cos(ang)*dz,side=Math.cos(ang)*dx-Math.sin(ang)*dz;
 // Surface of the target, not its centre; account for wrist/knuckle length and size.
 let surface=(grip?.12:.22)*(v==='player'&&isMega()?1.4:1),offset=(surface+.065*sc)/sc;
 p.target=[side/sc,Math.max(.25,Math.min(.93,(vs*.60+flightHeight(v)+(v==='player'?h:0)-flightHeight(w)-(w==='player'?h:0))/sc)),Math.max(.16,forward/sc-offset)];
 p.gripWidth=(v==='player'&&isMega()?.24:.16)/sc;
 return p
}
function actorPose(w){
 let m=w==='player'?playerMove:cpuMove,stun=w==='player'?playerStun:cpuStun;
 if(hold){if(hold.victim===w)return attackProfile('caught',1,0,1);if(hold.owner===w)return targetPose(w,attackProfile(hold.t>hold.duration*.65?'throw':'hold',hold.side,0,1,hold.elastic?Math.max(0,Math.min(5,(Math.hypot(fighterPos(w)[0]-fighterPos(hold.victim)[0],fighterPos(w)[1]-fighterPos(hold.victim)[1])-.56)/.48)):0),true)}
 if(flight?.victim===w)return attackProfile('air',1,0,1);if(flight?.owner===w&&flight.t<.22)return {kind:'throw',amount:1-ease(flight.t/.22),side:1};
 if((w==='player'?landingPlayer:landingCPU)>.25)return attackProfile('air',1,0,1);
 if(stun>0)return attackProfile('stun',1,0,1);

 if(isGuard(w))return attackProfile('block',1,0,1);
 if(m){let a=fighterPos(w),b=fighterPos(w==='player'?'cpu':'player'),d=Math.hypot(a[0]-b[0],a[1]-b[1]);let stretch=(m.kind.startsWith('elastic')||m.kind==='doubleHit')?Math.max(0,Math.min(5.6,(d-.45)/.48-1)):0;let p=attackProfile(m.kind,m.side,m.elapsed,m.end,stretch,m);p.finisher=m.stage===2||m.kind==='heavy'||m.kind==='doubleHit';if(p.kind==='wind')return p;p=targetPose(w,p,m.kind.toLowerCase().includes('grab'));if(p.finisher&&p.kind==='hit')p.target[1]=Math.min(.92,p.target[1]+.06);return p}
 if(w==='player'?speed<.14&&h<.01:!cpuMove&&Math.hypot(cpuPos[0]-pos[0],cpuPos[1]-pos[1])<1.8)return attackProfile('ready',character==='Mica'?1:-1,0,1);return null
}
function flightHeight(w){if(hold?.victim===w)return .12+.22*Math.sin(Math.PI*clamp(hold.t/hold.duration));if(flight?.victim===w)return Math.sin(Math.PI*clamp(flight.t/flight.duration))*flight.height;return 0}
function bodyTilt(w){let down=w==='player'?landingPlayer:landingCPU;if(down>0)return axisQ([1,0,0],-Math.PI*.42*ease(down/.5));if(flight?.victim===w)return axisQ([1,0,0],-.65*Math.sin(Math.PI*clamp(flight.t/flight.duration)));if((w==='player'?playerStun:cpuStun)>0)return axisQ([1,0,0],-.13);return [0,0,0,1]}
const pbtn=$('power'),clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)};
function powerUI(){
 let p=powers[character];document.documentElement.style.setProperty('--power-color',p.color);
 $('powerName').textContent=p.name;$('powerDesc').textContent=p.desc;
 pbtn.disabled=!model||hp<=0||(!unlimitedSuper&&(powerRemaining>0||cooldown>0||charge<100));pbtn.classList.toggle('live',powerRemaining>0);
 $('powerTime').textContent=powerRemaining>0?powerRemaining.toFixed(1)+'s':cooldown>0?cooldown.toFixed(1)+'s':charge>=100?'LISTO':unlimitedSuper?'∞':Math.floor(charge)+'%';
 $('charge').style.width=(100*(powerRemaining>0?powerRemaining/p.duration:charge/100))+'%';
}
pbtn.onpointerdown=e=>{e.preventDefault();if(!pbtn.disabled)queuedPower=true};pbtn.onclick=e=>{if(e.detail===0&&!pbtn.disabled)queuedPower=true};
function reset(){resetCombat();powerRemaining=cooldown=powerElapsed=shock=0;queuedPower=false;wasAirborne=false;powerUI();pos=[0,0];vel=[0,0];h=0;vy=0;yaw=0;cam=[0,0];clip='idle';prev='';ct=0;fade=1}
const chipButtons=[...document.querySelectorAll('.chip')];chipButtons.forEach(b=>b.onclick=()=>{if(!models[b.dataset.char])return;character=b.dataset.char;model=models[character];chipButtons.forEach(c=>c.classList.toggle('active',c===b));reset()});$('reset').onclick=reset;
addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();keys.add(e.code);if(e.code==='KeyE'&&!e.repeat){armAudio();queuedPower=true}if(e.code==='KeyQ'&&!e.repeat)queuedDash=true;if(e.code==='KeyJ'&&!e.repeat){armAudio();hitPressedAt=performance.now()}if(e.code==='KeyL'&&!e.repeat)queueAction('grab')});addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='KeyJ'&&hitPressedAt){queueAction(performance.now()-hitPressedAt>330?'heavy':'hit');hitPressedAt=0}});document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelUnlock();keys.clear();jx=jy=0;sprint=blocking=false;joystick=null;$('knob').style.transform='translate(-50%,-50%)'}});addEventListener('blur',()=>{keys.clear();hitPressedAt=0;jx=jy=0;sprint=false;blocking=false;joystick=null;$('knob').style.transform='translate(-50%,-50%)'});
let joy=$('joy');function joyMove(e){let r=joy.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,max=r.width*.31,d=Math.hypot(x,y),factor=d>max?max/d:1;jx=x*factor/max;jy=y*factor/max;$('knob').style.transform=`translate(calc(-50% + ${x*factor}px),calc(-50% + ${y*factor}px))`}
joy.onpointerdown=e=>{if(joystick!==null)return;joystick=e.pointerId;joy.setPointerCapture(e.pointerId);joyMove(e)};joy.onpointermove=e=>{if(e.pointerId===joystick)joyMove(e)};function release(e){if(e.pointerId===joystick){joystick=null;jx=jy=0;$('knob').style.transform='translate(-50%,-50%)'}}joy.onpointerup=joy.onpointercancel=joy.onlostpointercapture=release;
let sb=$('sprint');sb.onpointerdown=e=>{sb.setPointerCapture(e.pointerId);sprint=true};sb.onpointerup=sb.onpointercancel=sb.onlostpointercapture=()=>sprint=false;
function step(now){let dt=Math.min((now-last)*.001,.045);last=now;requestAnimationFrame(step);if(!model)return;
if(kidMode&&hp<=0){kidRespawn+=dt;if(kidRespawn>=1.3){kidRespawn=0;reset()}}else kidRespawn=0;
if(hitStop>0){hitStop=Math.max(0,hitStop-dt);dt=0}
let pwr=powers[character];if(queuedPower&&hp>0&&(unlimitedSuper||(powerRemaining<=0&&cooldown<=0&&charge>=100))){charge=unlimitedSuper?100:0;powerRemaining=pwr.duration;powerElapsed=0;if(character==='Mica')shock=.85;if(character==='Mateo'){vel=[0,0];autoElastic=true;automaticGrab=true;autoFollowup=false;elasticIntro=0}}queuedPower=false;
if(powerRemaining>0){powerRemaining=Math.max(0,powerRemaining-dt);powerElapsed+=dt;if(powerRemaining===0){autoElastic=false;autoFollowup=automaticGrab=false;elasticIntro=0;cooldown=unlimitedSuper?0:pwr.cooldown;if(unlimitedSuper)charge=100}}else cooldown=Math.max(0,cooldown-dt);
shock=Math.max(0,shock-dt);let active=powerRemaining>0;
let powerAmount=active?ease(Math.min(powerElapsed/.27,powerRemaining/.4)):0;
if(character==='Mateo'&&active)powerAmount=ease(Math.min(powerElapsed/.40,powerRemaining/.55));
powerUI();let input=[jx,jy];if(keys.has('KeyA')||keys.has('ArrowLeft'))input[0]-=1;if(keys.has('KeyD')||keys.has('ArrowRight'))input[0]+=1;if(keys.has('KeyW')||keys.has('ArrowUp'))input[1]-=1;if(keys.has('KeyS')||keys.has('ArrowDown'))input[1]+=1;let mag=Math.hypot(...input),strength=Math.min(1,mag);if(mag>0)input=input.map(x=>x/mag);let running=sprint||keys.has('ShiftLeft')||keys.has('ShiftRight')||(joystick!==null&&strength>.78),desired=strength<.10?0:(running?5.3:2.1)*strength;
if(queuedDash&&dashCooldown<=0&&!playerMove&&!playerStun&&!hold&&!flightPlayer()&&hp>0){dash=.23;dashCooldown=.68;dashDir=mag>.1?input.slice():[Math.sin(yaw),Math.cos(yaw)];blocking=false}queuedDash=false;
if(active&&character==='Luca')desired=strength<.10?0:9*strength;
if(active&&character==='Mateo')desired*=elasticIntro>0?.30:.9;
if(active&&character==='Mica')desired*=.53;if(playerGuard())desired*=.30;if(playerMove||playerStun||hold||flightPlayer()||hp<=0)desired=0;
if(dash>0){desired=character==='Mica'&&active?6.1:9.5;input=dashDir}if(tornadoBounce>0&&active&&character==='Luca'){desired=4.5;input=norm([pos[0]-cpuPos[0],pos[1]-cpuPos[1]])}
let acc=desired>0?16:22;let a=1-Math.exp(-acc*dt);vel=mix(vel,input.map(x=>x*desired),a);speed=Math.hypot(...vel);if(speed<.06&&desired===0){vel=[0,0];speed=0}pos=pos.map((x,i)=>Math.max(-5.45,Math.min(5.45,x+vel[i]*dt)));if(desired>.1&&!playerMove&&!hold){let target=Math.atan2(input[0],input[1]),d=Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw));yaw+=d*(1-Math.exp(-22*dt))}
// The arena is ground-based. Airborne motion is reserved for throws.
queuedJump=false;h=0;vy=0;wasAirborne=false;
let cpuMoving=updateCombat(dt,active,powerAmount),guard=playerGuard(),attackPose=actorPose('player');let fighting=!!attackPose&&attackPose.kind!=='ready';let next=h>0.005?'jump':!fighting&&speed>.13?(speed>2.5?'run':'walk'):'idle';if(next!==clip){prev=clip;pt=ct;clip=next;ct=0;fade=0}$('status').textContent=playerStun>0?'STUN':hold?.victim==='player'?'AGARRADO':hold?.owner==='player'?'LANZANDO':guard?'BLOQUEO':playerMove?(playerMove.elapsed<playerMove.wind?'PREPARANDO':playerMove.kind.toLowerCase().includes('grab')?'AGARRE':'GOLPE'):active?pwr.name:clip.toUpperCase();ct+=dt*(clip==='jump'?2.208/.72:clip==='run'?Math.max(.6,speed/4.1):clip==='walk'?Math.max(.6,speed/1.8):1);pt+=dt;fade=Math.min(1,fade+dt/.15);let renderedModel=character==='Mica'&&powerAmount>.30&&models.MegaMica?models.MegaMica:model;skin(renderedModel,clip,ct,prev,pt,fade,0,attackPose);
let dpr=Math.min(devicePixelRatio,1.65),w=Math.round(canvas.clientWidth*dpr),hh=Math.round(canvas.clientHeight*dpr);if(canvas.width!==w||canvas.height!==hh){canvas.width=w;canvas.height=hh}gl.viewport(0,0,w,hh);gl.enable(gl.DEPTH_TEST);gl.clearColor(.63,.65,.67,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);let aspect=w/hh;let cp=cpuKO>0?pos:[(pos[0]+cpuPos[0])*.5,(pos[1]+cpuPos[1])*.5];cam=mix(cam,cp,1-Math.exp(-6*dt));let mega=character==="Mica"?powerAmount:0,twirl=character==="Luca"?powerAmount:0,spread=Math.hypot(cpuPos[0]-pos[0],cpuPos[1]-pos[1]),dist=(aspect<1?6.3:5.6)+mega*.95+twirl*.24+Math.max(0,spread-2)*(aspect<1?1.05:.48),eye=[cam[0]+Math.sin(now*.062)*shake,3.7+mega*.72+twirl*.2+Math.cos(now*.081)*shake*.35,cam[1]+dist],look=[cam[0],.68+mega*.68+twirl*.14+h*.30,cam[1]],vp=mul(perspective(43*Math.PI/180,aspect,.1,70),view(eye,look));
draw(floor,trs([0,-.015,0],[0,0,0,1],[1,1,1]),vp,white,3,[.68,.70,.72,1]);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);draw(shadow,trs([cpuPos[0],.003,cpuPos[1]],[0,0,0,1],[1.1,1,.76]),vp,white,1,[1,1,1,1]);draw(shadow,trs([pos[0],.002,pos[1]],[0,0,0,1],[1.1+h*.35,1, .76+h*.3]),vp,white,1,[1,1,1,Math.max(.25,1-h*.55)]);gl.depthMask(true);gl.disable(gl.BLEND);if(cpuKO<=0){let cpu=models.CPU,ap=actorPose('cpu');skin(cpu,cpuMoving&&(!ap||ap.kind==='ready')?'walk':'idle',cpuT,'',0,1,0,ap);let csc=1.46,col=mix(cpuGuard?[.39,.56,.66,1]:[.37,.40,.44,1],[1,.10,.12,1],.32*ease(cpuFlash/.25));draw(cpu.g,trs([cpuPos[0],flightHeight('cpu'),cpuPos[1]],qmul(spinQ(cpuYaw),bodyTilt('cpu')),[csc,csc,csc]),vp,white,5,col)}let sc=heights[character]*(character==='Mica'?1+1.15*powerAmount:1),rot=yaw;
if(active&&character==='Luca')rot+=powerElapsed*38;
let tornado=active&&character==='Luca'?powerAmount:0;
let modelScale=sc*(1-.78*tornado),world=trs([pos[0],h+.08*tornado+flightHeight('player'),pos[1]],qmul(spinQ(rot),bodyTilt('player')),[modelScale*(1+.18*mega),sc*(1-.45*tornado),modelScale*(1+.10*mega)]);
if(tornado<.68)draw(renderedModel.g,world,vp,renderedModel.texture,0,mix([1,1,1,1],[1,.22,.23,1],.32*ease(playerFlash/.25)));
if(tornado>.02){
 let waver=.04*Math.sin(powerElapsed*31),scale=(.32+.68*tornado)*.73,vertical=(.38+.72*tornado)*.76;
 draw(vortex,trs([pos[0],h,pos[1]],spinQ(powerElapsed*27),[scale*(1+waver),vertical,scale*(1-waver)]),vp,white,4,[1,1,1,1]);
 for(let i=0;i<3;i++)draw(windRibbon,trs([pos[0],h,pos[1]],spinQ(powerElapsed*32+i*2.094),[scale*(1.05+i*.035),vertical,scale*(1.05+i*.035)]),vp,white,2,i===0?[1,.89,.69,1]:i===1?[.98,.49,.28,1]:[.72,.19,.14,1]);
 if(tornado>=.45&&model.headGeom){
   let hs=sc*(.92+.08*tornado),top=1.38*vertical,headBase=top+.035;
   let bob=.035*Math.sin(powerElapsed*20)*tornado;
   // Keep the face aligned with the player movement direction, not the rapidly rotating vortex.
   let headYaw=yaw+.08*Math.sin(powerElapsed*13);
   draw(model.headGeom,trs([pos[0]+Math.sin(yaw)*.13*tornado,h+headBase-.565*hs+bob,pos[1]+Math.cos(yaw)*.13*tornado],spinQ(headYaw),[hs,hs,hs]),vp,model.texture,0,[1,1,1,1]);
 }
}
// Effects use the same depth-tested world and fade with the power.
gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
if(active&&character==='Luca'){
 // 3D dust wake and quick cream-colored streaks in an upward swirl.
 for(let i=0;i<12;i++){
  let life=(powerElapsed*1.9+i/12)%1,a=i*2.399963+powerElapsed*9;
  let radius=(.20+life*.80)*.73,trail=life*.16;
  let x=pos[0]+Math.cos(a)*radius-vel[0]*trail,z=pos[1]+Math.sin(a)*radius-vel[1]*trail;
  let y=.07+life*.16+Math.max(0,h*(1-life)),s=(.08+.11*life)*(.6+.4*Math.sin(i*7.1)**2);
  drawDust(vp,x,y,z,s,a,.80*Math.sin(Math.PI*life)*tornado);
 }
 for(let i=0;i<3;i++){
  let phase=(powerElapsed*2.8+i/3)%1,y=.14+phase*.83+h;
  let r=(.28+.55*phase)*.73;
  effectDraw(vp,fxArc,pos[0],y,pos[1],r,powerElapsed*25+i*2.1,[1,.88,.68],.74*Math.sin(Math.PI*phase)*tornado)
 }
}else if(active&&character==='Mateo'){
 effectDraw(vp,fxArc,pos[0],.035,pos[1],1.3+powerAmount*.9,powerElapsed*6,pwr.rgb,.55*powerAmount);
}else if(active&&character==='Mica'){
 effectDraw(vp,fxRing,pos[0],.025,pos[1],1.15,0,pwr.rgb,.8*powerAmount);
}
if(megaStepWave>0){let u=1-megaStepWave/.38;effectDraw(vp,fxRing,pos[0],.04,pos[1],.44+u*1.4,0,[.73,.36,1],.52*(1-u))}
if(attackPose?.kind==='hit'&&attackPose.target&&attackPose.amount>.5){let r=attackPose.target[2]*sc;for(let i=0;i<3;i++){let d=r*(.66+i*.13);effectDraw(vp,fxArc,pos[0]+Math.sin(yaw)*d,h+attackPose.target[1]*sc,pos[1]+Math.cos(yaw)*d,.10+i*.045,yaw,[1,.36,.33],.36*attackPose.amount)}}
if(cpuGuard&&cpuKO<=0){effectDraw(vp,fxRing,cpuPos[0],.45,cpuPos[1],.74,0,[.50,.85,1],.7);effectDraw(vp,fxRing,cpuPos[0],.95,cpuPos[1],.65,0,[.50,.85,1],.5)}
if(impact){let u=1-impact.t/.38,c=impact.kind==='guard'?[.3,.8,1]:impact.kind==='grab'?[1,.72,.3]:impact.kind==='step'?[.72,.36,1]:[1,.16,.18];effectDraw(vp,fxRing,impact.p[0],.60,impact.p[1],.25+u*.85,0,c,(1-u)*(impact.kind==='guard'?1:.45));for(let i=0;i<6;i++){let a=i*Math.PI/3;drawDust(vp,impact.p[0]+Math.sin(a)*u*.8,.7+u*.25,impact.p[1]+Math.cos(a)*u*.8,.07+.055*(1-u),a,1-u)}}
if(guard){effectDraw(vp,fxRing,pos[0],h+.35,pos[1],.78,0,[.50,.85,1],.85);effectDraw(vp,fxRing,pos[0],h+.95,pos[1],.72,0,[.50,.85,1],.65)}
if(cpuFlash>0&&cpuKO<=0){effectDraw(vp,fxArc,cpuPos[0],.8,cpuPos[1],.69,cpuT*9,[1,.17,.19],.40*Math.min(1,cpuFlash/.22))}
if(shock>0){
 let r=.6+(1-shock)*4.3;effectDraw(vp,fxRing,pos[0],.035,pos[1],r,0,pwr.rgb,shock*.9);
 effectDraw(vp,fxRing,pos[0],.04,pos[1],r*.78,0,[1,.83,1],shock*.65);
}
gl.depthMask(true);gl.disable(gl.BLEND);
}
Promise.all(['Luca','Mateo','Mica','MegaMica','CPU'].map(load)).then(ms=>{for(let m of ms)models[m.name]=m;model=models.Luca;reset();powerUI();$('loading').classList.add('hide');requestAnimationFrame(step)}).catch(e=>{$('loading').textContent='No se pudieron cargar los modelos: '+e.message;console.error(e)});


/* ================================================================
   BẢN TRẢI NGHIỆM: cùng mặt bằng với bản vẽ, thay bằng vật liệu thật.
   Bản vẽ nằm ở lớp 1, biệt thự ở lớp 2, đèn và khung chung ở lớp 0.
   Sóng chuyển đổi: WV.w chạy từ dưới lên, mỗi điểm ảnh tự biết mình thuộc bản nào.
   ================================================================ */
const WV={w:-3,e:0,on:0}, uW={value:-3}, uT={value:0}, uG={value:0}, uAmb={value:1};
const WGLSL=`uniform float uW,uT,uG;varying vec3 vWq;varying vec3 vLq;
float fieldW(vec3 p){float n=sin(p.x*3.1+uT*2.)*.13+sin(p.z*4.3-uT*1.7)*.11+sin((p.x+p.z+p.y)*9.)*.05;return n+(GARD>.5?clamp((length(p.xz*vec2(.8,.85))-5.5)*.62,-.7,12.5):p.y);}`;
function wave(m,side,gard=0,house=0,lit=0){
  if(m.isShaderMaterial||m.userData.waved)return m; m.userData.waved=true;
  const prev=Object.hasOwn(m,'onBeforeCompile')?m.onBeforeCompile:null, key=`w${side}${gard}${house}${lit}${prev?1:0}`;
  m.onBeforeCompile=(s,r)=>{ prev?.call(m,s,r); Object.assign(s.uniforms,{uW,uT,uG,uAmb});
    s.vertexShader='varying vec3 vWq;varying vec3 vLq;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      {vec4 q=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      q=instanceMatrix*q;
      #endif
      vWq=(modelMatrix*q).xyz;vLq=position;}`);
    let f=s.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      float fw=fieldW(vWq)-uW; if(fw*${side.toFixed(1)}>0.)discard;`)
      .replace('#include <opaque_fragment>',`#include <opaque_fragment>
      if(uG>.001){float e=abs(fw);vec3 gq=abs(fract(vWq*1.6)-.5);float gr=smoothstep(.44,.5,max(gq.x,max(gq.y,gq.z)));gl_FragColor.rgb+=vec3(1.,.66,.26)*uG*(exp(-e*7.)*2.2+exp(-e*1.25)*(.12+gr*.9));}`);
    if(lit)f=f.replace('#include <tonemapping_fragment>','gl_FragColor.rgb=ACESFilmicToneMapping(gl_FragColor.rgb);').replace('#include <aomap_fragment>',`
      float ao=1.,amb=1.;
      ${house?`vec3 an=abs(normalize(cross(dFdx(vLq),dFdy(vLq))));
      float dy=min(min(abs(vLq.y),abs(vLq.y-4.6)),min(abs(vLq.y-4.8),abs(vLq.y-9.2)));
      float dx=min(min(abs(vLq.x+4.84),abs(vLq.x-4.84)),min(abs(vLq.x-.27),abs(vLq.x-.43)));
      float dz=min(min(abs(vLq.z+3.34),abs(vLq.z-3.34)),abs(vLq.z-.54));
      ao=(1.-.5*(1.-an.y)*exp(-dy*3.2))*(1.-.4*(1.-an.x)*exp(-dx*3.))*(1.-.34*(1.-an.z)*exp(-dz*3.));
      if(abs(vLq.x)<4.9&&abs(vLq.z)<3.4&&vLq.y>-.02&&vLq.y<9.25&&!(vLq.y>4.7&&vLq.x<.34&&vLq.z>.6))amb=.42;`:''}
      reflectedLight.indirectDiffuse*=ao*amb;reflectedLight.indirectSpecular*=ao*amb;reflectedLight.directDiffuse*=mix(1.,ao,.55);`).replace('void main() {','uniform float uAmb;\nvoid main() {');
    s.fragmentShader=`#define GARD ${gard.toFixed(1)}\n${WGLSL}\n`+f; };
  m.customProgramCacheKey=()=>key; m.needsUpdate=true; return m }

/* đưa toàn bộ bản vẽ vào lớp 1 và gắn sóng */
{ const seenM=new Set(); for(const root of[house,ground]) root.traverse(o=>{ if(o.isLight||o.userData.hole||!(o.isMesh||o.isLine||o.isPoints))return; o.layers.set(1); for(const m of[].concat(o.material))if(!seenM.has(m)){seenM.add(m);wave(m,-1,o===ground?1:0)} }); }
const setLayers=(a,b)=>{cam.layers.disableAll();cam.layers.enable(0);if(a)cam.layers.enable(1);if(b)cam.layers.enable(2)}; setLayers(true,false); ray.layers.enableAll(); sun.layers.enableAll();

/* ---------- nhiễu lặp được để vẽ vân ---------- */
const NZ=(()=>{const p=new Float32Array(4096);let s=77;for(let i=0;i<4096;i++){s=(s*16807)%2147483647;p[i]=s/2147483647}const at=(x,y,w,h)=>p[((x%w+w)%w*57+(y%h+h)%h*131)&4095],f=t=>t*t*(3-2*t);
  const n=(x,y,w,h)=>{const i=Math.floor(x),j=Math.floor(y),a=f(x-i),b=f(y-j);return(at(i,j,w,h)*(1-a)+at(i+1,j,w,h)*a)*(1-b)+(at(i,j+1,w,h)*(1-a)+at(i+1,j+1,w,h)*a)*b};
  return{n,fbm:(x,y,w,h,o=4)=>{let v=0,a=.5,t=0;for(let i=0;i<o;i++){v+=a*n(x,y,w,h);t+=a;a*=.5;x*=2;y*=2;w*=2;h*=2}return v/t}}})();
const hex=c=>[c>>16,c>>8&255,c&255];
function pix(w,h,fn,srgb=true){const t=canvasTex(w,h,(c)=>{const im=c.createImageData(w,h),d=im.data;for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){const q=fn(x/w,y/h);d[i]=q[0];d[i+1]=q[1];d[i+2]=q[2];d[i+3]=q[3]??255}c.putImageData(im,0,0)});t.wrapS=t.wrapT=THREE.RepeatWrapping;if(!srgb)t.colorSpace=THREE.NoColorSpace;return t}
const mix3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
/* vân gỗ chạy theo chiều u; rows>0 thì chia thành tấm ván có khe */
function wood(dark,lite,rows=0,W0=512){const a=hex(dark),b=hex(lite);return pix(W0,512,(u,v)=>{let r=0,tone=0,g=1,vv=v,uu=u;if(rows){r=Math.floor(v*rows);const fr=v*rows-r,off=NZ.n(r*3.7+.5,9.5,64,64);uu=(u+off)%1;tone=NZ.n(r*5.3+.5,3.5+Math.floor(uu*2)*7,64,64)-.5;const e=Math.min(fr,1-fr)*512/rows,j=Math.abs(((uu*2)%1)-.5);g=e<1.3||j>.4975?.35:1;vv=v+r*.31}
    const w=NZ.fbm(uu*3,vv*7,3,7,3),ring=.5+.5*Math.sin((vv*26+w*9+NZ.n(uu*2,vv*3,2,3)*5)*6.283*.55),fine=NZ.n(uu*10,vv*210,10,210),pore=NZ.n(uu*34,vv*170,34,170)>.83?.72:1;
    const k=clamp(.12+ring*.42*w*1.5+fine*.32+tone*.42,0,1),c=mix3(a,b,k);return[c[0]*pore*g,c[1]*pore*g,c[2]*pore*g]})}
const stone=(base,vary,tx,ty,joint=.55)=>{const a=hex(base),b=hex(vary);return pix(512,512,(u,v)=>{const i=Math.floor(v*ty),o=tx>1&&i%2?.5/tx:0,x=((u+o)%1)*tx,y=v*ty,fx=x%1,fy=y%1,t=NZ.n(Math.floor(x)*7.1+.5,i*3.3+.5,64,64)-.5,n=NZ.fbm(u*4,v*22,4,22,4),p=NZ.n(u*90,v*150,90,150)>.86?.88:1;const e=Math.min(Math.min(fx,1-fx)*512/tx,Math.min(fy,1-fy)*512/ty)<1.2?joint:1;const c=mix3(a,b,clamp(n*.9+t*.4,0,1));return c.map(q=>q*p*e)})};

let villa=null;
async function buildVilla(){
  const rest=()=>nap(0), RT=renderer.capabilities.getMaxAnisotropy();
  /* bầu trời để phản chiếu */
  const skyU={uN:{value:0},uA:{value:0}}, skyFrag=`varying vec3 vD;uniform float uN,uA;
    float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
    void main(){vec3 d=normalize(vD);float y=d.y;vec3 S=normalize(vec3(-.55,.13,.83));float s=max(dot(d,S),0.);
      vec3 day=mix(vec3(.98,.56,.30),vec3(.80,.50,.42),smoothstep(0.,.13,y));day=mix(day,vec3(.40,.38,.50),smoothstep(.08,.34,y));day=mix(day,vec3(.13,.21,.38),smoothstep(.3,.95,y));day+=vec3(1.,.62,.28)*(pow(s,5.)*.45+pow(s,60.)*.9+pow(s,900.)*8.);
      float c=vn(d.xz/(y+.18)*1.6)*.6+vn(d.xz/(y+.18)*3.9)*.3+vn(d.xz/(y+.18)*9.)*.1;day=mix(day,vec3(1.,.62,.44),smoothstep(.46,.82,c)*.6*smoothstep(.02,.2,y));
      vec3 nt=mix(vec3(.075,.08,.17),vec3(.012,.02,.06),smoothstep(0.,.4,y));nt+=vec3(.20,.09,.06)*exp(-max(y,0.)*13.);vec2 g=d.xz/(abs(y)+.4)*150.;float st=step(.9955,h2(floor(g)))*smoothstep(.42,.05,length(fract(g)-.5))*smoothstep(.05,.3,y);nt+=st*.9;
      vec3 k=mix(day,nt,uN);float a=atan(d.z,d.x);float hl=.028+.035*vn(vec2(a*3.,1.))+.018*vn(vec2(a*11.,4.));float tr=hl*.55+.022*vn(vec2(a*46.,7.));
      k=mix(k,mix(vec3(.46,.30,.27),vec3(.035,.035,.07),uN),smoothstep(hl+.004,hl-.004,y));k=mix(k,mix(vec3(.17,.15,.09),vec3(.012,.016,.022),uN),smoothstep(tr+.003,tr-.003,y));
      k=mix(k,mix(mix(vec3(.23,.19,.10),vec3(.13,.13,.06),smoothstep(0.,-.12,y)),vec3(.012,.018,.018),uN),smoothstep(.002,-.002,y)); gl_FragColor=vec4(k,uA);TM}`;
  const skyMat=tm=>new THREE.ShaderMaterial({uniforms:skyU,vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:skyFrag.replace('TM',tm?'gl_FragColor.rgb=ACESFilmicToneMapping(gl_FragColor.rgb*1.05);\n#include <colorspace_fragment>\n':''),side:THREE.BackSide,depthWrite:false,transparent:tm});
  const envS=new THREE.Scene(); envS.add(new THREE.Mesh(new THREE.SphereGeometry(50,48,24),skyMat(false))); skyU.uA.value=1;
  const pm=new THREE.PMREMGenerator(renderer), env=pm.fromScene(envS,.015).texture; pm.dispose();
  const sky=new THREE.Mesh(new THREE.SphereGeometry(130,48,24),skyMat(true)); sky.layers.set(2); sky.renderOrder=-10; sky.frustumCulled=false; scene.add(sky);
  await rest();

  /* ---------- vật liệu ---------- */
  const T1=t=>{t.anisotropy=Math.min(8,RT);return t}, defs={}, mats=[], envMats=[];
  const def=(n,o,k=1,x={})=>defs[n]={o,k,...x};
  const walnut=T1(wood(0x24140c,0x8f5b36)), plank=T1(wood(0x20130b,0x7d5031,8)), panel=T1(wood(0x1d110b,0x764a2c,5)); await rest();
  def('walnut',{map:walnut,roughness:.46,envMapIntensity:.8},2.6); def('plank',{map:plank,roughness:.38,envMapIntensity:.9},3.4); def('panel',{map:panel,roughness:.5,envMapIntensity:.7},3);
  def('trav',{map:T1(stone(0xb9a78f,0xeadfce,2,4)),roughness:.72,envMapIntensity:.8},4.6); def('slate',{map:T1(stone(0x2a2826,0x55504b,2,2,.5)),roughness:.55,envMapIntensity:.8},3.2); def('pave',{map:T1(stone(0x8d8375,0xc6bba9,2,2,.5)),roughness:.8,envMapIntensity:.8},2.6); await rest();
  def('marble',{map:T1(pix(512,512,(u,v)=>{const w=NZ.fbm(u*3,v*3,3,3,4),t=Math.abs(NZ.fbm(u*2+w*.0,v*3,2,3,5)-.5)*2,a=Math.pow(1-t,26)*(.35+w),b=Math.pow(1-Math.abs(NZ.fbm(u*5,v*4,5,4,4)-.5)*2,34)*w;return[18+a*150+b*70,17+a*122+b*66,17+a*84+b*62]})),roughness:.16,envMapIntensity:1.2},3);
  def('plaster',{color:0xe8dfd2,roughness:.92,envMapIntensity:.8}); def('ceil',{color:0xf0e9de,roughness:.95,envMapIntensity:.7});
  def('metal',{color:0x15161a,metalness:.7,roughness:.42,envMapIntensity:.9}); def('brass',{color:0xb98d4b,metalness:1,roughness:.26,envMapIntensity:1.25}); def('steel',{color:0xd9dce0,metalness:.9,roughness:.22,envMapIntensity:1.2}); def('white',{color:0xf1eee8,roughness:.35,envMapIntensity:.9});
  def('linen',{color:0xe7ddcd,roughness:.96,envMapIntensity:.8}); def('taupe',{color:0x8b7763,roughness:.95,envMapIntensity:.8}); def('velvet',{color:0x3c2a22,roughness:.8,envMapIntensity:.9}); def('rug',{map:T1(pix(256,256,(u,v)=>{const n=NZ.n(u*120,v*120,120,120)*26,b=Math.min(u,1-u,v,1-v)<.05?-38:0,q=Math.abs(((u*4)%1)-.5)+Math.abs(((v*4)%1)-.5),l=Math.abs(q-.42)<.02?-26:0;return[176+n+b+l,160+n+b+l,140+n+b+l]})),roughness:1,envMapIntensity:.7},1,{uv:1});
  def('red',{color:0xb8322c,roughness:.24,envMapIntensity:1.1}); def('plum',{color:0x7f63a4,roughness:.32}); def('jade',{color:0x23785b,roughness:.32}); def('lime',{color:0x86b54a,roughness:.5}); def('blade',{color:0x1787d6,roughness:.24,metalness:.15,envMapIntensity:1.1,side:THREE.DoubleSide});
  def('hobglass',{color:0x08090b,roughness:.12,envMapIntensity:.7}); def('soil',{color:0x2a1d14,roughness:1}); def('bark',{map:T1(wood(0x3a2b20,0x8c7156)),roughness:1,envMapIntensity:.6},1.4);
  def('grass',{map:T1(pix(512,512,(u,v)=>{const n=NZ.fbm(u*8,v*8,8,8,3),f=NZ.n(u*170,v*170,170,170);return[50+n*30+f*26,64+n*32+f*28,28+n*12+f*12]})),roughness:1,envMapIntensity:.5},5);
  def('gravel',{map:T1(pix(256,256,(u,v)=>{const f=NZ.n(u*60,v*60,60,60),g=NZ.n(u*120,v*120,120,120),k=70+f*92+g*34;return[k,k*.95,k*.88]})),roughness:1,envMapIntensity:.6},1.7);
  def('tile',{map:T1(pix(256,256,(u,v)=>{const x=u*12,y=v*12,t=NZ.n(Math.floor(x)*3.1+.5,Math.floor(y)*5.7+.5,64,64),e=Math.min(x%1,y%1)<.08?1.5:1;return[(12+t*20)*e,(70+t*44)*e,(82+t*44)*e]})),roughness:.3},2.4);
  def('glass',{color:0x9fb2b8,transparent:true,opacity:.2,roughness:.02,metalness:.1,envMapIntensity:2.6,side:THREE.DoubleSide,depthWrite:false},1,{cast:false}); def('smoke',{color:0x2b2f33,transparent:true,opacity:.3,roughness:.03,envMapIntensity:2.4,side:THREE.DoubleSide,depthWrite:false},1,{cast:false});
  const nrm=pix(256,256,(u,v)=>{const f=(a,b)=>NZ.fbm(a*7,b*7,7,7,3),e=1/256,x=(f(u+e,v)-f(u-e,v))*7,y=(f(u,v+e)-f(u,v-e))*7,l=Math.hypot(x,y,1);return[(x/l*.5+.5)*255,(y/l*.5+.5)*255,(1/l*.5+.5)*255]},false);
  def('water',{color:0x2f7f86,transparent:true,opacity:.62,roughness:.05,metalness:.25,normalMap:nrm,normalScale:new THREE.Vector2(.45,.45),envMapIntensity:1.9},5,{cast:false}); await rest();
  const leafTex=canvasTex(256,256,(c,w)=>{for(let i=0;i<34;i++){const a=rnd()*6.28,r=rnd()*86,x=128+Math.cos(a)*r,y=128+Math.sin(a)*r,l=24+rnd()*18,g=90+rnd()*90|0;c.save();c.translate(x,y);c.rotate(rnd()*6.28);c.fillStyle=`rgb(${g*.55|0},${g},${g*.36|0})`;c.beginPath();c.moveTo(-l,0);c.quadraticCurveTo(0,-l*.55,l,0);c.quadraticCurveTo(0,l*.55,-l,0);c.fill();c.strokeStyle='rgba(220,240,170,.35)';c.lineWidth=1.5;c.beginPath();c.moveTo(-l,0);c.lineTo(l,0);c.stroke();c.restore()}});
  const frond=canvasTex(512,128,(c,w,h)=>{c.strokeStyle='#6f8a3c';c.lineWidth=5;c.beginPath();c.moveTo(0,64);c.lineTo(500,64);c.stroke();for(let i=0;i<58;i++){const x=8+i*8.4,l=58*Math.sin(Math.min(1,(i+4)/16)*1.57)*(1-Math.pow(i/62,3));for(const s of[1,-1]){const g=92+rnd()*70|0;c.fillStyle=`rgb(${g*.5|0},${g},${g*.36|0})`;c.beginPath();c.moveTo(x,64);c.quadraticCurveTo(x+20,64+s*l*.5,x+34,64+s*l);c.quadraticCurveTo(x+12,64+s*l*.6,x+7,64);c.fill()}}});
  def('leaf',{map:leafTex,alphaTest:.45,side:THREE.DoubleSide,roughness:.8,envMapIntensity:.55},1,{uv:1}); def('frond',{map:frond,color:0xd8d2a8,alphaTest:.4,side:THREE.DoubleSide,roughness:.62,envMapIntensity:.7},1,{uv:1});
  let solar=M.black; roof.traverse(o=>{if(Array.isArray(o.material)&&o.material[2]?.map)solar=o.material[2]}); def('solar',{map:solar.map,roughness:.12,metalness:.3,envMapIntensity:1.6},1,{uv:1});
  const warm={value:1}, emits=[]; def('glow',{color:0xffc987},1,{basic:1,cast:false});
  const yard=new THREE.Group(), rim=new THREE.Group(); house.add(yard); yard.add(rim);
  const get=(n,p)=>{const d=defs[n],hs=p===g1||p===g2||p===roof?1:0,gd=p===yard||p===rim?1:0,key='m'+hs+gd;if(d[key])return d[key];let m;if(d.basic){m=new THREE.MeshBasicMaterial(d.o);emits.push(m);wave(m,1,gd,0,0)}else{m=new THREE.MeshStandardMaterial({envMap:env,...d.o});m.userData.ei=m.envMapIntensity;envMats.push(m);wave(m,1,gd,hs,1)}mats.push(m);return d[key]=m};

  /* ---------- gom hình theo vật liệu để vẽ nhanh ---------- */
  const buck=new Map(), put2=(p,o)=>{o.layers.set(2);p.add(o);return o};
  function uvBox(g,k,ax){const P0=g.attributes.position,N=g.attributes.normal,U=new Float32Array(P0.count*2),ox=rnd(),oy=rnd();for(let i=0;i<P0.count;i++){const p=[P0.getX(i),P0.getY(i),P0.getZ(i)],n=[Math.abs(N.getX(i)),Math.abs(N.getY(i)),Math.abs(N.getZ(i))],d=n[0]>n[1]&&n[0]>n[2]?0:n[1]>n[2]?1:2,o=[0,1,2].filter(q=>q!==d);let a=o[0],b=o[1];if(ax===b)[a,b]=[b,a];U[i*2]=p[a]/k+ox;U[i*2+1]=p[b]/k+oy}g.setAttribute('uv',new THREE.BufferAttribute(U,2))}
  function add(p,mat,g,ax=0){ if(g.index)g=g.toNonIndexed(); if(!defs[mat].uv)uvBox(g,defs[mat].k,ax); let b=buck.get(p);if(!b)buck.set(p,b={});(b[mat]||(b[mat]=[])).push(g); return g }
  function flush(){ for(const[p,b]of buck)for(const n in b){const L0=b[n],N=L0.reduce((a,g)=>a+g.attributes.position.count,0),G=new THREE.BufferGeometry();for(const[k,s]of[['position',3],['normal',3],['uv',2]]){const A=new Float32Array(N*s);let o=0;for(const g of L0){A.set(g.attributes[k].array,o);o+=g.attributes[k].count*s}G.setAttribute(k,new THREE.BufferAttribute(A,s))}
      const m=new THREE.Mesh(G,get(n,p));m.castShadow=defs[n].cast!==false;m.receiveShadow=true;put2(p,m);for(const g of L0)g.dispose()} buck.clear() }
  const long=(a,b,c0)=>a>=b&&a>=c0?0:b>=c0?1:2;
  const B=(p,mat,x0,x1,y0,y1,z0,z1,ax)=>add(p,mat,new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0).translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),ax??long(x1-x0,y1-y0,z1-z0));
  /* khối bo mềm: nệm, gối, đá */
  const R0=(p,mat,x0,x1,y0,y1,z0,z1,r=.08,n=6)=>{const a=[(x1-x0)/2,(y1-y0)/2,(z1-z0)/2];r=Math.min(r,...a.map(v=>v*.98));const g=new THREE.BoxGeometry(2,2,2,n,n,n),P0=g.attributes.position,N=g.attributes.normal;for(let i=0;i<P0.count;i++){const v=[P0.getX(i)*a[0],P0.getY(i)*a[1],P0.getZ(i)*a[2]],q=v.map((c,j)=>clamp(c,-a[j]+r,a[j]-r)),d=v.map((c,j)=>c-q[j]);let l=Math.hypot(...d);if(l<1e-6){d[0]=N.getX(i);d[1]=N.getY(i);d[2]=N.getZ(i);l=1}P0.setXYZ(i,q[0]+d[0]/l*r+(x0+x1)/2,q[1]+d[1]/l*r+(y0+y1)/2,q[2]+d[2]/l*r+(z0+z1)/2);N.setXYZ(i,d[0]/l,d[1]/l,d[2]/l)}return add(p,mat,g,long(...a))};
  const CY=(p,mat,x,y,z,r0,r1,h,seg=24,ax='y')=>{const g=new THREE.CylinderGeometry(r1,r0,h,seg);if(ax==='x')g.rotateZ(Math.PI/2);if(ax==='z')g.rotateX(Math.PI/2);return add(p,mat,g.translate(x,y,z),ax==='x'?0:ax==='z'?2:1)};
  const SP=(p,mat,x,y,z,r,sy=1)=>add(p,mat,new THREE.SphereGeometry(r,20,14).scale(1,sy,1).translate(x,y,z));
  const LA=(p,mat,x,y,z,pts0,seg=28)=>add(p,mat,new THREE.LatheGeometry(pts0.map(q=>new THREE.Vector2(...q)),seg).translate(x,y,z));
  const XT=(p,mat,kind,pos,pts0,holes,d,ax=1)=>{const g=ext(pts0,holes,d);if(kind==='front')g.translate(0,0,pos);else if(kind==='side')g.rotateY(-Math.PI/2).translate(pos,0,0);else g.rotateX(-Math.PI/2).translate(0,pos,0);return add(p,mat,g,ax)};
  const LED=(p,x0,x1,y0,y1,z0,z1)=>B(p,'glow',x0,x1,y0,y1,z0,z1);
  const halo=new Map(), HL=(p,x,y,z)=>{(halo.get(p)||halo.set(p,[]).get(p)).push(V(x,y,z))};
  /* vệt đèn hắt lên tường */
  const coneT=canvasTex(128,256,(c,w,h)=>{const im=c.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=y/h,u=(x/w-.5)*2,sp=.16+v*.84,k=Math.exp(-((u/sp)**2)*2.6)*Math.pow(1-v,1.7)*Math.min(1,v*14),i=(y*w+x)*4;im.data[i]=255*k;im.data[i+1]=196*k;im.data[i+2]=122*k;im.data[i+3]=255}c.putImageData(im,0,0)});
  const coneM=wave(new THREE.MeshBasicMaterial({map:coneT,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}),1); const coneMy=wave(coneM.clone(),1,1);
  coneMy.userData={}; const cone=(p,x,y,z,w,h,up,ry=0)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),coneM);m.position.set(x,y+(up?h/2:-h/2),z);m.rotation.set(0,ry,up?Math.PI:0);m.renderOrder=3;put2(p,m)};
  const wIn=-W+T, eIn=W-T, bIn=-D+T, fIn=D-T, PL=P-T/2, PR=P+T/2, lin=.025;

  /* ================= VỎ NHÀ TẦNG 1 ================= */
  const out1=[[-W,0],[doorX[0],0],[doorX[0],doorH],[doorX[1],doorH],[doorX[1],0],[W,0],[W,H1],[-W,H1]];
  XT(g1,'trav','front',D-T,out1,[wArch,wOval],T,0); XT(g1,'plaster','front',D-T-lin,out1,[wArch,wOval],lin);
  XT(g1,'trav','side',W,rect(-D,D-T,0,H1),[wR1],T,2); XT(g1,'plaster','side',W-T,rect(-D,D-T,0,H1),[wR1],lin);
  B(g1,'trav',-W,-W+T,0,H1,-D,D-T,2); B(g1,'plaster',wIn,wIn+lin,0,H1,bIn,fIn); B(g1,'trav',-W+T,W-T,0,H1,-D,-D+T,0); B(g1,'plaster',wIn,eIn,0,H1,bIn,bIn+lin);
  B(g1,'plaster',PL,PR,0,H1,-1.4,fIn); B(g1,'plank',wIn,eIn,.001,.02,bIn,fIn,0); B(g1,'metal',-W-.42,W+.42,-.5,-.06,-D-.37,D+.42); B(g1,'pave',-W-.46,W+.46,-.06,0,-D-.4,D+.46,0);
  /* khung cửa sổ: gỗ óc chó dày ôm ngoài, kim loại đen mảnh bên trong, kính thật */
  const win=(p,kind,pos,pts0,bars=[])=>{const o=kind==='front'?.0:.13; XT(p,'walnut',kind,pos-(kind==='front'?.02:-.13),grow(pts0,.19),[grow(pts0,.02)],kind==='front'?.17:.15,kind==='front'?0:2); XT(p,'metal',kind,pos-(kind==='front'?.13:.01),grow(pts0,.03),[grow(pts0,-.055)],.11); const g=new THREE.ShapeGeometry(shape(pts0)); if(kind==='front')g.translate(0,0,pos-.08);else g.rotateY(-Math.PI/2).translate(pos-.06,0,0); add(p,'glass',g);
    for(const[a,y0,y1]of bars)kind==='front'?B(p,'metal',a-.028,a+.028,y0,y1,pos-.12,pos-.03):B(p,'metal',pos-.11,pos-.02,y0,y1,a-.028,a+.028)};
  win(g1,'front',D,wArch,[[-3.15,.95,3.78],[-1.45,.95,3.78]]); win(g1,'front',D,wOval); win(g1,'side',W,wR1,[[-.6,.92,3.7],[1,.92,3.7]]);
  /* trụ gỗ (giữ đường viền nâu của bản vẽ) */
  for(const[x0,x1]of[[-W-.05,-W+.24],[P-.17,P+.13],[W-.24,W+.05]]){B(g1,'walnut',x0,x1,0,H1,D-.02,D+.1,1)} B(g1,'walnut',-W-.05,-W+.02,0,H1,D-.24,D+.1,1); B(g1,'walnut',W-.02,W+.05,0,H1,D-.24,D+.1,1);
  /* khung cửa chính, khoá điện tử, đèn hắt */
  B(g1,'metal',doorX[0]-.09,doorX[0]+.02,0,doorH+.1,D-.12,D+.07); B(g1,'metal',doorX[1]-.02,doorX[1]+.09,0,doorH+.1,D-.12,D+.07); B(g1,'metal',doorX[0]-.09,doorX[1]+.09,doorH-.02,doorH+.1,D-.12,D+.07);
  R0(g1,'hobglass',4.42,4.68,2.15,2.75,D,D+.05,.04); LED(g1,4.5,4.6,2.3,2.32,D+.05,D+.056);
  for(const x of[-4.42,-.12,.68,4.58].filter(x=>x!==.68)){B(g1,'metal',x-.07,x+.07,3.0,3.42,D+.02,D+.16);LED(g1,x-.05,x+.05,3.42,3.43,D+.04,D+.14);LED(g1,x-.05,x+.05,2.99,3,D+.04,D+.14);cone(g1,x,2.98,D+.03,1.5,2.7,false);cone(g1,x,3.44,D+.03,1.1,1.1,true)}
  await rest();

  /* ================= BẾP, CẦU THANG, KHO ================= */
  { const x0=wIn+lin,x1=-3.72,z0=.05,z1=fIn-lin; B(g1,'metal',x0,x1-.14,0,.14,z0+.05,z1); for(let i=0,n=4,d=(z1-z0)/4;i<n;i++)B(g1,'walnut',x0,x1-.06,.16,1.38,z0+i*d+.012,z0+(i+1)*d-.012,1); B(g1,'brass',x1-.07,x1-.045,1.2,1.225,z0+.1,z1-.1); B(g1,'marble',x0,x1,1.42,1.5,z0-.03,z1,2); B(g1,'marble',x0,x0+.03,1.5,2.35,z0,z1,2);
    R0(g1,'hobglass',x0+.22,x1-.12,1.5,1.522,1.05,2.35,.01,2); for(const z of[1.4,2.02])for(const r of[.2,.12]){const g=new THREE.RingGeometry(r-.012,r,40);g.rotateX(-Math.PI/2).translate((x0+x1)/2,1.525,z);add(g1,'glow',g)}
    LA(g1,'steel',(x0+x1)/2,1.525,2.02,[[0,0],[.19,0],[.2,.02],[.2,.2],[.19,.2],[.185,.03],[0,.03]]); B(g1,'metal',(x0+x1)/2-.02,(x0+x1)/2+.02,1.68,1.71,2.22,2.5);
    B(g1,'walnut',x0,x0+.36,2.62,2.69,z0+.1,z1-.1,2); LED(g1,x0+.03,x0+.06,2.6,2.62,z0+.15,z1-.15); for(let i=0;i<9;i++){const z=.4+i*.32,k=i%4;CY(g1,['white','jade','plum','brass'][k],x0+.18,2.69+(.14+.06*k)/2,z,.06+.012*(i%3),.05,.14+.06*k,16)}
    B(g1,'steel',x0,x0+.5,3.3,3.36,1.15,2.25); B(g1,'metal',x0,x0+.24,3.36,4.55,1.45,1.95); LED(g1,x0+.2,x0+.3,3.29,3.3,1.3,2.1); LA(g1,'steel',x0+.45,1.5,.5,[[0,0],[.1,0],[.1,.02],[.02,.03],[.02,.5],[0,.5]]) }
  { const a=bIn, st=(x0,x1,z0,z1,n,y0=0)=>{B(g1,'slate',x0,x1,y0,n*RISE-.09,z0,z1-.03,0);B(g1,'walnut',x0,x1+.07,n*RISE-.09,n*RISE,z0,z1+.07,long(x1-x0,0,z1-z0));LED(g1,x0+.05,x1-.05,n*RISE-.105,n*RISE-.092,z1-.02,z1+.01)};
    st(wIn,SX,-1.3,-.6,1); st(wIn,SX,SZ,-1.3,2); st(wIn,SX,a,SZ,3); st(SX,-2.85,a,SZ,4); st(-2.85,-2.3,a,SZ,5,5*RISE-.35); st(-2.3,-1.75,a,SZ,6,6*RISE-.35); st(-1.75,-1.2,a,SZ,7); B(g1,'slate',-1.9,-1.75,0,6*RISE-.35,a,SZ-.03);
    B(g1,'panel',-2.85,-2.3,2.4,5*RISE-.35,SZ-.1,SZ,0); B(g1,'panel',-2.3,-1.9,2.4,6*RISE-.35,SZ-.1,SZ,0); LED(g1,-2.8,-1.95,2.36,2.38,a+.05,a+.08);
    /* lan can kính cầu thang */ const pl=[[SX+.02,3*RISE+.05],[-1.2,7*RISE+.05],[-1.2,7*RISE+1.15],[SX+.02,3*RISE+1.35]]; const g=new THREE.ShapeGeometry(shape(pl)).translate(0,0,SZ+.05); add(g1,'glass',g); const rail=new THREE.CylinderGeometry(.03,.03,Math.hypot(2.2,4*RISE-.2),10).rotateZ(-Math.atan2(2.18,4*RISE-.2)).translate((SX-1.18)/2,5*RISE+1.25,SZ+.05); add(g1,'brass',rail,0) }
  /* bàn tròn trái cây */
  { const x=-1.15,z=.9; CY(g1,'walnut',x,1.43,z,.78,.78,.07,48); CY(g1,'brass',x,1.385,z,.7,.74,.025,48); LA(g1,'brass',x,0,z,[[0,0],[.42,0],[.42,.03],[.1,.07],[.055,.3],[.055,1.38],[0,1.38]]); LA(g1,'white',x,1.47,z,[[0,.01],[.16,.01],[.3,.13],[.31,.15],[.29,.15],[.15,.035],[0,.035]]);
    SP(g1,'jade',x-.42,1.6,z+.2,.15); SP(g1,'red',x+.08,1.62,z-.04,.085); SP(g1,'red',x-.1,1.62,z+.07,.08); SP(g1,'lime',x+.02,1.64,z+.12,.08); SP(g1,'lime',x+.13,1.6,z+.11,.07); for(const[m,r,t]of[['jade',.27,.06],['white',.255,.066],['red',.24,.072]])add(g1,m,new THREE.CylinderGeometry(r,r,t,28,1,false,0,Math.PI).rotateZ(Math.PI/2).rotateX(-.35).rotateY(.6).translate(x+.42,1.56,z+.26));
    for(const a of[.6,2.7,4.7]){const cx=x+Math.cos(a)*1.05,cz=z+Math.sin(a)*1.05;chair(g1,cx,cz,-a-Math.PI/2)}
    LA(g1,'metal',x,3.05,z,[[.34,0],[.33,.06],[.12,.26],[.03,.3],[0,.3]]); LA(g1,'glow',x,3.06,z,[[0,.02],[.3,.02],[.3,.0],[0,0]]); CY(g1,'metal',x,3.97,z,.008,.008,1.26,6); HL(g1,x,3.02,z) }
  function chair(p,x,z,ry,mat='velvet'){const q=new Map(buck.get(p)?Object.entries(buck.get(p)).map(([k,v])=>[k,v.length]):[]); R0(p,mat,-.27,.27,.78,.9,-.27,.27,.05,4); R0(p,mat,-.27,.27,.92,1.62,-.3,-.22,.04,4); for(const a of[-1,1])for(const b of[-1,1])CY(p,'metal',a*.23,.39,b*.23,.014,.02,.78,8); const m=new THREE.Matrix4().makeRotationY(ry).setPosition(x,p===g2?F2:0,z); for(const k in buck.get(p))buck.get(p)[k].slice(q.get(k)||0).forEach(g=>g.applyMatrix4(m)) }
  B(g2,'ceil',wIn,eIn,H1-.03,H1-.005,SZ+.05,fIn); B(g2,'ceil',-1.2,eIn,H1-.03,H1-.005,bIn,SZ+.05);

  /* ================= PHÒNG KHÁCH: TƯỜNG TIVI, BÀN ĂN ================= */
  for(let z=-1.36;z<1.3;z+=.105)B(g1,'walnut',PR,PR+.05,0,H1-.03,z,z+.07,1); B(g1,'metal',PR,PR+.012,0,H1-.03,-1.4,1.3);
  LED(g1,PR+.05,PR+.06,2.42,3.88,-1.34,-1.32); LED(g1,PR+.05,PR+.06,2.42,3.88,1.12,1.14); LED(g1,PR+.05,PR+.06,2.41,2.43,-1.34,1.14); LED(g1,PR+.05,PR+.06,3.87,3.89,-1.34,1.14);
  B(g1,'metal',PR+.05,PR+.13,2.47,3.83,-1.28,1.08); R0(g1,'walnut',PR+.05,PR+.62,.5,.92,-1.3,1.22,.03,3); LED(g1,PR+.1,PR+.5,.485,.5,-1.2,1.12); LA(g1,'plum',PR+.34,.92,.95,[[0,0],[.1,0],[.14,.12],[.07,.26],[.05,.34],[.04,.34],[0,.3]]); CY(g1,'jade',PR+.32,.97,.62,.07,.06,.1);
  { const x=2.5,z=-1, pt=superE(0,0,.68,1.65,3.2,64); { const g=ext(grow(pt,.02),[],.08).rotateX(-Math.PI/2).translate(x,1.28,z); add(g1,'walnut',g,2) } { const g=ext(grow(pt,-.03),[],.02).rotateX(-Math.PI/2).translate(x,1.262,z); add(g1,'brass',g,2) }
    for(const s of[-1,1]){B(g1,'metal',x-.4,x+.4,0,.03,z+s*1.05-.09,z+s*1.05+.09);B(g1,'metal',x-.05,x+.05,.03,1.27,z+s*1.05-.05,z+s*1.05+.05)}
    LA(g1,'red',x,1.36,z,[[0,0],[.27,0],[.31,.05],[.31,.2],[.29,.2],[.28,.06],[0,.05]]); LA(g1,'red',x,1.56,z,[[.3,0],[.26,.05],[.1,.09],[.03,.095],[.04,.14],[0,.15]]); for(const s of[-1,1])R0(g1,'red',x-.05,x+.05,1.5,1.53,z+s*.35-.05,z+s*.35+.05,.012,2);
    for(const dz of[-1.05,-.1,.92])for(const s of[-1,1]){const px=x+s*.4,pz=z+dz+.08;LA(g1,'white',px,1.36,pz,[[0,.005],[.17,.012],[.2,.03],[.19,.032],[0,.02]]);LA(g1,'plum',px,1.375,pz,[[0,.005],[.1,.008],[.12,.022],[0,.012]]);LA(g1,'smoke',px-s*.13,1.36,pz-.24,[[0,0],[.05,0],[.05,.004],[.007,.012],[.007,.12],[.055,.18],[.05,.28]],14);chair(g1,x+s*1.02,pz,s>0?-Math.PI/2:Math.PI/2)}
    LA(g1,'jade',x+.02,1.36,z-.62,[[0,.01],[.1,.01],[.17,.1],[.16,.1],[.09,.03],[0,.03]]); LA(g1,'jade',x-.05,1.36,z+.55,[[0,.01],[.1,.01],[.17,.1],[.16,.1],[.09,.03],[0,.03]]);
    for(const dz of[-.75,0,.75]){LA(g1,'brass',x,3.2,z+dz,[[.12,0],[.12,.02],[.1,.3],[.02,.34],[0,.34]]);SP(g1,'glow',x,3.2,z+dz,.075);CY(g1,'metal',x,4.05,z+dz,.007,.007,1.05,6);HL(g1,x,3.18,z+dz)} B(g1,'metal',x-.05,x+.05,H1-.08,H1-.03,z-.95,z+.95);
    B(g1,'rug',x-1.45,x+1.45,.021,.035,z-2.1,z+2.1); { const g=new THREE.PlaneGeometry(2.9,4.2).rotateX(-Math.PI/2).translate(x,.037,z); add(g1,'rug',g) } }
  curtain(g1,W-T-.1,.12,H1-.1,-2.75,-2.2,2); curtain(g1,W-T-.1,.12,H1-.1,2.5,3.1,2);
  function curtain(p,at,y0,y1,a,b,ax){const n=44,g=new THREE.PlaneGeometry(b-a,y1-y0,n,1),P0=g.attributes.position;for(let i=0;i<P0.count;i++){const u=P0.getX(i);P0.setZ(i,Math.sin(u*34)*.05+Math.sin(u*13)*.02)}g.computeVertexNormals();if(ax===2)g.rotateY(-Math.PI/2).translate(at,(y0+y1)/2,(a+b)/2);else g.translate((a+b)/2,(y0+y1)/2,at);add(p,'linen',g);const h=g.clone();add(p,'linen',flip(h))}
  function flip(g){g=g.index?g.toNonIndexed():g;const P0=g.attributes.position,N=g.attributes.normal;for(let i=0;i<P0.count;i+=3){const t=[P0.getX(i),P0.getY(i),P0.getZ(i)];P0.setXYZ(i,P0.getX(i+2),P0.getY(i+2),P0.getZ(i+2));P0.setXYZ(i+2,...t)}for(let i=0;i<N.count;i++)N.setXYZ(i,-N.getX(i),-N.getY(i),-N.getZ(i));return g}
  await rest();

  /* ================= SÀN, BAN CÔNG ================= */
  const hole=rect(HX[0],HX[1],-HZ[1],-HZ[0]);
  XT(g2,'metal','flat',H1,rect(-W-.5,W+.5,-D-.55,D+.1),[hole],S); XT(g2,'plank','flat',F2+.001,rect(wIn,eIn,-fIn,-bIn),[hole],.018,0);
  B(g2,'walnut',-W-.44,W+.44,H1-.03,H1-.004,D+.12,D+.5,0); LED(g2,-W+.3,W-.3,H1-.045,H1-.03,D+.14,D+.17); for(let i=0;i<7;i++){const x=-4.3+i*1.43;CY(g2,'metal',x,H1-.035,D+.36,.055,.055,.02,16);CY(g2,'glow',x,H1-.046,D+.36,.04,.04,.006,16);HL(g2,x,H1-.07,D+.36)}
  for(let z=Z2+.02;z<D+.46;z+=.245)B(g2,'walnut',-W-.42,P-T/2,F2,F2+.03,z,z+.228,0);
  { const z=D+.38,x=-W-.3,h=1.35; B(g2,'glass',x,P-.1,F2,F2+h,z,z+.03); B(g2,'glass',x,x+.03,F2,F2+h,Z2,z); B(g2,'metal',x-.02,P-.1,F2+h,F2+h+.045,z-.02,z+.05); B(g2,'metal',x-.02,x+.05,F2+h,F2+h+.045,Z2,z); B(g2,'metal',x-.02,P-.1,F2,F2+.12,z-.015,z+.045); B(g2,'metal',x-.015,x+.045,F2,F2+.12,Z2,z); LED(g2,x+.1,P-.2,F2+.03,F2+.045,z-.03,z-.016) }
  /* ghế nằm và chậu cây ban công */
  R0(g2,'linen',-2.9,-2.1,F2+.32,F2+.5,1.5,3.1,.07); { const g=R0(g2,'linen',-.4,.4,-.09,.09,-.55,.55,.07); g.rotateX(.85).translate(-2.5,F2+.82,1.28) } B(g2,'walnut',-2.95,-2.05,F2+.22,F2+.31,1.2,3.15,2); for(const a of[-2.88,-2.12])for(const b of[1.4,3.05])B(g2,'metal',a-.025,a+.025,F2+.03,F2+.22,b-.025,b+.025); CY(g2,'marble',-1.65,F2+.55,2.6,.24,.24,.04,28); CY(g2,'brass',-1.65,F2+.28,2.6,.02,.02,.5,8); SP(g2,'white',-1.65,F2+.62,2.6,.06);
  pot(g2,-4.75,F2+.03,3.2,.3,.55); fronds(g2,-4.75,F2+.55,3.2,13,1.15,.9); pot(g2,-.25,F2+.03,3.35,.24,.42); fronds(g2,-.25,F2+.42,3.35,11,.85,1);
  function pot(p,x,y,z,r,h,mat='metal'){LA(p,mat,x,y,z,[[0,0],[r*.72,0],[r,h],[r*.9,h],[r*.88,h-.06],[0,h-.06]]);CY(p,'soil',x,y+h-.05,z,r*.88,r*.88,.02,20)}
  /* tàu lá: dải cong dán ảnh lá */
  function fronds(p,x,y,z,n,len,bend=1,rise=1.2){for(let i=0;i<n;i++){const a=i*2.4+rnd()*.5,l=len*(.75+rnd()*.4),el=rise*(.55+rnd()*.55),g=new THREE.PlaneGeometry(1,1,7,2),P0=g.attributes.position,w=l*.3;let px=0,py=0;const sx=[],sy=[];for(let k=0;k<=7;k++){const t=k/7,an=el-bend*1.75*t*t-.1*t;sx.push(px);sy.push(py);px+=Math.cos(an)*l/7;py+=Math.sin(an)*l/7}
      for(let k=0;k<P0.count;k++){const t=Math.round((P0.getX(k)+.5)*7),v=P0.getY(k),ww=w*Math.sin(Math.min(1,.25+t/5)*1.57);P0.setXYZ(k,sx[t],sy[t]-Math.abs(v)*ww*.35,v*ww)}g.computeVertexNormals();g.rotateY(a).translate(x,y,z);add(p,'frond',g)}}

  /* tường cửa trượt, tường bên */
  XT(g2,'panel','front',Z2-T,rect(-W,P-T/2,F2,R),[rect(SD[0],SD[1],SY[0],SY[1])],T,1); XT(g2,'plaster','front',Z2-T-lin,rect(wIn,PL,F2,R),[rect(SD[0],SD[1],SY[0],SY[1])],lin);
  B(g2,'metal',SD[0]-.06,SD[1]+.06,SY[1],SY[1]+.09,Z2-.1,Z2+.24); B(g2,'metal',SD[0]-.06,SD[1]+.06,SY[0]-.1,SY[0],Z2-.1,Z2+.24); B(g2,'metal',SD[0]-.07,SD[0],SY[0]-.1,SY[1]+.09,Z2-.1,Z2+.06); B(g2,'metal',SD[1],SD[1]+.07,SY[0]-.1,SY[1]+.09,Z2-.1,Z2+.06); B(g2,'bark',0,0,0,0,0,0);
  B(g2,'trav',-W,-W+T,F2,R,-D,Z2-T,2); B(g2,'plaster',wIn,wIn+lin,F2,R,bIn,Z2-T); B(g2,'trav',wIn,eIn,F2,R,-D,-D+T,0); B(g2,'plaster',wIn,eIn,F2,R,bIn,bIn+lin);
  XT(g2,'panel','side',W,rect(-D,D-T,F2,R),[taper],T,2); XT(g2,'plaster','side',W-T,rect(-D,D-T,F2,R),[taper],lin); win(g2,'side',W,taper,[[-.1,F2+1.68,F2+3.42]]);
  { const o=[[-D+T,F2],[B1[0],F2],[B1[0],BH],[B1[1],BH],[B1[1],F2],[B2[0],F2],[B2[0],BH],[B2[1],BH],[B2[1],F2],[D-T,F2],[D-T,R],[-D+T,R]]; XT(g2,'plaster','side',PR,o,[],T); const o2=[[Z2,F2],[B2[0],F2],[B2[0],BH],[B2[1],BH],[B2[1],F2],[D-T,F2],[D-T,R],[Z2,R]]; XT(g2,'panel','side',PL,o2,[],.03,2); for(const b of[B1,B2])for(const x of[PL-.035,PR+.005]){B(g2,'walnut',x,x+.03,F2,BH+.09,b[0]-.08,b[0],1);B(g2,'walnut',x,x+.03,F2,BH+.09,b[1],b[1]+.08,1);B(g2,'walnut',x,x+.03,BH,BH+.09,b[0],b[1],2)} }
  /* khối phòng ngủ: nan gỗ óc chó dựng đứng */
  XT(g2,'metal','front',D-T,rect(P-T/2,W,F2,R),[rect(BW[0],BW[1],BY[0],BY[1])],T); XT(g2,'plaster','front',D-T-lin,rect(PR,eIn,F2,R),[rect(BW[0],BW[1],BY[0],BY[1])],lin);
  for(let x=P-.06;x<W-.02;x+=.148){const a=x,b=x+.1;if(b>BW[0]-.12&&a<BW[1]+.12){B(g2,'walnut',a,b,F2+.02,BY[0]-.12,D,D+.08,1);B(g2,'walnut',a,b,BY[1]+.12,R,D,D+.08,1)}else B(g2,'walnut',a,b,F2+.02,R,D,D+.08,1)}
  for(let z=D-.1;z>D-.6;z-=.148)B(g2,'walnut',W,W+.06,F2+.02,R,z-.1,z,1);
  B(g2,'metal',BW[0]-.12,BW[1]+.12,BY[1],BY[1]+.12,D-.14,D+.16); B(g2,'metal',BW[0]-.12,BW[1]+.12,BY[0]-.12,BY[0],D-.14,D+.16); B(g2,'metal',BW[0]-.12,BW[0],BY[0],BY[1],D-.14,D+.12); B(g2,'metal',BW[1],BW[1]+.12,BY[0],BY[1],D-.14,D+.12); LED(g2,BW[0],BW[1],BY[0]-.135,BY[0]-.12,D+.1,D+.12);
  await rest();

  /* ================= PHÒNG TẦNG 2 ================= */
  B(g2,'glass',-4.8,HX[1],F2,F2+1.25,HZ[1]+.02,HZ[1]+.045); B(g2,'brass',-4.8,HX[1],F2+1.25,F2+1.29,HZ[1]+.01,HZ[1]+.055); B(g2,'metal',-4.8,HX[1],F2,F2+.07,HZ[1]+.01,HZ[1]+.055);
  { const y=F2+.02, x=wIn+.1; R0(g2,'linen',x,x+.95,y+.12,y+.52,-1.62,.42,.1); R0(g2,'linen',x,x+.28,y+.4,y+1.05,-1.62,.42,.1); R0(g2,'linen',x,x+.95,y+.35,y+.75,-1.7,-1.46,.08); R0(g2,'linen',x,x+.95,y+.35,y+.75,.24,.48,.08); R0(g2,'taupe',x+.24,x+.98,y+.5,y+.66,-1.44,-.62,.07); R0(g2,'taupe',x+.24,x+.98,y+.5,y+.66,-.6,.22,.07); R0(g2,'velvet',x+.27,x+.45,y+.62,y+1.02,-1.4,-.98,.07); R0(g2,'plum',x+.27,x+.45,y+.62,y+1.0,-.2,.18,.07);
    CY(g2,'marble',-3.05,y+.44,-.6,.42,.42,.045,40); LA(g2,'brass',-3.05,y,-.6,[[0,0],[.26,0],[.26,.02],[.03,.05],[.03,.42],[0,.42]]); R0(g2,'white',-3.2,-2.95,y+.465,y+.5,-.75,-.55,.01,2); SP(g2,'jade',-2.9,y+.55,-.45,.075); {const g=new THREE.PlaneGeometry(2.7,2).rotateX(-Math.PI/2).translate(-3.1,y+.008,-.62);add(g2,'rug',g)}
    LA(g2,'metal',-1.6,y,.2,[[0,0],[.18,0],[.18,.025],[.015,.04],[.015,2.3],[0,2.3]]); LA(g2,'linen',-1.6,y+2.1,.2,[[.27,0],[.2,.38],[.195,.38],[.265,0]]); SP(g2,'glow',-1.6,y+2.25,.2,.09); HL(g2,-1.6,y+2.25,.2);
    pot(g2,-.2,y,.2,.24,.45,'white'); fronds(g2,-.2,y+.45,.2,15,1.25,.85);
    B(g2,'walnut',-3.6,-1.6,y+1.75,y+3.05,bIn+.03,bIn+.07,0); { const t=canvasTex(512,330,(c,w,h)=>{c.fillStyle='#e9dfce';c.fillRect(0,0,w,h);const P1=['#5b3a25','#1f7d62','#c0463c','#8d6bb5','#c79a55','#2b2a29'];for(let i=0;i<7;i++){c.fillStyle=P1[i%6];c.globalAlpha=.82;c.beginPath();c.ellipse(60+rnd()*400,60+rnd()*220,40+rnd()*70,30+rnd()*70,rnd()*3,0,7);c.fill()}c.globalAlpha=1;c.strokeStyle='#2b2a29';c.lineWidth=3;for(let i=0;i<3;i++){c.beginPath();c.moveTo(30,80+i*80);c.bezierCurveTo(170,rnd()*330,330,rnd()*330,480,90+i*70);c.stroke()}}); def('art',{map:t,roughness:.9},1,{uv:1}); add(g2,'art',new THREE.PlaneGeometry(1.86,1.16).translate(-2.6,y+2.4,bIn+.075)); cone(g2,-2.6,y+3.95,bIn+.08,1.7,1.8,false); B(g2,'brass',-2.95,-2.25,y+3.95,y+3.99,bIn+.03,bIn+.14) } }
  /* ================= PHÒNG NGỦ ================= */
  { const y=F2+.02; for(let x=PR+.35;x<eIn-.05;x+=.12)B(g2,'walnut',x,x+.08,y,R-.03,bIn+.02,bIn+.06,1); { const a=[];for(let i=0;i<=32;i++){const t=i/32*Math.PI;a.push([3.8+1.02*Math.cos(t),F2+1.05+1.45*Math.sin(t)])} XT(g2,'velvet','front',bIn+.09,a,[],.12); XT(g2,'glow','front',bIn+.065,grow(a,.045),[a],.02); for(let i=1;i<6;i++){const x=2.8+i*.34,h=1.45*Math.sqrt(Math.max(0,1-((x-3.8)/1.02)**2));B(g2,'metal',x-.006,x+.006,F2+1.05,F2+1.04+h,bIn+.21,bIn+.214)} }
    B(g2,'walnut',2.7,eIn-.03,y+.3,y+.55,bIn+.12,-.68,2); B(g2,'metal',3.0,eIn-.3,y,y+.3,-2.9,-1); LED(g2,2.8,eIn-.1,y+.285,y+.3,-.72,-.7); LED(g2,2.72,2.74,y+.285,y+.3,bIn+.2,-.72); R0(g2,'white',2.75,eIn-.06,y+.55,y+.95,bIn+.2,-.74,.1); R0(g2,'linen',2.71,eIn-.03,y+.82,y+1.05,-2.35,-.7,.1); R0(g2,'velvet',2.7,eIn-.02,y+.86,y+1.08,-1.35,-.85,.09); for(const x of[2.95,3.88]){R0(g2,'white',x,x+.82,y+.95,y+1.2,-2.95,-2.5,.11);R0(g2,'taupe',x+.12,x+.7,y+1.0,y+1.32,-2.62,-2.42,.08)}
    B(g2,'walnut',2.08,2.6,y+.35,y+.75,bIn+.08,-2.75,0); LA(g2,'brass',2.34,y+.75,-3.02,[[0,0],[.1,0],[.1,.015],[.012,.03],[.012,.32],[0,.32]]); SP(g2,'glow',2.34,y+1.16,-3.02,.1); HL(g2,2.34,y+1.16,-3.02);
    {const g=new THREE.PlaneGeometry(3,2.6).rotateX(-Math.PI/2).translate(3.2,y+.008,-.5);add(g2,'rug',g)}
    const h=[];for(let i=0;i<=24;i++){const t=Math.PI/2+i/24*Math.PI;h.push([eIn-.03+.75*Math.cos(t),-1.75+.75*Math.sin(t)])} XT(g2,'marble','flat',F2+1.07,h,[],.07,2); CY(g2,'brass',4.5,F2+.53,1.75,.03,.03,1.06,12); chair(g2,3.75,1.75,Math.PI/2,'taupe'); pot(g2,4.55,F2+1.14,1.45,.09,.16,'white'); fronds(g2,4.55,F2+1.28,1.45,9,.34,1); R0(g2,'white',4.35,4.6,F2+1.14,F2+1.17,1.85,2.15,.01,2);
    B(g2,'steel',PR+.03,PR+.05,y+.5,y+2.9,-.55,.75); B(g2,'brass',PR+.028,PR+.045,y+.46,y+2.94,-.59,.79); curtain(g2,D-T-.12,F2+.1,R-.12,.7,1.22,0); curtain(g2,D-T-.12,F2+.1,R-.12,4.26,4.78,0) }
  /* dây LED quanh trần của bản vẽ thành hộp đèn hắt */
  for(const[p,x0,x1,z0,z1,y]of[[g1,wIn+lin,PL,SZ+.1,fIn-lin,H1],[g1,PR,eIn-lin,bIn+lin,fIn-lin,H1],[g2,wIn+lin,PL,bIn+lin,Z2-T-lin,R],[g2,PR,eIn-lin,bIn+lin,fIn-lin,R]]){const d=.2,h=.1;for(const[a,b,c0,e]of[[x0,x1,z0,z0+d],[x0,x1,z1-d,z1],[x0,x0+d,z0+d,z1-d],[x1-d,x1,z0+d,z1-d]])B(p,'ceil',a,b,y-.03-h,y-.03,c0,e);
    LED(p,x0+d,x1-d,y-.075,y-.045,z0+d,z0+d+.02);LED(p,x0+d,x1-d,y-.075,y-.045,z1-d-.02,z1-d);LED(p,x0+d,x0+d+.02,y-.075,y-.045,z0+d,z1-d);LED(p,x1-d-.02,x1-d,y-.075,y-.045,z0+d,z1-d)}

  /* ================= MÁI ================= */
  B(roof,'metal',-W-.6,W+.55,R,R+.34,D+.5,D+.6); B(roof,'metal',-W-.6,W+.55,R,R+.34,-D-.2,-D-.1); B(roof,'metal',-W-.6,-W-.5,R,R+.34,-D-.1,D+.5); B(roof,'metal',W+.45,W+.55,R,R+.34,-D-.1,D+.5); B(roof,'gravel',-W-.5,W+.45,R+.12,R+.2,-D-.1,D+.5); B(roof,'panel',-W-.5,W+.45,R,R+.03,-D-.1,D+.5,0); B(roof,'ceil',wIn,PL,R-.012,R-.001,bIn,Z2-T); B(roof,'ceil',PR,eIn,R-.012,R-.001,bIn,fIn);
  for(let i=0;i<4;i++){const x=-4.4+i*1.35;CY(roof,'glow',x,R-.006,2.3,.05,.05,.01,16);HL(roof,x,R-.05,2.3)} LED(roof,-W-.3,W+.3,R-.012,R,D+.42,D+.44);
  for(let i=0;i<3;i++){const x=.75+i*1.42,m=new THREE.Matrix4().makeRotationX(.32).setPosition(x,R+.62,.6);const g=new THREE.PlaneGeometry(1.32,2.1).rotateX(-Math.PI/2).translate(0,.031,0).applyMatrix4(m);add(roof,'solar',g);const f=add(roof,'metal',new THREE.BoxGeometry(1.36,.055,2.14));f.applyMatrix4(m);B(roof,'steel',x-.03,x+.03,R+.2,R+.9,-.28,-.22);B(roof,'steel',x-.03,x+.03,R+.2,R+.36,1.4,1.46)}
  { const x=-2.8,z=-.2,y=R+.2; LA(roof,'white',x,y,z,[[0,0],[.26,0],[.26,.05],[.12,.1],[.07,2.55],[0,2.6]]); const n=new THREE.SphereGeometry(.17,20,14).scale(.8,.8,2.1).translate(x,y+2.6,z+.12); add(roof,'white',n); add(rotor,'white',new THREE.SphereGeometry(.17,20,14).scale(1,1,1.1).translate(0,0,.02));
    for(let i=0;i<4;i++){const n=12,g=new THREE.PlaneGeometry(1,1,2,n),P0=g.attributes.position;for(let k=0;k<P0.count;k++){const t=P0.getY(k)+.5,u=P0.getX(k),w=.5*Math.sin(Math.PI*Math.pow(t,.62))*(1-.25*t)+.07,tw_=1.05-.8*t;P0.setXYZ(k,u*w*Math.cos(tw_)+.05*Math.sin(t*3),.12+t*1.28,u*w*Math.sin(tw_))}g.computeVertexNormals();g.rotateZ(i*Math.PI/2);add(rotor,'blade',g)} }
  await rest();

  /* ================= CỬA MỞ ĐƯỢC ================= */
  const mv=n=>movers.filter(m=>m.name===n).map(m=>m.obj);
  { const g=mv('cửa ra vào')[0],w=doorX[1]-doorX[0]-.05; B(g,'walnut',-w,0,.03,doorH-.03,-.065,.065,1); for(let i=1;i<7;i++)B(g,'metal',-w+i*w/7-.006,-w+i*w/7+.006,.03,doorH-.03,.064,.069); for(const s of[1,-1]){B(g,'brass',-w+.1,-w+.14,.9,2.6,s*.11-.015,s*.11+.015);for(const y of[1.05,2.45])B(g,'brass',-w+.11,-w+.13,y-.01,y+.01,Math.min(0,s*.11),Math.max(0,s*.11))} }
  for(const[n,x0]of[['cửa trượt cánh trái',0],['cửa trượt cánh phải',0]]){const g=mv(n)[0],w=n.includes('trái')?-2.25-SD[0]:SD[1]+2.35,b=.075; B(g,'metal',0,w,SY[0],SY[0]+b*1.4,0,.07);B(g,'metal',0,w,SY[1]-b,SY[1],0,.07);B(g,'metal',0,b,SY[0],SY[1],0,.07);B(g,'metal',w-b,w,SY[0],SY[1],0,.07);B(g,'glass',b,w-b,SY[0]+b,SY[1]-b,.028,.042);const hx=n.includes('trái')?.16:w-.16;B(g,'brass',hx-.012,hx+.012,SY[0]+1.4,SY[0]+2.2,.07,.1)}
  for(const[n,b]of[['cửa phòng ngủ',B1],['cửa ra ban công',B2]]){const g=mv(n)[0],w=b[1]-b[0]-.04; B(g,'walnut',-.045,.045,.04,3.16,-w-.02,-.02,1); for(const s of[1,-1]){B(g,'brass',s*.08-.012,s*.08+.012,1.45,1.48,-w+.06,-w+.26);B(g,'metal',s*.046-.003,s*.046+.003,.3,2.9,-w*.5-.01,-w*.5+.01)}}
  mv('cửa sổ phòng ngủ').forEach((g,i)=>{const s=i?-1:1,w=(BW[1]-BW[0])/2-.02,h=BY[1]-BY[0]-.02,a=s>0?0:-w,b=a+w; B(g,'walnut',a,b,-h/2,-h/2+.1,-.05,.05,0);B(g,'walnut',a,b,h/2-.1,h/2,-.05,.05,0);B(g,'walnut',a,a+.1,-h/2,h/2,-.05,.05,1);B(g,'walnut',b-.1,b,-h/2,h/2,-.05,.05,1);for(let y=-h/2+.14;y<h/2-.1;y+=.085){const q=B(g,'walnut',-(w-.2)/2,(w-.2)/2,-.045,.045,-.008,.008,0);q.rotateX(-.7).translate(a+w/2,y,0)}});
  { const g=mv('cửa kho')[0],w=.9; B(g,'panel',0,w,.03,2.37,-.025,.035,1); B(g,'brass',w-.12,w-.1,1.0,1.4,.05,.07) }

  /* ================= TIVI ================= */
  const tvM=wave(new THREE.MeshBasicMaterial({map:TV.tex}),1), tvS=new THREE.Mesh(new THREE.PlaneGeometry(2.3,1.3).rotateY(Math.PI/2),tvM); tvS.position.set(PR+.135,3.15,-.1); put2(g1,tvS); tvS.userData.tv=true; taps.push(tvS);

  /* ================= SÂN VƯỜN ================= */
  const Y=-.55, pool=[-10.6,-2.2,6.6,10.9], lawn=superE(0,-2.6,13,11,9,80);
  XT(yard,'grass','flat',Y-.24,lawn,[rect(pool[0],pool[1],-pool[3],-pool[2])],.25); XT(rim,'metal','flat',Y-.26,grow(lawn,.06),[grow(lawn,-.02)],.29);
  B(yard,'gravel',-W-1.15,W+1.15,Y,Y+.03,-D-1.15,D+.4,0); B(yard,'pave',-W-.2,W+.2,Y,Y+.28,D+.46,D+2.3,0); LED(yard,-W+.1,W-.1,Y+.2,Y+.215,D+2.3,D+2.31);
  for(let i=0;i<7;i++)R0(yard,'pave',2.35,4.3,Y,Y+.07,D+2.5+i*.92,D+3.2+i*.92,.03,2);
  { const[a,b,c0,d]=pool,k=.42; B(yard,'pave',a-k,b+k,Y,Y+.08,c0-k,c0,0);B(yard,'pave',a-k,b+k,Y,Y+.08,d,d+k,0);B(yard,'pave',a-k,a,Y,Y+.08,c0,d,2);B(yard,'pave',b,b+k,Y,Y+.08,c0,d,2); const q=Y-1.25; B(yard,'tile',a,b,q-.05,q,c0,d);B(yard,'tile',a-.05,a,q,Y,c0,d);B(yard,'tile',b,b+.05,q,Y,c0,d);B(yard,'tile',a,b,q,Y,c0-.05,c0);B(yard,'tile',a,b,q,Y,d,d+.05); LED(yard,a+.3,b-.3,Y-.32,Y-.28,c0+.005,c0+.02); LED(yard,a+.3,b-.3,Y-.32,Y-.28,d-.02,d-.005); add(yard,'water',new THREE.PlaneGeometry(b-a,d-c0).rotateX(-Math.PI/2).translate((a+b)/2,Y-.13,(c0+d)/2)) }
  for(const x of[-8.6,-6.4]){const z=5; R0(yard,'linen',x-.42,x+.42,Y+.36,Y+.52,z-.9,z+.75,.06);const g=R0(yard,'linen',-.42,.42,-.08,.08,-.5,.5,.06);g.rotateX(.8).translate(x,Y+.82,z-1.2);B(yard,'walnut',x-.46,x+.46,Y+.26,Y+.35,z-1.2,z+.8,2);for(const s of[-.4,.4])for(const q of[-1,.7])B(yard,'metal',x+s-.03,x+s+.03,Y,Y+.26,z+q-.03,z+q+.03)} CY(yard,'marble',-7.5,Y+.42,4.6,.28,.28,.05,28);CY(yard,'metal',-7.5,Y+.2,4.6,.03,.03,.4,8);
  /* đèn sân thấp */
  for(const[x,z]of[[1.9,6.6],[4.75,8.4],[1.9,10.2],[4.75,12],[-11.4,8.8],[-1.5,8.8],[7.6,4.4]]){CY(yard,'metal',x,Y+.35,z,.05,.05,.7,14);CY(yard,'glow',x,Y+.66,z,.052,.052,.05,14);HL(yard,x,Y+.62,z);const m=new THREE.Mesh(new THREE.PlaneGeometry(3,3).rotateX(-Math.PI/2),poolG);m.position.set(x,Y+.075,z);m.renderOrder=2;put2(yard,m)}
  /* chậu lớn cạnh cửa, cọ, cây tán */
  pot(yard,4.75,Y+.28,D+1.5,.36,.75); fronds(yard,4.75,Y+1,D+1.5,17,1.5,.9); pot(yard,1.7,Y+.28,D+1.4,.3,.6); fronds(yard,1.7,Y+.85,D+1.4,14,1.15,1);
  function palm(x,z,h,lean){const n=10;let p0=V(x,Y,z);for(let i=0;i<n;i++){const t=(i+1)/n,p1=V(x+lean*t*t,Y+h*t,z+lean*.4*t*t),d=p1.clone().sub(p0),l=d.length(),g=new THREE.CylinderGeometry(.15-.055*t,.17-.055*t+(i?0:.07),l*1.06,12);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize())).translate((p0.x+p1.x)/2,(p0.y+p1.y)/2,(p0.z+p1.z)/2);add(yard,'bark',g,1);p0=p1}fronds(yard,p0.x,p0.y,p0.z,26,3.4,1.05,1.25)}
  palm(-11.6,4.6,7.2,-.7);palm(-11.2,12.1,5.6,.6);palm(9.6,-3.6,8.4,.8);palm(8.4,10.6,5.2,-.4);
  /* lá thật: nhiều tấm lá nhỏ hướng ra ngoài tán */
  const lp=[]; const blob=(x,y,z,rx,ry,rz,n,s,hue)=>{for(let i=0;i<n;i++){const u=rnd()*2-1,a=rnd()*6.283,q=Math.sqrt(1-u*u),d=V(q*Math.cos(a),u,q*Math.sin(a)),r=.72+rnd()*.32;lp.push([V(x+d.x*rx*r,y+d.y*ry*r,z+d.z*rz*r),V(d.x/rx,d.y/ry+.25,d.z/rz).normalize(),s*(.7+rnd()*.6),hue,.55+.45*(u*.5+.5)])}};
  const slab=(x0,x1,y1,z0,z1,n,s,h)=>{for(let i=0;i<n;i++){const f=rnd(),q=V(x0+rnd()*(x1-x0),Y+rnd()*(y1-Y),z0+rnd()*(z1-z0)),d=V(0,0,0);if(f<.42){q.y=y1;d.y=1}else if(f<.72){q.z=z1;d.z=1}else if(f<.86){q.x=x0;d.x=-1}else{q.x=x1;d.x=1}lp.push([q,d,s*(.7+rnd()*.6),h,.45+.55*(q.y-Y)/(y1-Y)])}B(yard,'soil',x0+.1,x1-.1,Y,y1-.1,z0+.1,z1-.1)};
  const tree=(x,z,h,r)=>{CY(yard,'bark',x,Y+h*.5,z,.2,.11,h,12);for(const[a,l]of[[0,.8],[2.1,.9],[4.2,.7]]){const g=new THREE.CylinderGeometry(.035,.075,r*1.1,8).translate(0,r*.55,0).rotateZ(l).rotateY(a).translate(x,Y+h*.72,z);add(yard,'bark',g,1)}blob(x,Y+h+.5*r,z,r,r*.72,r,190,1.05,0);blob(x+r*.65,Y+h*.95,z+r*.25,r*.62,r*.5,r*.62,90,.95,1);blob(x-r*.6,Y+h+.1,z-r*.35,r*.6,r*.5,r*.6,90,.95,0)};
  tree(9.4,5.8,3.6,2);tree(-9.6,-3.4,4.4,2.5);tree(6.2,-6.4,4,2.1);tree(-3.6,-6.9,3.4,1.8);
  slab(-12.3,12.3,1.1,-8.3,-7.6,420,.6,0);slab(11.5,12.3,.9,-7.4,1.8,200,.6,1);slab(-12.4,-11.7,.9,-7.4,2.6,200,.6,1); for(const[x,z,r]of[[-5.9,4.35,.42],[6,4.3,.5],[6.1,2.6,.38],[6.05,-1.4,.45],[-6,1.6,.45],[-6.1,-1.4,.5],[6.6,6.2,.36],[1.1,7.6,.34],[5.6,9.9,.38]]){blob(x,Y+r*.85,z,r,r*.9,r,46,.42,(x>0)|0);SP(yard,'soil',x,Y+r*.7,z,r*.7)} for(let i=0;i<9;i++)blob(-W-.75,Y+.2,-3+i*.75,.3,.24,.3,12,.36,1);
  await rest();
  flush();
  { const g=new THREE.PlaneGeometry(1,1),im=new THREE.InstancedMesh(g,get('leaf',yard),lp.length),o=new THREE.Object3D(),C0=new THREE.Color();lp.forEach(([p,d,s,h,b],i)=>{o.position.copy(p);o.lookAt(p.clone().add(d).add(V(jit(.55),jit(.4),jit(.55))));o.rotateZ(rnd()*6.28);o.scale.setScalar(s);o.updateMatrix();im.setMatrixAt(i,o.matrix);C0.setHSL(h?.17:.2,h?.42:.3,.42+b*.36+jit(.05));im.setColorAt(i,C0)});im.castShadow=im.receiveShadow=true;im.frustumCulled=false;put2(yard,im) }
  { const g=new THREE.BufferGeometry(),v=[],nn=[],uv=[];for(let k=0;k<3;k++){const a=k*2.1,x=Math.cos(a)*.05,z=Math.sin(a)*.05,bx=Math.sin(a)*.018,bz=-Math.cos(a)*.018;v.push(x-bx,0,z-bz,x+bx,0,z+bz,x*2.3,.16+k*.03,z*2.3);nn.push(0,1,0,0,1,0,0,1,0);uv.push(0,0,1,0,.5,1)}g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nn,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));def('blades',{color:0xffffff,side:THREE.DoubleSide,roughness:1,envMapIntensity:.55},1,{uv:1});
    const pos=[];while(pos.length<6500){const x=jit(12.6),z=2.6+jit(10.6);if(Math.abs(x)<W+1.2&&z>-D-1.2&&z<D+2.4)continue;if(x>pool[0]-.5&&x<pool[1]+.5&&z>pool[2]-.5&&z<pool[3]+.5)continue;if(x>2.3&&x<4.35&&z>5.9&&z<12.4&&((z-6)%.92)<.72)continue;pos.push([x,z])}
    const im=new THREE.InstancedMesh(g,get('blades',yard),pos.length),o=new THREE.Object3D(),C0=new THREE.Color();pos.forEach(([x,z],i)=>{o.position.set(x,Y,z);o.rotation.y=rnd()*6;o.scale.setScalar(.55+rnd()*.8);o.updateMatrix();im.setMatrixAt(i,o.matrix);C0.setHSL(.23+jit(.03),.34,.13+rnd()*.1);im.setColorAt(i,C0)});im.receiveShadow=true;im.frustumCulled=false;put2(yard,im) }
  /* bãi cỏ xa, tan vào chân trời (chỉ khi không dùng camera) */
  const farT=canvasTex(512,512,(c,w,h)=>{const g=c.createRadialGradient(w/2,h/2,w*.1,w/2,h/2,w*.5);g.addColorStop(0,'#fff');g.addColorStop(.3,'#fff');g.addColorStop(1,'#000');c.fillStyle=g;c.fillRect(0,0,w,h)}), farG=defs.grass.o.map.clone(); farG.repeat.set(30,30); farG.needsUpdate=true;
  const farM=new THREE.MeshStandardMaterial({map:farG,alphaMap:farT,transparent:true,roughness:1,envMap:env,envMapIntensity:.5}); farM.userData.ei=.5;envMats.push(farM);wave(farM,1,1,0,1);
  const fg=new THREE.ShapeGeometry(shape(superE(0,0,75,75,2,80),[grow(lawn,-.03)])); {const p=fg.attributes.position,u=fg.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)/150+.5,p.getY(i)/150+.5)} const far=new THREE.Mesh(fg.rotateX(-Math.PI/2),farM);far.position.y=Y-.002;far.receiveShadow=true;far.renderOrder=-5;far.layers.set(2);scene.add(far);
  /* quầng sáng bóng đèn */
  const hm=[]; for(const[p,L0]of halo){const m=wave(new THREE.PointsMaterial({map:glowTex,size:1.15,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}),1,p===yard?1:0);hm.push(m);put2(p,new THREE.Points(new THREE.BufferGeometry().setFromPoints(L0),m))}
  /* bụi sáng xoáy theo sóng */
  const PN=900,pg=new THREE.BufferGeometry(),sd=new Float32Array(PN*4);for(let i=0;i<PN*4;i++)sd[i]=rnd();pg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(PN*3),3));pg.setAttribute('sd',new THREE.BufferAttribute(sd,4));
  const dust=new THREE.Points(pg,new THREE.ShaderMaterial({uniforms:{uW,uT,uG,uS:{value:1}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexShader:`attribute vec4 sd;uniform float uW,uT,uS;varying float vA;void main(){float a=sd.x*6.283+uT*(1.1+sd.w*1.6)+uW*.35;float r=mix(4.6,8.6,sd.y)+sin(uT*2.+sd.z*20.)*.4;float y=uW+(sd.z-.35)*3.4+pow(sd.w,6.)*3.;vec3 p=vec3(cos(a)*r*1.05,max(y,-.5),sin(a)*r*.86);vec4 m=modelViewMatrix*vec4(p,1.);vA=smoothstep(3.,0.,abs(y-uW))*(.4+.6*sin(uT*9.+sd.x*40.));gl_Position=projectionMatrix*m;gl_PointSize=uS*(.05+.11*pow(sd.w,3.))*projectionMatrix[1][1]/gl_Position.w;}`,fragmentShader:`uniform float uG;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.72,.34)*2.,smoothstep(.5,.0,d)*vA*uG);}`}));dust.frustumCulled=false;dust.visible=false;house.add(dust);dust.renderOrder=9;
  /* va chạm thêm cho đồ mới */
  const sol=[],col=(x0,x1,z0,z1,y0,h=2.2)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(x1-x0,h,z1-z0));m.position.set((x0+x1)/2,y0+h/2,(z0+z1)/2);m.visible=false;(y0>4?g2:yard).add(m);sol.push(m)};
  col(-4.8,-3.75,-1.7,.5,F2);col(-3.4,-2.7,-.95,-.25,F2);col(-2.95,-2.05,.95,3.15,F2);col(-4.8,HX[1],HZ[1],HZ[1]+.06,F2);col(...pool,Y);col(-9.1,-5.9,3.6,5.8,Y);
  if(renderer.compileAsync){setLayers(true,true);try{await renderer.compileAsync(scene,cam)}catch{}setLayers(!state.real||WV.e<1,state.real)}
  return{yard,rim,sky,skyU,far,envMats,emits,hm,dust,coneM,coneMy,poolG,nrm,sol,water:get('water',yard),tris:()=>renderer.info.render.triangles};
}
const poolG=new THREE.MeshBasicMaterial({map:canvasTex(128,128,(c,w)=>{const g=c.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);g.addColorStop(0,'rgb(255,190,110)');g.addColorStop(.3,'rgb(120,82,42)');g.addColorStop(1,'#000');c.fillStyle=g;c.fillRect(0,0,w,w)}),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}); wave(poolG,1,1);

/* ---------- nút Bản vẽ / Trải nghiệm ---------- */
let busy=false;
async function setReal(on){ if(busy||on===!!state.real)return; busy=true; document.body.classList.add('busyR');
  try{ if(on&&!villa){ $('brew').hidden=false; await nap(50); villa=await buildVilla(); $('brew').hidden=true } }
  catch(e){ $('brew').hidden=true; busy=false; document.body.classList.remove('busyR'); toast('Máy này không dựng nổi bản trải nghiệm.'); console.error(e); return }
  if(state.cut)setCut(0); state.real=on; markReal(); setLayers(true,true); villa.dust.visible=true; untw(WV); WV.on=1; uG.value=0; tw(uG,'value',1,.35);
  const d=calm?.8:on?4.4:3; WV.w=on?-1.4:14.6; tw(WV,'w',on?14.6:-1.4,d,.1,t=>t<.5?2*t*t*.9+.1*t:1-((-2*t+2)**2)/2); tw(WV,'e',on?1:0,d*.8,d*.12,io);
  if(state.mode==='orbit'&&!state.ar&&!calm){ const y=view.yaw; tw(view,'yaw',y+(on?.75:-.75),d+.5,0,io); tw(view,'pitch',on?-.13:-.2,d,0,io); fit(); tw(view,'dist',homeDist*(on?1.12:1),d,0,io) }
}
/* sóng chạy xong: tắt bản còn lại */
function waveEnd(){ const on=state.real; if(WV.on===1){WV.on=2;tw(uG,'value',0,.6);return} WV.on=0;WV.w=on?99:-3;WV.e=on?1:0;setLayers(!on,on);villa.dust.visible=false;busy=false;document.body.classList.remove('busyR');dirty=true }
function markReal(){ const r=!!state.real; document.body.classList.toggle('real',r); $('sw').setAttribute('aria-checked',r); $('swT').textContent=r?'Trải nghiệm':'Bản vẽ' }
/* mỗi khung: ánh sáng, trời, nước, sóng */
function villaStep(dt){ uT.value+=dt; uW.value=WV.w; if(WV.on){dirty=true;if(!TW.some(w=>w.o===(WV.on===1?WV:uG)))waveEnd()} if(!villa)return; const v=villa,e=WV.e,n=mixN,led=fx.led;
  v.yard.scale.setScalar(Math.max(.001,fx.grow)); v.sky.position.copy(cam.position); v.sky.visible=!state.ar&&e>.001; v.far.visible=!state.ar; v.rim.visible=state.ar; v.skyU.uA.value=e; v.skyU.uN.value=n; v.nrm.offset.set(uT.value*.012,uT.value*.008);
  if(e>0){ const L0=(a,b)=>a+(b-a)*e; hemi.intensity=L0(hemi.intensity,.55-.2*n); sun.intensity=L0(sun.intensity,4.1-3.5*n); sun.color.lerp(tint.set(n>.5?0x93a8ff:0xffcf9c),e); ledLights.forEach(l=>l.intensity=L0(l.intensity,led*(5.5+9*n))) }
  const ei=.85-.68*n; if(Math.abs(ei-(v.ei??9))>.004){v.ei=ei;for(const m of v.envMats)m.envMapIntensity=m.userData.ei*ei}
  const g=.12+led*.95; for(const m of v.emits)m.color.setRGB(g,.6*g+.02,.3*g+.02); const k=led*(.22+.78*n); v.coneM.opacity=Math.min(1,k);v.coneM.color.setScalar(1.7); v.poolG.opacity=k*.7; for(const m of v.hm)m.opacity=led*(.3+.6*n);
  v.dust.material.uniforms.uS.value=innerHeight*renderer.getPixelRatio()/(1)*(state.ar?1:1); TV.step(dt) }

const fs=require('fs');const FT=eval(fs.readFileSync('../src/tracker.js','utf8')+';FloorTracker');
let src=fs.readFileSync('simtest.js','utf8');src=src.slice(0,src.indexOf('function run('));eval(src.replace(/^const FT=.*\n/,'').replace(/const (N|S)=/g,'var $1='));
const W=216,H=384,f0=H/2/Math.tan(35*Math.PI/180);
const Rm=(y,p,r)=>FT.mul(FT.mul(FT.exp(0,y,0),FT.exp(p,0,0)),FT.exp(0,0,r));
const [,,name,mode,amp,tiles]=process.argv;const tf=tex(11,+amp),tw=tex(77,90),boxes=[[-2.9,-2.2,0,.6,-2.6,-1.2],[2.2,2.9,0,.8,-3.4,-2]];
let s=9;const rn=()=>{s=(s*16807)%2147483647;return s/2147483647-.5};
// góc thật có rung tay 4-9 Hz; ảnh đã qua chống rung nên chỉ còn một phần độ rung
const base=t=>{const ez=Math.min(1,t/1.5);if(mode==='still')return{C:[.015*Math.sin(t*1.3),1.35+.012*Math.sin(t*1.7),.015*Math.cos(t)],a:[.03*Math.sin(t*.8),-.62+.025*Math.sin(t*.6),.01*Math.sin(t*.7)]};
  const a=ez*(t>.75?(t-.75)*.5:0);return{C:[1.6*Math.sin(a)+.02*Math.sin(t*4.5)*ez,1.35+.02*Math.sin(t*9)*ez,-1.6+1.6*Math.cos(a)],a:[a+.03*Math.sin(t*3),-.62+.03*Math.sin(t*2.3),.02*Math.sin(t*2.9)]}};
const sh=t=>[.006*Math.sin(t*31)+.004*Math.sin(t*47+1),.006*Math.sin(t*37+2)+.004*Math.sin(t*53),.005*Math.sin(t*41+.5)];
const F=360,img=[],gyr=[];const out=fs.openSync(`${name}.raw`,'w');
for(let i=0;i<F;i++){const t=i/30,b=base(t),k=sh(t),R=Rm(b.a[0]+.35*k[0],b.a[1]+.35*k[1],b.a[2]+.35*k[2]),C=b.C;img.push({R,C});const T=new FT(W,H,f0),g=new Uint8Array(W*H);
  for(let v=0;v<H;v++)for(let u=0;u<W;u++){const d=T.ray(u,v,R);let bb=1e9,c=120;if(d[1]<0){const t=-C[1]/d[1];bb=t;const X=C[0]+d[0]*t,Z=C[2]+d[2]*t;c=130+S(tf,X/1.3,Z/1.3)*Math.min(1,3/t);if(tiles){const a=((X/.6)%1+1)%1,e=((Z/.6)%1+1)%1;if(a<.012||e<.012)c-=45}}
    for(const[ax,wall]of[[0,3],[0,-3],[2,2],[2,-5]]){const t=(wall-C[ax])/d[ax];if(t>0&&t<bb){bb=t;c=150+S(tw,(C[ax?0:2]+d[ax?0:2]*t)/2,(C[1]+d[1]*t)/2)}}
    for(const[x0,x1,y0,y1,z0,z1]of boxes){let a=-1e9,e=1e9;for(const[o,q,l,h]of[[C[0],d[0],x0,x1],[C[1],d[1],y0,y1],[C[2],d[2],z0,z1]]){const p=(l-o)/q,r=(h-o)/q;a=Math.max(a,Math.min(p,r));e=Math.min(e,Math.max(p,r))}if(a<e&&a>0&&a<bb){bb=a;c=90+S(tw,(C[0]+d[0]*a+C[1]+d[1]*a)/.8,(C[2]+d[2]*a+C[1]+d[1]*a)/.8)}}
    g[v*W+u]=Math.max(0,Math.min(255,c+rn()*7))}fs.writeSync(out,g)}
for(let i=0;i<F*4+40;i++){const t=i/120,b=base(t),k=sh(t);gyr.push(Rm(b.a[0]+k[0]+rn()*.003,b.a[1]+k[1]+rn()*.003,b.a[2]+k[2]+rn()*.003))}
fs.writeFileSync(`${name}.json`,JSON.stringify({W,H,f0,img,gyr}));

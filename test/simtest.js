const FT=eval(require('fs').readFileSync('tracker.js','utf8')+';FloorTracker');
const N=512;function tex(seed,amp){let a=new Float32Array(N*N),s=seed;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(const[o,k]of[[8,.5],[32,.8],[96,.8],[256,.45]]){const g=Float32Array.from({length:o*o},r);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N*o,v=y/N*o,i=u|0,j=v|0,fx=u-i,fy=v-j,G=(p,q)=>g[(q%o)*o+p%o];a[y*N+x]+=k*amp*((G(i,j)*(1-fx)+G(i+1,j)*fx)*(1-fy)+(G(i,j+1)*(1-fx)+G(i+1,j+1)*fx)*fy-.5)}}return a}
const S=(t,u,v)=>{u=((u%1)+1)%1*N;v=((v%1)+1)%1*N;const i=u|0,j=v|0,fx=u-i,fy=v-j,q=(a,b)=>t[(b%N)*N+a%N];return(q(i,j)*(1-fx)+q(i+1,j)*fx)*(1-fy)+(q(i,j+1)*(1-fx)+q(i+1,j+1)*fx)*fy};
function run(name,{amp=60,ferr=1,lat=2,speed=.5,walk='circle',tiles=false,gn=.0015,gyro=true}={}){
  const W=216,H=384,f0=H/2/Math.tan(35*Math.PI/180),tf=tex(11,amp),tw=tex(77,90),boxes=[[-2.9,-2.2,0,.6,-2.6,-1.2],[2.2,2.9,0,.8,-3.4,-2]];let s=5;const rn=()=>{s=(s*16807)%2147483647;return s/2147483647-.5};
  const Rm=(y,p,r)=>FT.mul(FT.mul(FT.exp(0,y,0),FT.exp(p,0,0)),FT.exp(0,0,r));
  const F=390,pose=i=>{const t=i/30,ez=Math.min(1,t/1.5);let C,R;const bob=.02*Math.sin(t*9)*ez,sw=.02*Math.sin(t*4.5)*ez;
    if(walk==='circle'){const a=ez*(t-.75>0?(t-.75)*speed:0);C=[1.6*Math.sin(a)+sw,1.35+bob,-1.6+1.6*Math.cos(a)];R=Rm(a+.03*Math.sin(t*3),-.62+.03*Math.sin(t*2.3),.02*Math.sin(t*2.9))}
    else{C=[.6*Math.sin(t*.7)+sw,1.3+bob+.25*Math.sin(t*.5),-.5*Math.sin(t*.4)];R=Rm(.5*Math.sin(t*.9),-.6+.15*Math.sin(t*1.1),.05*Math.sin(t))}return{C,R}};
  const render=(C,R)=>{const g=new Float32Array(W*H),T=new FT(W,H,f0);for(let v=0;v<H;v++)for(let u=0;u<W;u++){const d=T.ray(u,v,R);let b=1e9,c=120;if(d[1]<0){const t=-C[1]/d[1];b=t;const X=C[0]+d[0]*t,Z=C[2]+d[2]*t;c=130+S(tf,X/1.3,Z/1.3)*Math.min(1,3/t);if(tiles){const a=((X/.4)%1+1)%1,e=((Z/.4)%1+1)%1;if(a<.02||e<.02)c-=55}}
      for(const[ax,wall]of[[0,3],[0,-3],[2,2],[2,-5]]){const t=(wall-C[ax])/d[ax];if(t>0&&t<b){b=t;c=150+S(tw,(C[ax?0:2]+d[ax?0:2]*t)/2,(C[1]+d[1]*t)/2)}}
      for(const[x0,x1,y0,y1,z0,z1]of boxes){let a=-1e9,e=1e9;for(const[o,q,l,h]of[[C[0],d[0],x0,x1],[C[1],d[1],y0,y1],[C[2],d[2],z0,z1]]){const p=(l-o)/q,r=(h-o)/q;a=Math.max(a,Math.min(p,r));e=Math.min(e,Math.max(p,r))}if(a<e&&a>0&&a<b){b=a;c=90+S(tw,(C[0]+d[0]*a+C[1]+d[1]*a)/.8,(C[2]+d[2]*a+C[1]+d[1]*a)/.8)}}
      g[v*W+u]=c+rn()*5}return g};
  const tr=new FT(W,H,f0*ferr);let qPrev=null,errs=[],ce=[],tm=0,mn=999,p0;
  for(let i=0;i<F;i++){const{C,R}=pose(i),G=FT.mul(pose(i+lat).R,FT.exp(rn()*gn*2,rn()*gn*2,rn()*gn*2)),img=render(C,R);if(i===0){tr.reset(G,1.3)}
    const dR=qPrev&&gyro?FT.mul(FT.T(qPrev),G):null;qPrev=G;const t0=performance.now();const k=tr.process(img,dR,gyro?G:null);tm+=performance.now()-t0;mn=Math.min(mn,k);
    if(i===0){const r=tr.ray(W/2,H/2),k=-1.3/r[1];p0=[r[0]*k,0,r[2]*k];const rt=new FT(W,H,f0).ray(W/2,H/2,R),q=-C[1]/rt[1];run.w=[C[0]+rt[0]*q,0,C[2]+rt[2]*q]}
    const A=tr.proj(p0),B=new FT(W,H,f0).proj(run.w,R,C);if(A&&B)errs.push(Math.hypot(A[0]-B[0],A[1]-B[1]));}
  const so=[...errs].sort((a,b)=>a-b);console.log(name.padEnd(26),'lệch(px/216):  tb',(errs.reduce((a,b)=>a+b,0)/errs.length).toFixed(1),' p95',so[so.length*.95|0]?.toFixed(1),' cuối',errs.at(-1)?.toFixed(1),' minGood',mn,' ms/khung',(tm/F).toFixed(1))}
const T={a:()=>run('đi vòng 1 vòng'),b:()=>run('nhìn quanh',{walk:'look'}),c:()=>run('gạch men mờ vân',{amp:14,tiles:true}),d:()=>run('sai tiêu cự +8%',{ferr:1.08}),e:()=>run('sai tiêu cự -10%',{ferr:.9}),f:()=>run('không gyro',{gyro:false}),g:()=>run('trễ gyro 130ms',{lat:4})};for(const k of process.argv[2])T[k]();
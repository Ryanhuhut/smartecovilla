/* Bám sàn bằng camera + gyro, không cần ARCore: theo dõi các điểm góc trong ảnh, giải vị trí máy.
   Toạ độ: mét, y hướng lên, sàn y=0. Camera nhìn theo -z. R là ma trận 3x3 (theo hàng) camera -> thế giới. */
class FloorTracker{
  constructor(w,h,f){Object.assign(this,{w,h,f,cx:w/2,cy:h/2,R:[1,0,0,0,1,0,0,0,1],C:[0,1.3,0],vel:[0,0,0],pts:[],prev:null,n:0,good:0,sr:.006,sc:.01,tilt:[0,0],anchor:null,f0:f})}
  reset(R,height=1.3){this.R=R.slice();this.C=[0,height,0];this.vel=[0,0,0];this.pts=[];this.prev=null;this.n=0;this.good=0;this.tilt=[0,0];this.lock=false}
  static mul(A,B){const o=Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++)o[i*3+j]=A[i*3]*B[j]+A[i*3+1]*B[3+j]+A[i*3+2]*B[6+j];return o}
  static T(A){return[A[0],A[3],A[6],A[1],A[4],A[7],A[2],A[5],A[8]]}
  static exp(x,y,z){const a=Math.hypot(x,y,z);if(a<1e-9)return[1,-z,y,z,1,-x,-y,x,1];const c=Math.cos(a),s=Math.sin(a),k=1-c;x/=a;y/=a;z/=a;return[c+x*x*k,x*y*k-z*s,x*z*k+y*s,y*x*k+z*s,c+y*y*k,y*z*k-x*s,z*x*k-y*s,z*y*k+x*s,c+z*z*k]}
  static log(R){const c=Math.min(1,Math.max(-1,(R[0]+R[4]+R[8]-1)/2)),a=Math.acos(c),k=a<1e-6?.5:a/(2*Math.sin(a));return[(R[7]-R[5])*k,(R[2]-R[6])*k,(R[3]-R[1])*k]}
  pyr(g){const L=[{w:this.w,h:this.h,d:g}];for(let l=1;l<4;l++){const s=L[l-1],w=s.w>>1,h=s.h>>1,d=new Float32Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=2*y*s.w+2*x;d[y*w+x]=(s.d[i]+s.d[i+1]+s.d[i+s.w]+s.d[i+s.w+1])*.25}L.push({w,h,d})}return L}
  cam(P,R,C){const x=P[0]-C[0],y=P[1]-C[1],z=P[2]-C[2];return[R[0]*x+R[3]*y+R[6]*z,R[1]*x+R[4]*y+R[7]*z,R[2]*x+R[5]*y+R[8]*z]}
  proj(P,R=this.R,C=this.C){const p=this.cam(P,R,C);if(p[2]>-.05)return null;return[this.cx-this.f*p[0]/p[2],this.cy+this.f*p[1]/p[2]]}
  ray(u,v,R=this.R){const x=(u-this.cx)/this.f,y=-(v-this.cy)/this.f,l=Math.hypot(x,y,1),a=x/l,b=y/l,c=-1/l;return[R[0]*a+R[1]*b+R[2]*c,R[3]*a+R[4]*b+R[5]*c,R[6]*a+R[7]*b+R[8]*c]}
  /* Lucas-Kanade nhiều tầng, bù chênh sáng */
  lk(A,B,x0,y0,gx,gy){const r=4,N=(2*r+1)**2,I=this._I||(this._I=new Float32Array(N)),X=this._X||(this._X=new Float32Array(N)),Y=this._Y||(this._Y=new Float32Array(N));let dx=gx-x0,dy=gy-y0,err=99;
    for(let l=3;l>=0;l--){const a=A[l],b=B[l],s=1/(1<<l),px=(x0+.5)*s-.5,py=(y0+.5)*s-.5;if(px<r+2||py<r+2||px>a.w-r-3||py>a.h-r-3){if(l)continue;return null}
      const ix=px|0,iy=py|0,fx=px-ix,fy=py-iy,w=a.w,d=a.d,at=i=>(d[i]*(1-fx)+d[i+1]*fx)*(1-fy)+(d[i+w]*(1-fx)+d[i+w+1]*fx)*fy;let k=0,m=0,sxx=0,sxy=0,syy=0,mx=0,my=0;
      for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++,k++){const q=(iy+j)*w+ix+i;I[k]=at(q);m+=I[k];X[k]=(at(q+1)-at(q-1))*.5;Y[k]=(at(q+w)-at(q-w))*.5;mx+=X[k];my+=Y[k]}
      m/=N;mx/=N;my/=N;for(k=0;k<N;k++){X[k]-=mx;Y[k]-=my;I[k]-=m;sxx+=X[k]*X[k];sxy+=X[k]*Y[k];syy+=Y[k]*Y[k]}
      const det=sxx*syy-sxy*sxy;if(det<1e-2*N){if(l)continue;return null}
      let ux=dx*s,uy=dy*s;for(let it=0;it<10;it++){const qx=px+ux,qy=py+uy;if(!(qx>r+1&&qy>r+1&&qx<b.w-r-2&&qy<b.h-r-2)){if(l)break;return null}
        const jx=qx|0,jy=qy|0,gx=qx-jx,gy=qy-jy,D=b.d,W=b.w,c0=(1-gx)*(1-gy),c1=gx*(1-gy),c2=(1-gx)*gy,c3=gx*gy;let bx=0,by=0,M=0,e=0,V=this._V||(this._V=new Float32Array(N));k=0;
        for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++,k++){const q=(jy+j)*W+jx+i;V[k]=D[q]*c0+D[q+1]*c1+D[q+W]*c2+D[q+W+1]*c3;M+=V[k]}M/=N;
        for(k=0;k<N;k++){const t=I[k]-V[k]+M;bx+=t*X[k];by+=t*Y[k];e+=Math.abs(t)}err=e/N;const ax=(syy*bx-sxy*by)/det,ay=(sxx*by-sxy*bx)/det;ux+=ax;uy+=ay;if(ax*ax+ay*ay<4e-4)break}
      dx=ux/s;dy=uy/s}
    const con=Math.sqrt((this._s=0,X.reduce((a,_,k)=>a+I[k]*I[k],0))/N);if(err>3+con*.45)return null;return[x0+dx,y0+dy]}
  /* góc Shi-Tomasi, mỗi ô lưới lấy một điểm tốt nhất */
  detect(L,max){const{w,h}=this,d=L[0].d,cs=Math.round(Math.max(w,h)/16),gw=Math.ceil(w/cs),gh=Math.ceil(h/cs),occ=new Uint8Array(gw*gh);for(const p of this.pts)occ[(p.v/cs|0)*gw+(p.u/cs|0)]=1;const out=[];
    for(let gy=0;gy<gh;gy++)for(let gx=0;gx<gw;gx++){if(occ[gy*gw+gx])continue;let best=60,bu=0,bv=0;for(let y=Math.max(9,gy*cs);y<Math.min(h-9,(gy+1)*cs);y+=2)for(let x=Math.max(9,gx*cs);x<Math.min(w-9,(gx+1)*cs);x+=2){let a=0,b=0,c=0;for(let j=-3;j<=3;j+=1)for(let i=-3;i<=3;i+=1){const q=(y+j)*w+x+i,X=(d[q+1]-d[q-1])*.5,Y=(d[q+w]-d[q-w])*.5;a+=X*X;b+=X*Y;c+=Y*Y}const s=(a+c)/2-Math.sqrt((a-c)*(a-c)/4+b*b);if(s>best){best=s;bu=x;bv=y}}
      if(bu)out.push([best,bu,bv])}
    out.sort((a,b)=>b[0]-a[0]);const first=this.n===0;for(const[,u,v]of out.slice(0,Math.max(0,max-this.pts.length))){const r=this.ray(u,v);let t=r[1]<-.06?-this.C[1]/r[1]:99,rho,s;if(t<7){rho=1/t;s=rho*(first?.08:.2)}else{rho=.3;s=.25}this.pts.push({u,v,O:this.C.slice(),r,rho,s2:s*s,bad:0,age:0})}}
  /* giữ nhà luôn đứng thẳng: chỉnh độ nghiêng chậm theo trọng lực, xoay cả bản đồ điểm quanh máy nên hình không giật */
  level(G,dt){const F=FloorTracker,a=Math.min(1,dt/.3),k=Math.min(1,dt/.7);
    /* so hướng 'lên' của hai bên, bỏ qua lệch hướng la bàn */ const g=[G[3],G[4],G[5]],R=this.R,U=[R[0]*g[0]+R[1]*g[1]+R[2]*g[2],R[3]*g[0]+R[4]*g[1]+R[5]*g[2],R[6]*g[0]+R[7]*g[1]+R[8]*g[2]],ex=-U[2],ez=U[0];
    this.tilt[0]+=(ex-this.tilt[0])*a;this.tilt[1]+=(ez-this.tilt[1])*a;const D=F.exp(this.tilt[0]*k,0,this.tilt[1]*k),C=this.C,ro=v=>[D[0]*v[0]+D[1]*v[1]+D[2]*v[2],D[3]*v[0]+D[4]*v[1]+D[5]*v[2],D[6]*v[0]+D[7]*v[1]+D[8]*v[2]];
    this.R=F.mul(D,this.R);this.vel=ro(this.vel);for(const p of this.pts){const o=ro([p.O[0]-C[0],p.O[1]-C[1],p.O[2]-C[2]]);p.O=[o[0]+C[0],o[1]+C[1],o[2]+C[2]];p.r=ro(p.r)}
    const A=this.anchor;if(A){const d=ro([A[0]-C[0],-C[1],A[2]-C[2]]);if(d[1]<-.15*C[1]){const q=-C[1]/d[1];A[0]=C[0]+d[0]*q;A[2]=C[2]+d[2]*q}}}
  P(p){const k=1/p.rho;return[p.O[0]+p.r[0]*k,p.O[1]+p.r[1]*k,p.O[2]+p.r[2]*k]}
  /* gray: Float32Array w*h; dR: ma trận xoay thêm theo gyro kể từ khung trước (hệ camera) hoặc null; G: hướng tuyệt đối của máy theo cảm biến */
  process(gray,dR,G,dt=1/30){const F=FloorTracker,L=this.pyr(gray);if(!this.prev){this.detect(L,110);this.prev=L;this.n=1;this.good=this.pts.length;return this.good}
    const Rp=dR?F.mul(this.R,dR):this.R.slice();
    /* nhìn ngang hoặc ngẩng lên thì không còn thấy sàn: đứng yên tại chỗ, chỉ xoay theo gyro; cúi xuống thì bám lại */
    const down=Rp[5]; if(this.lock?down>.04:down<-.1){this.lock=!this.lock;this.calm=0;if(!this.lock)this.pts=[]} if(this.lock){this.vel=[0,0,0];this.pts=[];this.R=Rp;if(G)this.level(G,dt);this.n++;this.good=99;this.prev=L;return 99}
    const Cp=this.C.map((c,i)=>c+this.vel[i]*.85),keep=[];
    for(const p of this.pts){p.P=this.P(p);const a=this.proj(p.P,Rp,Cp),b=this.proj(p.P);if(!a||!b)continue;const q=this.lk(this.prev,L,p.u,p.v,p.u+a[0]-b[0],p.v+a[1]-b[1]);if(!q||q[0]<8||q[1]<8||q[0]>this.w-9||q[1]>this.h-9)continue;p.u=q[0];p.v=q[1];keep.push(p)}
    this.pts=keep;let R=Rp.slice(),C=Cp.slice(),f=this.f;const wr=dR?1/(this.sr**2):1/(.05**2),wc=1/(this.sc**2);
    if(keep.length>=8){for(let it=0;it<8;it++){const H=new Float64Array(36),g=new Float64Array(6),k=it<3?6:2.2;
        for(const p of keep){const c=this.cam(p.P,R,C);if(c[2]>-.05){p.e=99;continue}const iz=1/c[2],u=this.cx-f*c[0]*iz,v=this.cy+f*c[1]*iz,e=[p.u-u,p.v-v],a=[-f*iz,0,f*c[0]*iz*iz],b=[0,f*iz,-f*c[1]*iz*iz],q=[p.P[0]-C[0],p.P[1]-C[1],p.P[2]-C[2]];
          const J=[];for(const m of[a,b]){const n=[m[0]*R[0]+m[1]*R[1]+m[2]*R[2],m[0]*R[3]+m[1]*R[4]+m[2]*R[5],m[0]*R[6]+m[1]*R[7]+m[2]*R[8]];J.push([n[1]*q[2]-n[2]*q[1],n[2]*q[0]-n[0]*q[2],n[0]*q[1]-n[1]*q[0],-n[0],-n[1],-n[2],n[0],n[1],n[2]])}
          const kr=-1/(p.rho*p.rho),ju=(J[0][6]*p.r[0]+J[0][7]*p.r[1]+J[0][8]*p.r[2])*kr,jv=(J[1][6]*p.r[0]+J[1][7]*p.r[1]+J[1][8]*p.r[2])*kr;p.ju=ju;p.jv=jv;
          const s=.36,A=s+ju*ju*p.s2,B=ju*jv*p.s2,D=s+jv*jv*p.s2,de=A*D-B*B,ia=D/de,ib=-B/de,id=A/de,m2=e[0]*e[0]*ia+2*e[0]*e[1]*ib+e[1]*e[1]*id,m=Math.sqrt(m2);p.e=m;p.eu=e[0];p.ev=e[1];
          const wt=it<3?(m<k?1:k/m):(m<k*2.2?(1-(m/(k*2.2))**2)**2:0);if(!wt)continue;
          for(let i=0;i<6;i++){const x=wt*(J[0][i]*ia+J[1][i]*ib),y=wt*(J[0][i]*ib+J[1][i]*id);g[i]+=x*e[0]+y*e[1];for(let j=0;j<=i;j++)H[i*6+j]+=x*J[0][j]+y*J[1][j]}}
        const lr=F.log(F.mul(Rp,F.T(R)));for(let i=0;i<3;i++){H[i*7]+=wr;g[i]+=wr*lr[i];H[(i+3)*7]+=wc;g[i+3]+=wc*(Cp[i]-C[i])}
        const d=F.chol(H,g);if(!d)break;R=F.mul(F.exp(d[0],d[1],d[2]),R);C=C.map((c,i)=>c+d[i+3]);if(it>4&&Math.hypot(...d)<1e-5)break}
      let ok=0;for(const p of keep){p.age++;if(p.e<4){ok++;p.bad=0;const i=1/p.s2,r=1/(1.6*1.6),I=i+(p.ju*p.ju+p.jv*p.jv)*r,n=p.rho+(p.ju*p.eu+p.jv*p.ev)*r/I;p.rho=Math.min(8,Math.max(.05,n));p.s2=Math.max(1/I,(p.rho*.004)**2);/* điểm nằm sát sàn thì kéo về đúng mặt sàn, giữ độ cao và tỉ lệ không trôi */ const y=p.O[1]+p.r[1]/p.rho;if(p.r[1]<-.06&&Math.abs(y)<.09){const J=-p.r[1]/(p.rho*p.rho),q=1/(.01*.01),I2=1/p.s2+J*J*q;p.rho=Math.max(.05,p.rho-J*y*q/I2);p.s2=1/I2}}else p.bad+=p.e>8?2:1}
      this.good=ok;if(ok>=12&&ok>keep.length*.45&&Math.hypot(C[0]-this.C[0],C[1]-this.C[1],C[2]-this.C[2])<.2&&C[1]>.25&&C[1]<2.6){this.vel=C.map((c,i)=>c-this.C[i]);const v=Math.hypot(...this.vel);if(v>.12)this.vel=this.vel.map(x=>x*.12/v);this.R=R;this.C=C;this.pts=keep.filter(p=>p.bad<3)}else{this.R=Rp;this.vel=[0,0,0];this.pts=[]}}
    else{this.good=keep.length;this.R=Rp;this.vel=this.vel.map(x=>x*.5);if(keep.length<4)this.pts=[]}
    if(G)this.level(G,dt);
    this.n++;if(this.pts.length<75&&(this.n%3===0||this.pts.length<30))this.detect(L,110);this.prev=L;return this.good}
  static chol(H,g){const n=6,L=new Float64Array(36);for(let i=0;i<n;i++)for(let j=0;j<=i;j++){let s=H[i*n+j];for(let k=0;k<j;k++)s-=L[i*n+k]*L[j*n+k];if(i===j){if(s<=0)return null;L[i*7]=Math.sqrt(s)}else L[i*n+j]=s/L[j*7]}const y=[];for(let i=0;i<n;i++){let s=g[i];for(let k=0;k<i;k++)s-=L[i*n+k]*y[k];y[i]=s/L[i*7]}const x=Array(n);for(let i=n-1;i>=0;i--){let s=y[i];for(let k=i+1;k<n;k++)s-=L[k*n+i]*x[k];x[i]=s/L[i*7]}return x}
}

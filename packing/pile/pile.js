'use strict';
// Position-based dynamics. Integrate in world space, solve in the rotating bag.
function pileRun({list,degrees=90,seconds=1.2,grip=.55}){
 const {sin,cos,abs,min,max,sqrt,floor}=Math;
 const D=[54,24,34],dt=.01,ticks=330,rad=1.65,diam=4;
 const bodies=[],nodes=[],edges=[],tets=[],hard=[],boxes=[];
 for(const item of list){
  const {id,x,y,z,w,h,d,g,tilt=0}=item;
  const size=[w,h,d],p=[x+w/2,y+h/2,z+d/2],fixed=id==='cam'||item.restrained;
  const rigid=['bottle','pouch','book'].includes(id);
  const sheet=!rigid&&h===4,r=sheet?2:rad;
  const n=sheet?[9,1,7]:size.map(a=>max(2,Math.round(a/3.3))),stride=[1,n[0],n[0]*n[1]];
  const start=nodes.length,body={...item,start,p,size,n,r,sheet,fixed:!!fixed,rigid};
  bodies.push(body);
  if(fixed){boxes.push(body);body.count=0;continue}
  if(rigid)hard.push(body);
  const count=body.count=n[0]*n[1]*n[2];
  const stiff=id==='jeans'?.32:id==='towel'?.2:.105;
  for(let k=0;k<n[2];k++)for(let j=0;j<n[1];j++)for(let i=0;i<n[0];i++){
   const grid=[i,j,k],q=grid.map((t,a)=>n[a]===1?0:(t/(n[a]-1)-.5)*(size[a]-2*r));
   const off=[q[0]*cos(tilt)-q[1]*sin(tilt),q[0]*sin(tilt)+q[1]*cos(tilt),q[2]];
   const a=nodes.length;
   nodes.push({off,grid,r,owner:start,rigid,m:count/g,point:off.map((s,b)=>s+p[b])});
   if(rigid)continue;
   if(i&&j&&k){
    // Six tetrahedra around the main diagonal, with consistent winding.
    const origin=a-1-stride[1]-stride[2],vol=(w-2*r)*(h-2*r)*(d-2*r)/((n[0]-1)*(n[1]-1)*(n[2]-1));
    for(let u=0;u<3;u++){
     const v=(u+1)%3;
     tets.push(3*origin,3*(origin+stride[u]),3*(origin+stride[u]+stride[v]),3*a,vol);
     tets.push(3*origin,3*(origin+stride[u]+stride[v]),3*(origin+stride[v]),3*a,vol)
    }
   }
   function link(b,f){
    const r=nodes[b].off;
    edges.push(a,b,Math.hypot(off[0]-r[0],off[1]-r[1],off[2]-r[2]),f)
   }
   for(let ax=0;ax<3;ax++){
    if(!grid[ax])continue;
    link(a-stride[ax],.65);
    if(grid[ax]>1)link(a-2*stride[ax],stiff*.18);
    for(let b=0;b<ax;b++){
     if(grid[b]>0)link(a-stride[ax]-stride[b],stiff);
     if(grid[b]<n[b]-1)link(a-stride[ax]+stride[b],stiff)
    }
   }
  }
 }
 const N=nodes.length,P=new Float64Array(nodes.flatMap(o=>o.point)),last=P.slice(),old=P.slice();
 const data=new Float64Array(edges),inv=nodes.map(o=>o.m);
 const stride=24,plane=stride*stride,head=new Int32Array(plane*16),next=new Int32Array(N),offsets=[];
 for(let k=-1;k<2;k++)for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)offsets.push(i+stride*j+plane*k);
 const near=(a,b)=>a.owner===b.owner&&(a.rigid||abs(a.grid[0]-b.grid[0])<=1&&abs(a.grid[1]-b.grid[1])<=1&&abs(a.grid[2]-b.grid[2])<=1);
 const bucket=i=>1+floor(P[i]/diam)+stride*(1+floor(P[i+1]/diam))+plane*(1+floor(P[i+2]/diam));
 const clamp=(a,l,h)=>min(h,max(l,a));
 // Match a rigid cloud to the least-squares rotation by polar iteration.
 function rigidFit(b){
  const s=b.start,end=s+b.count;
  let x=0,y=0,z=0;
  for(let i=s;i<end;i++){x+=P[3*i];y+=P[3*i+1];z+=P[3*i+2]}
  x/=b.count;y/=b.count;z/=b.count;
  let M=[0,0,0,0,0,0,0,0,0];
  for(let i=s;i<end;i++){
   const r=nodes[i].off;
   for(let a=0;a<3;a++){M[a]+=(P[i*3]-x)*r[a];M[3+a]+=(P[i*3+1]-y)*r[a];M[6+a]+=(P[i*3+2]-z)*r[a]}
  }
  const norm=Math.hypot(...M);M=M.map(v=>v/norm);
  for(let n=0;n<8;n++){
   const [a,c,d,e,f,g,h,j,k]=M;
   const q=[f*k-g*j,g*h-e*k,e*j-f*h,d*j-c*k,a*k-d*h,c*h-a*j,c*g-d*f,d*e-a*g,a*f-c*e];
   const det=a*q[0]+c*q[1]+d*q[2];
   if(det<1e-10)throw Error('Rigid fit degenerate');
   for(let i=0;i<9;i++)M[i]=(M[i]+q[i]/det)*.5;
  }
  for(let i=s;i<end;i++){
   const r=nodes[i].off;
   for(let a=0;a<3;a++)P[i*3+a]=[x,y,z][a]+M[a*3]*r[0]+M[a*3+1]*r[1]+M[a*3+2]*r[2]
  }
 }
 function fabric(){
  for(let e=0;e<data.length;e+=4){
   const i=3*data[e],j=3*data[e+1],x=P[i]-P[j],y=P[i+1]-P[j+1],z=P[i+2]-P[j+2];
   const f=.5*data[e+3]*(1-data[e+2]/sqrt(x*x+y*y+z*z+1e-16));
   P[i]-=x*f;P[j]+=x*f;P[i+1]-=y*f;P[j+1]+=y*f;P[i+2]-=z*f;P[j+2]+=z*f;
  }
 }
 // Residual curl in a folded textile breaks the perfectly planar equilibrium.
 // Apply balanced triplet corrections along the instantaneous surface normal.
 const sheets=bodies.filter(b=>b.sheet&&!b.fixed);
 function bend(){
  for(const b of sheets)for(let row=0;row<7;row++)for(let j=1;j<8;j++){
   const i=3*(b.start+row*9+j),l=i-3,r=i+3,f=row===0?i:i-27,t=row===6?i:i+27;
   const x=P[r]-P[l],y=P[r+1]-P[l+1],z=P[r+2]-P[l+2];
   const u=P[t]-P[f],v=P[t+1]-P[f+1],w=P[t+2]-P[f+2];
   const nx=v*z-w*y,ny=w*x-u*z,nz=u*y-v*x;
   const h=sqrt(nx*nx+ny*ny+nz*nz+1e-9);
   const dist=(nx*(2*P[i]-P[l]-P[r])+ny*(2*P[i+1]-P[l+1]-P[r+1])+nz*(2*P[i+2]-P[l+2]-P[r+2]))/h;
   const a=(.16*cos((j-4)*1.4)-dist)*.028/h;
   for(let k=0;k<3;k++){
    const m=a*(k===0?nx:k===1?ny:nz);
    P[i+k]+=2*m;P[l+k]-=m;P[r+k]-=m
   }
  }
 }
 // Signed rest-volume floor limits inversion without locking the folds.
 function volume(){
  for(let e=0;e<tets.length;e+=5){
   const a=tets[e],b=tets[e+1],c=tets[e+2],d=tets[e+3];
   const x=P[b]-P[a],y=P[b+1]-P[a+1],z=P[b+2]-P[a+2];
   const X=P[c]-P[a],Y=P[c+1]-P[a+1],Z=P[c+2]-P[a+2];
   const u=P[d]-P[a],v=P[d+1]-P[a+1],w=P[d+2]-P[a+2];
   const bx=Y*w-Z*v,by=Z*u-X*w,bz=X*v-Y*u;
   const err=.67*tets[e+4]-x*bx-y*by-z*bz;
   if(err<=0)continue;
   const cx=v*z-w*y,cy=w*x-u*z,cz=u*y-v*x;
   const dx=y*Z-z*Y,dy=z*X-x*Z,dz=x*Y-y*X;
   const ax=-bx-cx-dx,ay=-by-cy-dy,az=-bz-cz-dz;
   const f=err/(ax*ax+ay*ay+az*az+bx*bx+by*by+bz*bz+cx*cx+cy*cy+cz*cz+dx*dx+dy*dy+dz*dz+1e-7);
   P[a]+=f*ax;P[a+1]+=f*ay;P[a+2]+=f*az;
   P[b]+=f*bx;P[b+1]+=f*by;P[b+2]+=f*bz;
   P[c]+=f*cx;P[c+1]+=f*cy;P[c+2]+=f*cz;
   P[d]+=f*dx;P[d+1]+=f*dy;P[d+2]+=f*dz
  }
 }
 function contacts(){
  head.fill(-1);
  for(let a=0;a<N;a++){
   const i=a*3,k=bucket(i);
   for(const delta of offsets)for(let b=head[k+delta];b>=0;b=next[b]){
    const j=b*3;
    const x=P[i]-P[j],y=P[i+1]-P[j+1],z=P[i+2]-P[j+2],ds=x*x+y*y+z*z;
    const sep=nodes[a].r+nodes[b].r;
    if(ds>=sep*sep||near(nodes[a],nodes[b]))continue;
    const len=sqrt(ds+1e-14),depth=sep-len;
    let dx=P[i]-old[i]-P[j]+old[j],dy=P[i+1]-old[i+1]-P[j+1]+old[j+1],dz=P[i+2]-old[i+2]-P[j+2]+old[j+2];
    const dot=(dx*x+dy*y+dz*z)/(ds+1e-14);
    dx-=dot*x;dy-=dot*y;dz-=dot*z;
    const fr=min(.55,grip*depth/sqrt(dx*dx+dy*dy+dz*dz+1e-12)),share=inv[a]/(inv[a]+inv[b]);
    dx=x*depth/len-fr*dx;dy=y*depth/len-fr*dy;dz=z*depth/len-fr*dz;
    P[i]+=share*dx;P[i+1]+=share*dy;P[i+2]+=share*dz;
    P[j]-=(1-share)*dx;P[j+1]-=(1-share)*dy;P[j+2]-=(1-share)*dz;
   }
   next[a]=head[k];head[k]=a
  }
 }
 function boundary(i,axis,gap){
  P[i+axis]+=gap;
  const a=i+(axis+1)%3,b=i+(axis+2)%3;
  const x=P[a]-old[a],y=P[b]-old[b],f=min(.85,grip*abs(gap)/sqrt(x*x+y*y+1e-16));
  P[a]-=f*x;P[b]-=f*y
 }
 function walls(){
  for(let i=0;i<P.length;i+=3){
   const rad=nodes[i/3].r;
   for(const b of boxes){
    let best=Infinity,gap=0,axis=0;
    for(let a=0;a<3;a++){
     const q=P[i+a]-b.p[a],d=b.size[a]/2+rad-abs(q);
     if(d<best){best=d;axis=a;gap=q<0?-d:d}
    }
    if(best>0)boundary(i,axis,gap)
   }
   for(let a=0;a<3;a++){
    const q=P[i+a],g=clamp(q,rad,D[a]-rad)-q;
    if(g)boundary(i,a,g)
   }
  }
 }
 function angle(t){
  const f=clamp((t-.24)/seconds,0,1);
  return -degrees*Math.PI/180*f*f*(3-2*f)
 }
 const frames=[],angles=[];
 function save(t){frames.push(new Float32Array(P));angles.push(angle(t))}
 save(0);
 for(let step=1;step<=ticks;step++){
  const t=step*dt,theta=angle(t),prev=angle(t-dt),back=angle(t-2*dt);
  const a=cos(prev-theta),b=sin(prev-theta),c=cos(back-theta),d=sin(back-theta);
  const gx=-981*dt*dt*sin(theta),gy=-981*dt*dt*cos(theta);
  old.set(P);
  for(let i=0;i<P.length;i+=3){
   const x=P[i]-27,y=P[i+1]-12,lx=last[i]-27,ly=last[i+1]-12;
   const u=a*x-b*y,v=b*x+a*y;
   P[i]=27+u+.992*(u-c*lx+d*ly)+gx;
   P[i+1]=12+v+.992*(v-d*lx-c*ly)+gy;
   P[i+2]+=.992*(P[i+2]-last[i+2])
  }
  last.set(old);
  for(let it=0;it<5;it++){
   fabric();bend();volume();contacts();for(const b of hard)rigidFit(b);walls()
  }
  if(!(step%2))save(t)
 }
 return {frames,angles,bodies,rad,rate:50}
}
if(typeof module!=='undefined')module.exports=pileRun;

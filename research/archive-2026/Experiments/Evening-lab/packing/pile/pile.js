'use strict';
// Position-based dynamics. Integrate in world space, solve in the rotating bag.
function pileRun(spec){
 const {list,degrees=90,seconds=1.2,grip=.55,dims:D=[54,24,34],finalOnly=false}=spec;
 const garment=typeof pileFolds==='function'?pileFolds:typeof require==='function'?require('./fold.js'):null;
 const {sin,cos,abs,min,max,sqrt,floor}=Math;
 const cx=D[0]/2,cy=D[1]/2,dt=.01,ticks=330,rad=1.65;
 const bodies=[],nodes=[],edges=[],tets=[],hard=[],boxes=[];
 for(const item of list){
  const {id,x,y,z,w,h,d,g,tilt=0}=item;
  const size=[w,h,d],p=[x+w/2,y+h/2,z+d/2],fixed=id==='cam'||item.restrained;
  const rigid=['bottle','pouch','book'].includes(id);
  const sheet=!rigid&&h===4,r=sheet?2:min(rad,.30*min(w,h,d));
  const n=sheet?[9,1,7]:size.map(a=>max(2,Math.round(a/3.3))),stride=[1,n[0],n[0]*n[1]];
  const start=nodes.length,body={...item,start,p,size,n,r,sheet,fixed:!!fixed,rigid};
  const folded=!fixed&&garment&&garment(item,start,nodes,edges,tets,list,spec);
  if(folded){bodies.push(folded);continue}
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
 if(spec.initial){
  if(spec.initial.length!==P.length||!spec.initial.every(Number.isFinite))throw Error('Invalid starting pose');
  P.set(spec.initial);last.set(P)
 }
 const data=new Float64Array(edges),inv=nodes.map(o=>o.m);
 const skin=1,diam=2*max(rad,...nodes.map(n=>n.r))+skin;
 const cells=D.map(side=>Math.ceil(side/diam)+2);
 const stride=cells[0],plane=stride*cells[1],head=new Int32Array(plane*cells[2]),next=new Int32Array(N),offsets=[];
 for(let k=-1;k<2;k++)for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)offsets.push(i+stride*j+plane*k);
 const near=(a,b)=>a.owner===b.owner&&(a.rigid||abs(a.grid[0]-b.grid[0])<=1&&abs(a.grid[1]-b.grid[1])<=1&&abs(a.grid[2]-b.grid[2])<=1);
 const clamp=(a,l,h)=>min(h,max(l,a));
 const cell=(x,k)=>clamp(1+floor(x/diam),1,cells[k]-2);
 const bucket=i=>cell(P[i],0)+stride*cell(P[i+1],1)+plane*cell(P[i+2],2);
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
  for(let n=0;n<(b.id==='book'?14:8);n++){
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
   // Illustrative bend relaxation, tuned to the independent shirt fixture
   // with nonpenetration enabled. Stiffer folds can instead settle flat.
   const a=(.16*cos((j-4)*1.4)-dist)*.01/h;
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
 // Verlet neighbor list with a 1 cm skin. Rebuild before a pair that was
 // outside this list can become active. Cells have one layer of halo padding.
 const anchor=new Float64Array(P.length),pairs=[];
 let pairCount=-1;
 function neighbors(){
  if(pairCount>=0){
   let stale=false;
   for(let i=0;i<P.length;i+=3){
    const x=P[i]-anchor[i],y=P[i+1]-anchor[i+1],z=P[i+2]-anchor[i+2];
    if(x*x+y*y+z*z>.49*.49*skin*skin){stale=true;break}
   }
   if(!stale)return;
  }
  pairCount=0;anchor.set(P);
  head.fill(-1);
  for(let a=0;a<N;a++){
   const i=a*3,k=bucket(i);
   for(const delta of offsets)for(let b=head[k+delta];b>=0;b=next[b]){
    const j=b*3;
    const x=P[i]-P[j],y=P[i+1]-P[j+1],z=P[i+2]-P[j+2],ds=x*x+y*y+z*z;
    const sep=nodes[a].r+nodes[b].r;
    if(ds>=(sep+skin)**2||near(nodes[a],nodes[b]))continue;
    pairs[pairCount++]=i;pairs[pairCount++]=j;
    pairs[pairCount++]=sep;pairs[pairCount++]=inv[a]/(inv[a]+inv[b]);
   }
   next[a]=head[k];head[k]=a
  }
 }
 function contacts(polish=false){
  neighbors();
  let peak=0;
  for(let q=0;q<pairCount;q+=4){
    const i=pairs[q],j=pairs[q+1],sep=pairs[q+2],share=pairs[q+3];
    let x=P[i]-P[j],y=P[i+1]-P[j+1],z=P[i+2]-P[j+2];
    const ds=x*x+y*y+z*z;
    if(ds>=sep*sep)continue;
    if(ds<1e-18)x=1e-9;
    const len=sqrt(max(ds,1e-18)),depth=sep-len;
    peak=max(peak,depth);
    if(polish){
     const factor=(1.65*depth+.00003)/len;
     x*=factor;y*=factor;z*=factor;
     P[i]+=share*x;P[i+1]+=share*y;P[i+2]+=share*z;
     P[j]-=(1-share)*x;P[j+1]-=(1-share)*y;P[j+2]-=(1-share)*z;
     continue;
    }
    let dx=P[i]-old[i]-P[j]+old[j],dy=P[i+1]-old[i+1]-P[j+1]+old[j+1],dz=P[i+2]-old[i+2]-P[j+2]+old[j+2];
    const dot=(dx*x+dy*y+dz*z)/(ds+1e-14);
    dx-=dot*x;dy-=dot*y;dz-=dot*z;
    const fr=min(.55,grip*depth/sqrt(dx*dx+dy*dy+dz*dz+1e-12));
    dx=x*depth/len-fr*dx;dy=y*depth/len-fr*dy;dz=z*depth/len-fr*dz;
    P[i]+=share*dx;P[i+1]+=share*dy;P[i+2]+=share*dz;
    P[j]-=(1-share)*dx;P[j+1]-=(1-share)*dy;P[j+2]-=(1-share)*dz;
  }
  return peak;
 }
 function boundary(i,axis,gap){
  P[i+axis]+=gap;
  const a=i+(axis+1)%3,b=i+(axis+2)%3;
  const x=P[a]-old[a],y=P[b]-old[b],f=min(.85,grip*abs(gap)/sqrt(x*x+y*y+1e-16));
  P[a]-=f*x;P[b]-=f*y
 }
 function walls(polish=false){
  for(let i=0;i<P.length;i+=3){
   const rad=nodes[i/3].r;
   for(const b of boxes){
    let best=Infinity,gap=0,axis=0;
    for(let a=0;a<3;a++){
     const q=P[i+a]-b.p[a],d=b.size[a]/2+rad-abs(q);
     if(d<=0){best=0;break}
     // A particle cannot fit between the case and the wall in a gap narrower
     // than its diameter. Resolve toward a feasible face instead.
     const edge=b.p[a]+(q<0?-1:1)*(b.size[a]/2+rad);
     if(d<best&&edge>=rad-1e-8&&edge<=D[a]-rad+1e-8){best=d;axis=a;gap=q<0?-d:d}
    }
    if(best>0&&gap){if(polish)P[i+axis]+=gap;else boundary(i,axis,gap)}
   }
   for(let a=0;a<3;a++){
    const q=P[i+a],g=clamp(q,rad,D[a]-rad)-q;
    if(g){if(polish)P[i+a]+=g;else boundary(i,a,g)}
   }
  }
 }
 function angle(t){
  const f=clamp((t-.24)/seconds,0,1);
  return -degrees*Math.PI/180*f*f*(3-2*f)
 }
 const frames=[],angles=[];
 // Split the position projection from the friction and momentum updates.
 // Never turn residual penetration correction into an impulse in the next
 // Verlet step. Ranking and replay consume the same projected coordinates.
 let contactError=0;
 const predicted=P.slice();
 // Confirm the actual serialized coordinates, including wall/case constraints
 // and any reintroduced penetration left by the finite projection budget.
 function residual(f){
  neighbors();
  let peak=0;
  for(let i=0;i<f.length;i+=3){
   const r=nodes[i/3].r;
   for(let a=0;a<3;a++)peak=max(peak,r-f[i+a],r+f[i+a]-D[a]);
   for(const b of boxes){
    let inside=Infinity;
    for(let a=0;a<3;a++)inside=min(inside,b.size[a]/2+r-abs(f[i+a]-b.p[a]));
    peak=max(peak,inside)
   }
  }
  for(let q=0;q<pairCount;q+=4){
   const i=pairs[q],j=pairs[q+1],x=f[i]-f[j],y=f[i+1]-f[j+1],z=f[i+2]-f[j+2];
   peak=max(peak,pairs[q+2]-sqrt(x*x+y*y+z*z))
  }
  return peak;
 }
 function save(t){
  predicted.set(P);
  walls(true);
  let gap=0;
  for(let n=0;n<200;n++){
   gap=contacts(true);walls(true);
   if(gap<.00004)break;
  }
  const f=new Float32Array(P);
  contactError=max(contactError,residual(f));
  if(!finalOnly||t===ticks*dt){frames.push(f);angles.push(angle(t))}
  for(let i=0;i<P.length;i++)last[i]+=P[i]-predicted[i];
 }
 // Transform both Verlet samples through world space into the new bag frame.
 // A moving origin contributes real inertial acceleration on all three axes.
 function advance(step,m,p,q){
  const t=step*dt;
  old.set(P);
  if(m){
   const cz=D[2]/2;
   const ox=p[9]+.992*(p[9]-q[9])-m[9],oy=p[10]+.992*(p[10]-q[10])-m[10]-981*dt*dt,oz=p[11]+.992*(p[11]-q[11])-m[11];
   for(let i=0;i<P.length;i+=3){
    const x=P[i]-cx,y=P[i+1]-cy,z=P[i+2]-cz,lx=last[i]-cx,ly=last[i+1]-cy,lz=last[i+2]-cz;
    const u=ox+1.992*(p[0]*x+p[1]*y+p[2]*z)-.992*(q[0]*lx+q[1]*ly+q[2]*lz);
    const v=oy+1.992*(p[3]*x+p[4]*y+p[5]*z)-.992*(q[3]*lx+q[4]*ly+q[5]*lz);
    const w=oz+1.992*(p[6]*x+p[7]*y+p[8]*z)-.992*(q[6]*lx+q[7]*ly+q[8]*lz);
    P[i]=cx+m[0]*u+m[3]*v+m[6]*w;
    P[i+1]=cy+m[1]*u+m[4]*v+m[7]*w;
    P[i+2]=cz+m[2]*u+m[5]*v+m[8]*w
   }
  }else{
  const theta=angle(t),prev=angle(t-dt),back=angle(t-2*dt);
  const a=cos(prev-theta),b=sin(prev-theta),c=cos(back-theta),d=sin(back-theta);
  const gx=-981*dt*dt*sin(theta),gy=-981*dt*dt*cos(theta);
  for(let i=0;i<P.length;i+=3){
   const x=P[i]-cx,y=P[i+1]-cy,lx=last[i]-cx,ly=last[i+1]-cy;
   const u=a*x-b*y,v=b*x+a*y;
   P[i]=cx+u+.992*(u-c*lx+d*ly)+gx;
   P[i+1]=cy+v+.992*(v-d*lx-c*ly)+gy;
   P[i+2]+=.992*(P[i+2]-last[i+2])
  }
  }
  last.set(old);
  for(let it=0;it<5;it++){
   fabric();bend();volume();contacts();for(const b of hard)rigidFit(b);walls()
  }
  if(!(step%2))save(t)
 }
 const path=spec.path;
 save(0);
 if(spec.live){
  let prev=spec.live,back=prev,step=0;
  frames.length=angles.length=0;
  return m=>{
   advance(++step,m,prev,back);back=prev;prev=m;
   angles.length=0;
   return frames.pop()
  }
 }
 for(let s=1;s<=ticks;s++)advance(s,path?.[s],path?.[s-1],path?.[max(0,s-2)]);
 return {frames,angles,bodies,rad,rate:50,contactError,poses:path?.filter((_,i)=>!(i%2))}
}
if(typeof module!=='undefined')module.exports=pileRun;

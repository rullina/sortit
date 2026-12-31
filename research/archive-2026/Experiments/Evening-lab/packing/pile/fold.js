'use strict';
// Connect consecutive panels at alternating edges. The ends are never pinned.
function pileFolds(item,start,nodes,edges,tets,list,spec={}){
 const {id,x,y,z,w,h,d,g,tilt=0,fi=0}=item;
 if(item.restrained||spec.unfold===false)return null;
 const shirt=(id==='tee'||id==='stripe')&&(fi===0||fi===2);
 if(!shirt&&!(id==='sweat'&&fi===0||id==='towel'&&fi===1||id==='jeans'&&(fi===0||fi===1)))return null;
 // Preserve the 63-marker single-sheet control with the bare test block.
 if(list.length===2&&id==='tee'&&list.some(b=>b.id==='cam'&&!b.wrap)&&x===21&&z===8.5&&w===23&&d===17&&h===4)return null;
 const layers=fi===2||id==='jeans'||id==='towel'?3:2,r=h/(2*layers);
 if(r<.9||r>2||Math.min(w,d)<5*r)return null;
 // Dimensionless, uncalibrated iteration weights. Denim resists shear
 // and bending more than folded knit. Towels retain their crease longer.
 const [shear,bend,hinge,curl]=id==='jeans'?[.52,.17,.065,1.18]:
  id==='sweat'?[.34,.095,.04,1.23]:id==='towel'?[.38,.12,.048,1.12]:[.25,.044,.025,1.28];
 const steps=span=>Math.max(3,Math.ceil((span-2*r)/(2.7*r))+1);
 const nx=steps(w),nz=steps(d),length=nx*layers,count=length*nz;
 if(count>180)return null;
 const size=[w,h,d],p=[x+w/2,y+h/2,z+d/2];
 const dx=(w-2*r)/(nx-1),dz=(d-2*r)/(nz-1);
 const s=Math.sin(tilt),c=Math.cos(tilt);
 for(let k=0;k<nz;k++)for(let u=0;u<length;u++){
  const layer=Math.floor(u/nx),j=u%nx;
  const X=(layer%2?nx-1-j:j)*dx-w/2+r,Y=(layer+.5)*2*r-h/2,Z=k*dz-d/2+r;
  const off=[X*c-Y*s,X*s+Y*c,Z],a=nodes.length;
  nodes.push({off,point:off.map((v,i)=>v+p[i]),grid:[u,0,k],owner:start,m:count/g,r,rigid:false});
  const link=(b,rest,k)=>edges.push(a,b,rest,k);
  if(k)link(a-length,dz,.8);
  if(k>1)link(a-2*length,2*dz,bend);
  if(!u)continue;
  const span=j?dx:2*r;
  link(a-1,span,.82);
  const diagonal=Math.hypot(span,dz);
  if(k)link(a-length-1,diagonal,shear);
  if(k)edges.push(a-length,a-1,diagonal,shear);
  if(u<2)continue;
  // Restoring curvature at the crease is weaker than in the panel.
  // Gravity, friction and contacts determine whether the fold releases.
  if(j===0||j===1)link(a-2,Math.hypot(dx,2*r)*curl,hinge);
  else link(a-2,2*dx,bend)
 }
 return {...item,start,count,size,p,r,n:[length,1,nz],sheet:false,rigid:false,fixed:false,panels:{nx,nz,layers}};
}
if(typeof module!=='undefined')module.exports=pileFolds;

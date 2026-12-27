;(() => {
  'use strict';
  const T = THREE, V = T.Vector3, PI = Math.PI, TAU = 2 * PI;
  const mat = (color, roughness=.66, metalness=.06, extra={}) =>
    new T.MeshStandardMaterial({color,roughness,metalness,...extra});
  function grain() {
    const a=new Uint8Array(128*128*4);
    let seed=638;
    for(let i=0;i<a.length;i+=4){
      seed=(1664525*seed+1013904223)>>>0;
      a[i]=a[i+1]=a[i+2]=seed>>>24;
      a[i+3]=255;
    }
    const t=new T.DataTexture(a,128,128);
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipMapLinearFilter;
    t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2,2);t.generateMipmaps=true;t.needsUpdate=true;
    return t;
  }
  function soft(w,h,d,r) {
    r=Math.min(r,.499*w,.499*h,.499*d);
    if(!r)return new T.BoxGeometry(w,h,d);
    const geo=new T.BoxGeometry(2,2,2,7,7,7);
    const a=geo.attributes.position,n=geo.attributes.normal,p=new V(),v=new V();
    const k=new V(w/2-r,h/2-r,d/2-r);
    for(let i=0;i<a.count;i++) {
      p.fromBufferAttribute(a,i);
      v.set(Math.sign(p.x),Math.sign(p.y),Math.sign(p.z));
      p.addScaledVector(v,-1/7).normalize();
      v.multiply(k).addScaledVector(p,r);
      a.setXYZ(i,v.x,v.y,v.z);n.setXYZ(i,p.x,p.y,p.z);
    }
    return geo;
  }
  class Model {
    constructor(){ this.parts=new Map() }
    add(m,g,x=0,y=0,z=0,rx=0,ry=0,rz=0){
      if(rx)g.rotateX(rx);
      if(ry)g.rotateY(ry);
      if(rz)g.rotateZ(rz);
      g.translate(x,y,z);
      if(!this.parts.has(m))this.parts.set(m,[]);
      this.parts.get(m).push(g);
    }
    box(m,w,h,d,r,...pose){this.add(m,soft(w,h,d,r),...pose)}
    cyl(m,r,h,x,y,z,rot=0,N=48){this.add(m,new T.CylinderGeometry(r,r,h,N),x,y,z,rot)}
    tor(m,r,t,x,y,z,rot=PI/2){this.add(m,new T.TorusGeometry(r,t,8,56),x,y,z,rot)}
    pipe(m,r,path,closed=false,steps=36) {
      const line=new T.CatmullRomCurve3(path.map(p=>new V(...p)),closed);
      this.add(m,new T.TubeGeometry(line,steps,r,7,closed));
    }
    lathe(m,path,N=64,alongX=false,dr=0,teeth=0){
      const geo=new T.LatheGeometry(path.map(([y,r])=>new T.Vector2(r,y)),N);
      if(teeth){
        const p=geo.attributes.position;
        for(let i=0;i<p.count;i++){
          let s=(Math.floor(i/path.length)%2===1)?1-dr:1;
          p.setXYZ(i,s*p.getX(i),p.getY(i),s*p.getZ(i));
        }
        geo.computeVertexNormals();
      }
      this.add(m,geo,0,0,0,0,0,alongX?-PI/2:0);
    }
    finish(id) {
      const obj=new T.Group();obj.name=id;
      for(const [m,parts] of this.parts){
        const g=new T.BufferGeometry(), count=parts.reduce((s,a)=>s+a.attributes.position.count,0);
        for(const k of ['position','normal','uv']){
          let n=k==='uv'?2:3,arr=new Float32Array(count*n),off=0;
          for(const part of parts){
            const a=part.attributes[k];
            if(a)arr.set(a.array,off);
            off+=part.attributes.position.count*n;
          }
          g.setAttribute(k,new T.BufferAttribute(arr,n));
        }
        const indices=[];
        let start=0;
        for(const p of parts){
          if(p.index) for(const i of p.index.array)indices.push(start+i);
          else for(let i=0;i<p.attributes.position.count;i++)indices.push(start+i);
          start+=p.attributes.position.count;
          p.dispose();
        }
        g.setIndex(indices);
        const mesh=new T.Mesh(g,m);
        mesh.castShadow=true;mesh.receiveShadow=true;
        obj.add(mesh);
      }
      const bbox=new T.Box3().setFromObject(obj),center=bbox.getCenter(new V()),size=bbox.getSize(new V());
      const [,w,d,h]=catalog[id].forms[0];
      for(const mesh of obj.children){
        mesh.geometry.translate(-center.x,-center.y,-center.z);
        mesh.geometry.scale(w/size.x,h/size.y,d/size.z);
      }
      return obj;
    }
  }
  function bottleModel(b) {
    const blue=mat(0x217f9d,.44,.18,{bumpMap:grain(),bumpScale:.008});
    const cap=mat(0x203645,.54,.1),edge=mat(0x131f2a,.64);
    const steel=mat(0xe0e8eb,.28,.42),loop=mat(0xeb5e21,.56);
    b.lathe(blue,[[-11.45,0],[-11.45,3.43],[-11.41,3.65],[-11.3,3.82],[-11.12,3.94],[-10.84,4],
      [5.02,4],[5.34,3.98],[5.62,3.91],[5.93,3.77],[6.18,3.58],[6.8,2.85],[7,2.7],[7.4,2.66],[7.6,0]],72,true);
    b.lathe(steel,[[-11.47,3.35],[-11.43,3.64],[-11.32,3.83],[-11.12,3.96],[-10.92,4],[-10.9,3.97]],72,true);
    b.lathe(edge,[[-11.5,0],[-11.5,3.16],[-11.45,3.38],[-11.41,3.32]],64,true);
    b.lathe(steel,[[7.04,2.6],[7.09,2.74],[7.21,2.76],[7.26,2.64],[7.9,2.63],[7.91,0]],64,true);
    b.lathe(edge,[[7.56,2.59],[7.58,2.87],[7.88,2.91],[8.11,2.87],[8.23,2.55]],64,true);
    b.lathe(cap,[[8.03,2.67],[8.08,2.92],[8.19,3.02],[9.96,3.02],[10.13,2.97],[10.19,2.84],[10.19,0]],64,true);
    for(let i=0;i<52;i++){
      const a=i*TAU/52;
      b.box(cap,1.37,.12,.13,0,9.05,3.014*Math.cos(a),3.014*Math.sin(a),a);
    }
    b.lathe(edge,[[10.15,2.37],[10.22,2.36],[10.24,2.26],[10.24,0]],60,true);
    b.lathe(cap,[[10.2,2.05],[10.26,2.03],[10.26,0]],60,true);
    for(const s of [-1,1]){
      b.box(edge,.72,.68,.5,.19,7.84,2.98,s*.82);
      b.cyl(steel,.15,.08,7.95,3.32,s*.82,0,18);
    }
    b.pipe(loop,.225,[[7.85,3.12,-.85],[8.35,3.48,-.86],[10.27,3.66,-.97],
      [11.24,3.04,-.67],[11.34,2.88,0],[11.21,3.04,.64],[10.15,3.55,.9],[8.65,3.45,.89],[7.85,3.12,.85]]);
  }
  function bookModel(b){
    const cover=mat(0x87283e,.61,.02,{bumpMap:grain(),bumpScale:.018});
    const hinge=mat(0x591f2e),ribbon=mat(0xe29f54,.81),elastic=mat(0x43182c,.79);
    const pages=[mat(0xfff3d4,.87),mat(0xe8d6b9,.9)];
    for(let i=0;i<12;i++) b.box(pages[+!!(i%3)],19.53+Math.cos(i)*.035,.134,13.53+Math.cos(i*1.8)*.046,.061,.02,-.735+i*.134,0);
    for(const s of [-1,1]){
      b.box(cover,19.95,.176,14,.085,0,s*.885,0);
      b.box(hinge,19.8,.032,.071,0,0,s*.982,-6.27);
    }
    b.box(cover,19.96,1.89,.67,.326,0,0,-6.65);
    b.box(ribbon,.56,.03,1.15,0,5.25,.15,6.67,0,-.23);
    b.box(elastic,20.1,.07,.96,.033,0,1.007,5.25);
    b.box(elastic,20.1,.07,.96,.033,0,-1.007,5.25);
    for(const s of [-1,1]) b.box(elastic,.074,2.06,.96,.035,s*10.025,0,5.25);
  }
  function pouchModel(b) {
    const leather=mat(0xb55629,.51,.02,{bumpMap:grain(),bumpScale:.024});
    const sides=mat(0x98401e,.46,.02,{bumpMap:leather.bumpMap,bumpScale:.027});
    const piping=mat(0x73341f,.56),thread=mat(0xe5a769,.68);
    const web=mat(0x4c2d24,.75),brass=mat(0xf3c37e,.31,.44),pull=mat(0xd0793a,.49);
    function point(u,a,k=1){
      const s=Math.sin(a),c=Math.cos(a),au=Math.abs(u);
      const sy=Math.sign(c)*Math.abs(c)**.59,sz=Math.sign(s)*Math.abs(s)**.59;
      const side=Math.exp(-((au-.875)**2)/.004);
      const bulge=Math.sin(au*PI*.86), crease=Math.cos(5*a+u*3);
      const y=3.77+k*sy*(3.76-.12*bulge-.26*side)+.065*Math.sin(u*6+.37)*k;
      const x=u*(7.69+.13*sy)+Math.sign(u)*.39*(1-k);
      const z=k*sz*(5.2-.63*sy-.37*side-.11*bulge+.18*crease*side)
        +.052*Math.sin(5*u+1.3*a)*Math.abs(s)*k;
      return [x,y,z];
    }
    const rings=[[-1,0],[-1,.56],[-1,.89],[-1,.97]];
    for(let j=0;j<=52;j++)rings.push([j/26-1,1]);
    rings.push([1,.97],[1,.89],[1,.56],[1,0]);
    const n=64;
    function panel(start,end,m) {
      const pos=[],uv=[],idx=[];
      for(let j=start;j<=end;j++) {
        const [u,k]=rings[j];
        for(let i=0;i<=n;i++){
          pos.push(...point(u,i*TAU/n,k));
          uv.push((u+1)/2+.25*(1-k),i/n*2);
          if(j<end&&i<n){
            const a=(j-start)*(n+1)+i,c=a+n+1;
            idx.push(a,a+1,c,c,a+1,c+1);
          }
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(idx);g.computeVertexNormals();
      b.add(m,g);
    }
    const edge=7,end=rings.length-1;
    panel(0,edge,sides);panel(edge,end-edge,leather);panel(end-edge,end,sides);
    for(const s of [-1,1]){
      const path=Array.from({length:n},(_,i)=>point(s*23/26,TAU*i/n));
      b.pipe(piping,.104,path,true,96);
      const seam=Array.from({length:n},(_,i)=>point(s*22.48/26,TAU*i/n));
      b.pipe(thread,.026,seam,true,96);
    }
    function top(x,y,z) {
      const p=point(x/7.82,0);
      return [x,p[1]+y,z];
    }
    const bands=[];
    for(const s of [-1,1]){
      bands.push([s*.45,.21,web],[s*.683,.052,piping],[s*.591,.025,thread]);
    }
    for(const [z,r,m] of bands){
      b.pipe(m,r,Array.from({length:33},(_,i)=>top((i-16)*.47,.054-r+.048,z)),false,68);
    }
    b.pipe(web,.28,Array.from({length:33},(_,i)=>top((i-16)*.47,-.165,0)),false,68);
    for(let i=0;i<73;i++){
      const x=-7.39+i*.203;
      b.box(brass,.131,.092,.426,0,...top(x,.139,(i%2?.026:-.026)));
    }
    for(const s of [-1,1]){
      b.box(sides,.74,.2,1.36,.095,...top(s*7.56,.17,0),0,0,-s*.3);
      b.box(sides,.21,1.62,1.35,.099,s*7.954,6.72,0,0,0,s*.051);
      b.cyl(brass,.127,.105,...top(s*7.45,.278,0),0,16);
    }
    const link=top(5.7,.28,0);
    b.box(brass,1.25,.25,.85,.11,...link);
    b.pipe(brass,.098,[[5.36,link[1],0],[5.46,link[1]+.31,0],[6,link[1]+.32,0],[6.08,link[1],0]],false,12);
    b.pipe(pull,.17,[[5.73,link[1]+.13,-.14],[5.74,link[1]+.11,.27],[5.38,link[1]+.08,.73],[4.8,link[1]+.011,.83]],false,16);
    b.box(pull,3.14,.21,.83,.1,3.47,link[1]-.023,1.32,0,.36,.081);
    b.box(sides,2.8,.036,.55,.016,3.51,link[1]+.107,1.3,0,.36,.081);
    b.cyl(brass,.137,.076,4.46,link[1]+.206,.94,0,20);
    for(const s of [-1,1]){
      b.pipe(sides,.227,[[7.87,6,s*.35],[8.58,5.71,s*.35],[8.61,4.91,s*.33],[7.81,4.75,s*.3]],false,18);
    }
  }
  function cameraModel(b) {
    const bag=mat(0x454954,.89,.02,{bumpMap:grain(),bumpScale:.042});
    const trim=mat(0x222631,.76),strap=mat(0x666d76,.75);
    const black=mat(0x161b23,.52),deep=mat(0x0b1017,.34,.15);
    const grip=mat(0x252930,.71,.04,{bumpMap:bag.bumpMap,bumpScale:.054});
    const steel=mat(0xc9d1da,.29,.43),darkSteel=mat(0x666c74,.35,.32);
    const red=mat(0xf45429,.38),glass=mat(0x224165,.16,.28);
    b.box(black,13.45,3.76,8.35,.76,0,4.36,.41);
    b.box(steel,13.37,3.53,1.8,.46,0,4.53,-3.39);
    b.box(steel,13.17,.54,7.99,.23,0,5.8,.31);
    b.box(grip,13.09,.49,6.65,.23,0,6.067,.99);
    b.box(grip,3.32,3.74,7.36,1.19,-5.04,5.69,.75);
    b.box(steel,3.12,2.58,1.63,.66,-5.02,6.2,-2.62);
    b.box(steel,3.91,2.94,1.9,.61,.52,5.17,-3.81);
    b.box(deep,2.02,.92,1.12,.21,.53,5.94,-4.21);
    for(const [x,y,z,r] of [[-5,6.4,-3.67,1.09],[4.72,5.25,-4.63,1.21],[2.9,5.17,-4.61,.62]]){
      b.cyl(black,r,.75,x,y,z,-PI/2);
      b.cyl(steel,r*.86,.12,x,y,z-.4,-PI/2);
      b.cyl(deep,r*.63,.17,x,y,z-.46,-PI/2);
      for(let i=0;i<30;i++){
        const a=i*TAU/30;
        b.box(darkSteel,.059,.095,.64,0,x+r*Math.cos(a),y+r*Math.sin(a),z,0,0,a);
      }
    }
    b.cyl(red,.171,.089,4.83,6.351,-2.05);
    b.cyl(steel,.32,.13,5.5,6.38,1.68);
    b.cyl(black,.21,.17,5.5,6.42,1.68);
    b.cyl(steel,2.95,.32,.68,6.48,.44);
    b.cyl(black,2.75,.42,.68,6.78,.44);
    for(let i=-2;i<=2;i++)b.box(grip,3.25,.17,.14,.05,.68,7.01,.44+i*.39);
    const body=b.finish('cam');
    b=new Model();
    const X=.68,Z=.44;
    for(const [m,r,h,y] of [[black,3.86,.56,6.41],[steel,3.68,.22,6.78],[black,3.55,.82,7.19],[darkSteel,3.5,.15,7.68],[deep,3.44,1.41,8.46],[black,3.32,.82,9.52],[steel,3.33,.092,9.96],[black,3.4,.74,10.36],[deep,3.15,.18,10.78],[glass,2.53,.1,10.871],[deep,2.14,.11,10.89],[glass,1.9,.14,10.89],[deep,1.25,.1,10.936]]){
      b.cyl(m,r,h,X,y,Z,0,72);
    }
    for(const [r,m] of [[3.31,darkSteel],[2.72,black],[2.51,darkSteel],[2.19,deep],[1.75,glass],[1.33,black]])b.tor(m,r,.054,X,10.924,Z);
    for(let i=0;i<82;i++){
      const a=i*TAU/82;
      b.box(grip,.145,1.267,.111,0,X+3.434*Math.cos(a),8.43,Z+3.434*Math.sin(a),0,-a);
    }
    for(let i=0;i<19;i++){
      const a=PI*.27+i*.09;
      b.box(i===9?red:steel,.082,.046,(i%3)?.144:.251,0,X+2.971*Math.cos(a),10.883,Z+2.971*Math.sin(a),0,PI/2-a);
    }
    b.cyl(red,.119,.078,X-3.055,10.904,Z);
    const tint=mat(0x528cc4,.15,.2,{emissive:0x26415d});
    b.pipe(tint,.131,[[X-1.6,10.976,Z-.2],[X-1.31,10.979,Z-.89],[X-.79,10.98,Z-1.35],[X-.24,10.978,Z-1.62]],false,20);
    b.cyl(tint,.217,.024,X-.76,11,Z-.38);
    b.cyl(steel,.115,.025,X-.48,11,Z-.61);
    b.cyl(tint,.079,.026,X+.71,11,Z+.52);
    b.cyl(black,3.39,.38,X,11.19,Z);
    b.cyl(deep,3.24,.34,X,6.02,Z);
    for(let i of [-1,1])b.box(grip,4.6,.28,.84,.1,X,11.45,Z+i*1.1);
    return {body,lens:b.finish('cam')};
  }
  globalThis.cameraParts=()=>cameraModel(new Model());
  // Models
  globalThis.gearModel=id=>{
    const fn={bottle:bottleModel,cam:cameraModel,pouch:pouchModel,book:bookModel}[id];
    if(!fn)throw new Error('Unknown gear item '+id);
    const a=new Model();
    fn(a);
    return a.finish(id);
  };
})();

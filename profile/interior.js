
// Private room details, metres, floor at y=0. No luminaires emit light.
// Static geometry is merged per movable piece and material class.
export function addInterior(T,group,layout,furniture,slots) {
 const pi=Math.PI, V=(...v)=>new T.Vector3(...v), tau=pi*2
 const wood=0x9c532e, face=0xb86d3e, dark=0x64331e, edge=0xce8b57, gold=0xcfaa6a, ivory=0xf3ebd9, chrome=0xbac0c4, iron=0x292629, glass=0x393939
 let bucket
 const materials={
   solid:new T.MeshStandardMaterial({vertexColors:true,roughness:.64}),
   steel:new T.MeshStandardMaterial({vertexColors:true,roughness:.33,metalness:.61}),
   glaze:new T.MeshStandardMaterial({vertexColors:true,roughness:.24,metalness:.31}),
   fabric:new T.MeshStandardMaterial({vertexColors:true,roughness:.96,side:T.DoubleSide}),
   lace:new T.MeshStandardMaterial({vertexColors:true,roughness:.99,side:T.DoubleSide,transparent:true,opacity:.24,depthWrite:false})
 }
 function part(o,g,x,y,z,mode='solid',rx=0,ry=0,rz=0) {
   const b=bucket[mode] ||= {p:[],n:[],c:[]}, c=new T.Color(o)
   g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
   const p=g.getAttribute('position'), n=g.getAttribute('normal'), ids=g.getIndex()
   for(let j=0;j<(ids?.count||p.count);j++){
     const i=ids?ids.getX(j):j
     b.p.push(p.getX(i),p.getY(i),p.getZ(i)); b.n.push(n.getX(i),n.getY(i),n.getZ(i));b.c.push(c.r,c.g,c.b)
   }
   g.dispose()
 }
 function assemble(id,fn){
   const F=furniture?.get(id)
   let holder=F?.group
   if(!holder){
     holder=new T.Group();group.add(holder)
     const f=layout.furniture.find(d=>d.id===id)
     if(f){holder.position.set(f.at[0],0,f.at[1]);holder.rotation.y=f.rot*pi/180}
   }else{
     holder.traverse(o=>{if(o.isMesh)o.geometry.dispose()})
     holder.clear()
   }
   bucket={}
   fn()
   for(const [mode,b] of Object.entries(bucket)){
     const g=new T.BufferGeometry()
     for(const [name,data] of [['position',b.p],['normal',b.n],['color',b.c]])g.setAttribute(name,new T.Float32BufferAttribute(data,3))
     const mesh=new T.Mesh(g,materials[mode])
     mesh.castShadow=mode!=='lace';mesh.receiveShadow=true
     if(F)mesh.userData.furniture=id
     holder.add(mesh)
   }
   holder.name=id
   holder.updateMatrixWorld(true)
   return holder
 }
 const box=(c,x,y,z,w,h,d,m,rx,ry,rz)=>part(c,new T.BoxGeometry(w,h,d),x,y,z,m,rx,ry,rz)
 const ball=(c,x,y,z,a,b,d,m)=>part(c,new T.SphereGeometry(1,10,7).scale(a,b,d),x,y,z,m)
 const tube=(c,A,B,r=.01,m='steel',r2=r)=>{
   const a=V(...A),b=V(...B),v=b.clone().sub(a),p=a.add(b).multiplyScalar(.5)
   const g=new T.CylinderGeometry(r2,r,v.length(),8).applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()))
   part(c,g,p.x,p.y,p.z,m)
 }
 const ring=(c,x,y,z,r,t,mode='steel',rx=pi/2)=>part(c,new T.TorusGeometry(r,t,6,36),x,y,z,mode,rx)
 function plate(c,x,y,z,w,d,h,r,m,rx=0,ry=0,rz=0) {
   const s=new T.Shape(),a=w/2,b=d/2
   s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b)
   const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:5}).translate(0,0,-h/2).rotateX(-pi/2)
   part(c,g,x,y,z,m,rx,ry,rz)
 }
 function arc(c,x,y,z,w,r=.005) {
   let previous
   for(let i=0;i<=10;i++){
     const t=i/10,current=[x+w*(t-.5),y+Math.sin(pi*t)**2*Math.min(.062,w*.16),z]
     if(previous)tube(c,previous,current,r,'solid')
     previous=current
   }
 }
 function pull(x,y,z,side=1){
   const a=side?0:.058,b=side?.058:0
   tube(iron,[x-a,y-b,z],[x+a,y+b,z],.008)
   for(const t of [-1,1])tube(iron,[x+a*t,y+b*t,z],[x+a*t,y+b*t,z-.035],.011)
   ball(ivory,x,y,z,side?.014:.042,side?.042:.014,.014)
 }
 function panel(x,y,z,w,h,style='wood',side=1,upper=false) {
   box(wood,x,y,z,w-.005,h-.006,.028)
   box(dark,x,y,z+.016,w-.048,h-.048,.008)
   box(edge,x,y,z+.021,w-.064,h-.064,.006)
   box(wood,x,y,z+.026,w-.078,h-.078,.008)
   box(style==='glass'?glass:style==='grid'?dark:face,x,y,z+.031,w-.101,h-.101,.006,style==='glass'?'glaze':'solid')
   if(style==='glass'){
     for(const dx of [-1,1])box(gold,x+dx*(w*.5-.074),y,z+.036,.004,h-.108,.006,'steel')
     for(const dy of [-1,0,1])box(gold,x,y+dy*(h*.5-.14),z+.037,w-.109,.004,.006,'steel')
   }else if(style==='grid'){
     const a=w/2-.052,b=h/2-.052
     for(let q=-a-b;q<=a+b;q+=.064)for(const s of [-1,1]){
       const p=Math.max(-a,-b-q),t=Math.min(a,b-q)
       if(t>p)tube(face,[x+p,y+s*(q+p),z+.04],[x+t,y+s*(q+t),z+.04],.011,'solid')
     }
   }else if(h>.29){
     arc(dark,x,y+h*.5-.125,z+.038,w-.108,.006)
     arc(edge,x,y+h*.5-.14,z+.038,w-.108,.005)
   }
   pull(x+(side?side*(w*.5-.031):0),y+(side?(upper?-1:1)*(h*.5-.101):0),z+.063,side)
 }
 function slot(id,x,y,z,w,d,h){
   const F=furniture?.get(id)
   if(!slots || !F) return
   const s={place:id,pos:[x,y,z],w,d,h}
   F.slots.push(s)
   if(!slots.has(id)) slots.set(id,[])
   slots.get(id).push({...s,F})
 }
 // Kitchen, views 1,3,7-9,14,24,26-35. Local +X follows the right wall toward the entrance.
 assemble('k-fridge',()=>{
   box(0x777777,0,.898,-.03,.936,1.785,.633,'steel')
   for(const [x,w,c] of [[-.265,.399,0x92969c],[.205,.527,0xaaaeb1]]){
     plate(c,x,.916,.32,w,.079,1.775,.017,'steel')
     box(0xd2d2ce,x-w*.5+.009,.92,.36,.006,1.742,.006,'steel')
   }
   box(iron,.07,1.46,.364,.044,.202,.006,'glaze')
   box(iron,.197,1.036,.368,.19,.263,.012,'glaze')
   box(0x7d828c,.197,1.017,.38,.16,.211,.012,'steel')
   box(chrome,.197,.918,.403,.175,.012,.057,'steel')
   box(iron,.195,1.092,.405,.022,.056,.03)
   slot('k-fridge',0,1.815,0,.75,.5,.45)
 })
 assemble('k-oven',()=>{
   box(wood,0,1.192,-.025,.62,2.364,.57)
   box(dark,0,.052,-.034,.591,.095,.54)
   panel(0,.247,.262,.606,.292);panel(0,.485,.262,.606,.176,'wood',0)
   box(0xd5d8d9,0,.894,.283,.6,.619,.054,'steel')
   box(iron,0,.841,.316,.411,.497,.016,'glaze')
   box(0x343536,0,.817,.326,.365,.36,.006,'glaze')
   box(iron,0,1.134,.317,.435,.119,.012)
   tube(chrome,[-.226,1.024,.367],[.226,1.024,.367],.015)
   for(const x of [-.158,.158])tube(chrome,[x,1.136,.328],[x,1.136,.361],.025)
   box(ivory,0,1.402,.282,.596,.39,.065)
   box(iron,-.029,1.406,.318,.43,.292,.01,'glaze')
   box(0x454548,-.029,1.406,.325,.334,.221,.007,'glaze')
   box(iron,.235,1.507,.32,.063,.031,.011)
   for(let i=0;i<4;i++)for(const x of [.213,.25])box(0xc8bea6,x,1.453-.037*i,.32,.023,.012,.012)
   panel(0,1.851,.26,.605,.498,'wood',1,true);panel(0,2.224,.26,.605,.229,'wood',1,true)
   box(dark,0,2.351,.009,.64,.025,.641);box(face,0,2.374,.015,.648,.027,.667)
 })
 assemble('k-top',()=>{
   box(dark,0,.059,-.037,3.535,.118,.498)
   box(wood,0,.483,-.035,3.53,.75,.54)
   box(ivory,0,.875,.002,3.536,.05,.636)
   let x=-1.77
   for(const [w,side] of [[.275,1],[.275,-1],[.5,1],[.3,1],[.3,-1],[.169,1]]){
     panel(x+w/2,.476,.239,w,.732,'wood',side);x+=w
   }
   panel(.334,.292,.239,.566,.362,'wood',0);panel(.334,.574,.239,.566,.181,'wood',0);panel(.334,.76,.239,.566,.164,'wood',0)
   panel(.886,.476,.239,.519,.732,'wood',1)
   box(iron,-.412,.904,0,.579,.009,.512,'glaze')
   for(const dx of [-.143,.143])for(const dz of [-.118,.118])ring(0x636463,-.412+dx,.91,dz,dx*dz>0?.099:.076,.002)
   box(chrome,1.16,.904,0,1.05,.012,.487,'steel')
   for(const [x,w] of [[.86,.365],[1.183,.215]]){
     plate(0x7a8080,x,.915,.008,w,.402,.012,.04,'steel')
     plate(0x464e52,x,.922,.008,w-.043,.344,.005,.033,'steel')
     plate(0x6c747a,x,.926,.007,w-.079,.29,.005,.025,'steel')
     tube(chrome,[x,.929,-.038],[x,.932,-.038],.023)
   }
   for(let i=0;i<9;i++)box(0x81838a,1.488,.916,-.173+i*.042,.309,.006,.012,'steel')
   let last=[1.073,.91,-.192]
   for(const p of [[1.073,1.18,-.192],...[0,1,2,3,4,5,6,7,8].map(i=>[1.073,1.18+.082*Math.sin(i*pi/8),-.11-.082*Math.cos(i*pi/8)]),[1.073,1.141,-.028]]){
     if(String(last)!==String(p))tube(chrome,last,p,.014);last=p
   }
   tube(chrome,[1.073,.98,-.192],[1.164,.98,-.192],.015)
   tube(chrome,[.708,.91,-.188],[.708,1.08,-.188],.009);tube(chrome,[.708,1.08,-.188],[.708,1.122,-.085],.009)
   box(0xe4dfce,0,1.216,-.316,3.512,.621,.012)
   box(0xcbbda9,0,1.119,-.307,3.513,.059,.008)
   for(let i=0;i<12;i++)box(0xc0b9af,-1.742+i*.304,1.213,-.301,.004,.613,.005)
   box(0xe3dbc9,-1.55,1.042,-.29,.205,.083,.02)
   for(let i=0;i<3;i++) tube(0x857c6f,[-1.611+i*.061,1.045,-.283],[-1.611+i*.061,1.045,-.274],.018)
   box(0xe0dacb,1.778,1.202,0,.012,.602,.634)
   box(0xcbbda9,1.77,1.119,0,.01,.059,.634)
   for(const j of [-.145,.162])box(0xc0b9af,1.765,1.213,j,.005,.613,.004)
   for(let i=0;i<2;i++)tube(chrome,[.99+i*.33,1.399,-.244],[.99+i*.33,1.145,-.244],.005)
   for(let j=0;j<3;j++)tube(chrome,[.99,1.145+j*.072,-.244],[1.32,1.145+j*.072,-.244],.004)
   tube(chrome,[.54,1.399,-.245],[1.55,1.399,-.245],.009)
 })


 assemble('k-end',()=>{
   box(dark,0,.052,-.038,.981,.101,.524)
   plate(wood,0,.469,-.01,.993,.584,.742,.103)
   plate(ivory,0,.879,.003,1,.047+.59,.045,.119)
   panel(-.247,.473,.247,.484,.711)
   for(let i=0;i<4;i++)box(edge,.103+i*.089,.463,.283,.008,.697,.012)
   box(0xe0dacb,0,1.202,-.314,.993,.602,.012)
   box(0xcbbda9,0,1.119,-.305,.993,.059,.01)
   for(let i=0;i<3;i++)box(0xc0b9af,-.269+i*.305,1.213,-.301,.004,.613,.005)
 })
 assemble('k-glass',()=>{
   box(wood,0,2.368,.003,3.536,.045,.379)
   box(edge,0,2.406,.008,3.55,.031,.386)
   box(dark,0,1.912,-.161,3.532,.887,.022)
   for(const [l,r] of [[-1.77,-.828],[.015,1.765]]){
     box(wood,(l+r)/2,1.814,-.029,r-l,.688,.292)
     box(dark,(l+r)/2,1.451,0,r-l,.039,.36)
   }
   for(const [x,w,s] of [[-1.637,.266,1],[-1.371,.266,-1],[.601,.26,1],[.861,.26,-1]]){
     panel(x,1.902,.132,w,.866,'glass',s,true)
   }
   panel(-1.042,1.793,.132,.409,.652,'wood',1,true)
   panel(.245,1.793,.132,.428,.652,'wood',-1,true)
   panel(1.24,1.902,.132,.474,.866,'wood',1,true)
   box(wood,-.403,2.134,-.006,1.674,.035,.357)
   box(edge,-.403,2.232,.162,1.674,.012,.019)
   for(let i=0;i<21;i++)tube(edge,[-1.225+i*.082,2.144,.16],[-1.225+i*.082,2.225,.16],.007,'solid')
   box(ivory,-.404,2.186,-.04,.25,.379,.25)
   // Tapered range hood.
   const levels=[[1.61,.804,.515],[1.727,.767,.491],[1.854,.683,.456],[1.99,.421,.343],[2.035,.314,.305],[2.107,.282,.281]]
   const pos=[]
   for(let i=1;i<levels.length;i++){
     const corners=([y,w,d])=>[[-w/2,y,-.16],[w/2,y,-.16],[w/2,y,d-.16],[-w/2,y,d-.16]]
     const a=corners(levels[i-1]),b=corners(levels[i])
     for(let j=0;j<4;j++){
       const k=(j+1)%4
       for(const p of [a[j],b[j],a[k],a[k],b[j],b[k]])pos.push(...p)
     }
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals()
   part(ivory,g,-.404,0,0)
   box(wood,-.404,1.585,.106,.884,.07,.561)
   box(edge,-.404,1.615,.106,.895,.024,.578)
   slot('k-glass',-.97,1.469,.007,.47,.245,.599)
   slot('k-glass',.705,1.469,.007,.47,.245,.599)
 })
 assemble('k-shelves',()=>{
   box(wood,0,1.915,-.155,1.246,.941,.031)
   box(wood,-.232,1.915,-.012,.788,.927,.304)
   panel(-.417,1.9,.15,.401,.871,'wood',-1,true)
   panel(-.018,1.784,.15,.34,.639,'grid',1,true)
   for(let i=0;i<4;i++){
     const y=1.46+i*.31
     plate(wood,.386,y,-.006,.449,.341,.036,.124)
     tube(gold,[.17,y+.091,.155],[.495,y+.091,.155],.005)
     for(let j=0;j<5;j++)tube(gold,[.179+.076*j,y,.155],[.179+.076*j,y+.091,.155],.006)
     if(i<3)slot('k-shelves',.371,y+.018,0,.318,.213,.251)
   }
   box(edge,0,2.414,-.002,1.269,.024,.376)
 })
 assemble('k-dining',()=>{
   plate(0xddd8c9,0,.734,0,.792,1.338,.045,.386)
   plate(0xf2f0e8,0,.756,0,.795,1.349,.01,.389)
   for(const i of [-1,1])for(const j of [-1,1]){
     tube(iron,[i*.241,.01,j*.382],[-i*.154,.723,-j*.271],.022,'solid',.041)
     tube(iron,[i*.241,.035,j*.382],[i*.213,.108,j*.33],.025)
   }
 })
 for(let i=0;i<4;i++)assemble('k-seat'+i,()=>{
   const sage=0x9cac76
   for(const x of [-1,1])for(const z of [-1,1])tube(iron,[x*.185,.01,z*.195],[x*.146,.426,z*.136],.011,'solid',.016)
   plate(sage,0,.447,0,.447,.444,.059,.074)
   plate(sage,0,.642,-.202,.442,.427,.055,.067,'solid',pi*.46)
   for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
     plate(0xabb989,j*.137,.479,k*.129,.131,.121,.02,.019)
     plate(0xa7b683,j*.137,.651+k*.123,-.171-k*.015,.131,.116,.019,.021,'solid',pi*.46)
   }
 })
 assemble('k-lamp',()=>{
   ring(iron,0,1.965,0,.313,.024)
   ring(0xe5e4de,0,2.003,0,.312,.025,'glaze')
   for(let i=0;i<3;i++)tube(chrome,[.309*Math.cos(i*tau/3),2.023,.309*Math.sin(i*tau/3)],[0,2.506,0],.003)
   tube(chrome,[0,2.505,0],[0,2.535,0],.062)
 })
 assemble('k-art',()=>{
   for(let i=-1;i<=1;i++){
     box(ivory,i*.433,1.559,0,.382,.651,.022)
     for(let j=0;j<10;j++)ball([0xc4c4bf,0x84927a,0xadb398,0xd5cfbb,0x8a9493][j%5],i*.433+.082*Math.cos(3*j+i),1.575+.152*Math.sin(2*j+i),.014+j*.001,.043+.035*Math.sin(j),.084,.002)
   }
 })
 // Curtains from #24 and #38. The rose room has an exposed loggia door and radiator.
 function curtain(id,w,c,outer,gap){
   assemble(id,()=>{
     box(ivory,0,2.47,-.005,w,.049,.123)
     function panel(l,r,z,amp,folds,col,mode){
       const g=new T.PlaneGeometry(1,1,folds*10,13),p=g.attributes.position
       for(let i=0;i<p.count;i++){
         const u=p.getX(i)+.5,v=p.getY(i)+.5,t=u*folds*tau+.26*Math.sin(v*5+u*7)
         p.setXYZ(i,l+u*(r-l)+(1-v)*(.012*Math.sin(4*v+8*u)+.037*(u-.5)),.019+2.44*v+.015*Math.cos(t)*(1-v)**6,z+amp*(.87*Math.sin(t)+.16*Math.cos(2*t+.41))+.031*(1-v)**6)
       }
       g.computeVertexNormals();part(col,g,0,0,0,mode)
     }
     panel(-w*.493,w*.493,-.053,.017,23,0xffffff,'lace')
     panel(-outer,-gap,.027,.041,7,c,'fabric')
     panel(gap,outer,.027,.041,7,c,'fabric')
   })
 }
 curtain('b-linen',2.93,0xd4c3aa,1.39,.247)
 curtain('k-sage',2.87,0x808855,1.306,.386)
 // Entry closet silhouette follows the owner's report. Internal shelf divisions are provisional.
 assemble('entry-cupboard',()=>{
   const oak=0x987159
   box(dark,0,.036,0,1.459,.072,.532)
   box(oak,0,2.318,0,1.478,.044,.552)
   box(oak,0,1.177,-.267,1.474,2.262,.024)
   for(const x of [-.724,-.089,.724])box(oak,x,1.18,-.008,.029,2.274,.537)
   for(const y of [.093,.646,1.196,1.741,2.28])box(0xb89573,-.409,y,0,.626,.027,.504)
   tube(chrome,[-.086,2.119,.016],[.718,2.119,.016],.016)
   box(oak,.313,1.183,.247,.809,2.257,.034)
   box(0x98a1a1,.313,1.19,.27,.723,2.162,.013,'glaze')
   box(0xb4b9b2,.313,1.194,.278,.697,2.132,.005,'glaze')
   tube(chrome,[-.068,.68,.28],[-.068,1.61,.28],.011)
 })


 // Glazed doors. Double leaves at the 1.44 m opening from the entry hall (#47-49).
 function leaf(id,x,z,w,turn,left,amber=0xe4bc7a){
   const timber=0x624235,casing=0x442b23
   const object=assemble(id,()=>{
     const mid=left?w/2:-w/2
     box(timber,mid,.37,0,w,.717,.045)
     box(timber,mid,1.96,0,w,.125,.046)
     box(amber,mid,1.315,0,w-.192,1.176,.026,'glaze')
     for(const s of [-1,1]) {
       box(timber,mid+s*(w/2-.052),1.312,0,.104,1.185,.046)
       box(casing,mid+s*(w/2-.104),1.313,0,.011,1.179,.052)
       box(casing,mid,.38,s*.024,w-.195,.486,.019)
       box(0x8b6250,mid,.376,s*.035,w-.217,.461,.012)
       box(timber,mid,.373,s*.044,w-.253,.418,.013)
       arc(casing,mid,.588,s*.052,w-.222,.014)
       arc(timber,mid,1.872,s*.027,w-.206,.016)
     }
     box(casing,mid,1.31,0,.016,1.17,.041)
     for(const y of [1.104,1.515])box(casing,mid,y,0,w-.208,.017,.041)
     if(id==='rose-right'||(left&&id!=='rose-left'))for(const s of [-1,1]){
       const side=left?1:-1
       tube(gold,[side*(w-.069),1.003,0],[side*(w-.069),1.003,s*.079],.022)
       tube(gold,[side*(w-.069),1.003,s*.076],[side*(w-.183),1.003,s*.076],.013)
     }
   })
   object.position.set(x,0,z);object.rotation.y=turn*pi/180
 }
 function frame(id,x,z,w,turn){
   const g=assemble(id,()=>{
     for(const edge of [.039,w-.039]){
       box(0x583526,edge,1.036,0,.078,2.073,.173)
       box(0x815742,edge,1.036,0,.044,2.073,.198)
     }
     box(0x5b392d,w/2,2.054,0,w,.087,.189)
   })
   g.position.set(x,0,z);g.rotation.y=turn*pi/180
 }
 frame('rose-frame',5.51,7.155,1.501,0)
 leaf('rose-left',5.584,7.155,.672,22,true)
 leaf('rose-right',6.936,7.155,.672,-22,false)
 frame('blue-frame',3.354,7.326,.853,-90)
 leaf('blue-leaf',3.354,7.394,.719,219,true)
 frame('kitchen-frame',8.107,6.133,.837,0)
 leaf('kitchen-leaf',8.18,6.133,.704,38,true,0x65605a)
 assemble('wall-details',()=>{
   const c=0xf0efeb
   box(c,7.963,1.41,1.786,.185,.034,.78)
   for(let j=0;j<3;j++){
     const z=1.576+j*.172
     tube(iron,[7.965,1.428,z],[7.965,1.514,z],.043,'solid',.059)
     for(let k=0;k<6;k++){
       const a=k*tau/6
       ball(0x76844c,7.964+.036*Math.cos(a),1.529+.021*Math.sin(9*k),z+.036*Math.sin(a),.026,.052,.026)
     }
   }
   tube(iron,[8.522,2.28,6.044],[8.522,2.28,6.007],.136)
   tube(c,[8.522,2.28,6.001],[8.522,2.28,5.998],.123,'solid')
   tube(iron,[8.522,2.28,5.994],[8.585,2.312,5.994],.006)
   tube(iron,[8.522,2.28,5.994],[8.494,2.368,5.994],.004)
   box(c,4.083,2.193,2.791,.787,.265,.219)
   box(0x716663,4.083,2.099,2.901,.723,.025,.005)
   box(0xbcb4a8,4.073,2.137,2.903,.739,.005,.005)
   for(const y of [.172,.602])tube(c,[5.94,y,2.738],[6.755,y,2.738],.022,'solid')
   tube(c,[6.748,.17,2.738],[6.748,2.55,2.738],.021,'solid')
   box(c,5.97,.824,2.7,1.035,.037,.163)
   for(let n=0;n<12;n++)box(c,1.193+n*.084,.369,2.722,.059,.551,.094)
   for(let n=0;n<10;n++)box(c,8.965+n*.082,.369,.681,.058,.551,.104)
   for(const [x,y,z,w] of [[1.64,.038,2.682,3.28],[5.5,.038,2.688,4.14],[1.64,.038,8.363,3.28]]){
     if(x!==5.5)box(0xb78a60,x,y,z,w,.075,.021)
   }
   for(const x of [.011,3.269,3.441,7.561])box(0xb78a60,x,.041,4.881,.02,.082,4.391)
   box(0xeee4cd,5.353,.962,.033,3.98,.05,.132)
   for(let i=0;i<37;i++)box(0xbb8b56,3.42+i*.107,.462,.022,.102,.9,.032)
 })

 // Plan #2. Dimensions inferred from symbols, not measured fixtures.
 const porcelain=0xf1f5f5,enamel=0xfefdf9,shadow=0xb0c1c4
 function shell(color,rows,zOffset=0){
   const points=[],indices=[],n=56
   const pow=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p)
   rows.forEach(([y,w,d,p=1,z=0],j)=>{
     for(let i=0;i<n;i++){
       const t=tau*i/n
       points.push(w*.5*pow(Math.cos(t),p),y,zOffset+z+d*.5*pow(Math.sin(t),p))
       if(j){
         const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n
         indices.push(a,a+n,b,b,a+n,b+n)
       }
     }
   })
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(points,3))
   g.setIndex(indices);g.computeVertexNormals()
   part(color,g,0,0,0)
 }
 function drain(x,y,z){
   tube(iron,[x,y,z],[x,y+.004,z],.027)
   tube(chrome,[x,y+.004,z],[x,y+.007,z],.021)
   tube(iron,[x,y+.007,z],[x,y+.009,z],.004)
 }
 function mixer(x,y,z,dx,dz){
   tube(iron,[x,y,z],[x,y+.011,z],.029)
   tube(chrome,[x,y+.01,z],[x,y+.149,z],.019)
   tube(chrome,[x,y+.118,z],[x+dx,y+.121,z+dz],.013)
   tube(iron,[x+dx,y+.102,z+dz],[x+dx,y+.127,z+dz],.012)
   tube(chrome,[x,y+.149,z],[x+dx*.55,y+.161,z+dz*.55],.009)
 }
 if(layout.furniture.some(f=>f.id==='bath-tub'))assemble('bath-tub',()=>{
   plate(shadow,0,.026,0,1.54,.59,.052,.042)
   shell(porcelain,[[.047,1.58,.64,.09],[.053,1.594,.646,.09],[.537,1.594,.646,.09],[.542,1.616,.667,.09],[.578,1.616,.667,.09],[.588,1.602,.65,.09],[.59,1.455,.556,.31],[.582,1.43,.545,.32],[.554,1.403,.518,.34],[.231,1.215,.478,.48,.001],[.175,1.158,.436,.5],[.157,1.107,.398,.51],[.156,0,0]])
   drain(.47,.156,0)
   mixer(.763,.59,0,-.171,0)
 })
 if(layout.furniture.some(f=>f.id==='bath-basin'))assemble('bath-basin',()=>{
   shell(porcelain,[[0,.153,.14],[.04,.139,.127],[.68,.114,.107]],-.058)
   shell(enamel,[[.634,.139,.131],[.695,.33,.262],[.787,.464,.37],[.835,.48,.38],[.85,.468,.371],[.851,.399,.257,.88,.034],[.832,.385,.242,.88,.034],[.745,.274,.16,1,.035],[.719,.114,.082,1,.034],[.718,0,0,1,.034]])
   drain(0,.718,.034)
   mixer(0,.851,-.14,0,.122)
 })
 if(layout.furniture.some(f=>f.id==='wc-toilet'))assemble('wc-toilet',()=>{
   plate(porcelain,0,.336,-.174,.253,.145,.553,.031)
   plate(porcelain,0,.589,-.196,.341,.143,.351,.037)
   plate(enamel,0,.766,-.196,.35,.147,.024,.036)
   tube(chrome,[0,.778,-.196],[0,.786,-.196],.025)
   shell(porcelain,[[0,.228,.296],[.045,.208,.275],[.164,.18,.201],[.235,.211,.282],[.322,.339,.365],[.382,.358,.376],[.389,.272,.312],[.32,.242,.271],[.219,.138,.147],[.211,0,0]],.072)
   ball(0x77999f,0,.224,.072,.067,.009,.07,'glaze')
   shell(enamel,[[.395,.268,.29],[.396,.353,.377],[.404,.369,.392],[.42,.368,.39],[.427,.35,.37],[.427,.264,.284],[.422,.247,.268],[.403,.245,.267],[.395,.268,.29]],.072)
 })
 group.updateMatrixWorld(true)
}




function studio(T){
const scene=new T.Scene(),V=(...p)=>new T.Vector3(...p),pi=Math.PI
const mesh=(geo,c,x,y,z,r=[0,0,0])=>{
 let m=new T.Mesh(geo,new T.MeshStandardMaterial({color:c,roughness:.8}))
 m.position.set(x,y,z);if(r.length)m.rotation.set(...r);m.castShadow=m.receiveShadow=true
 scene.add(m);return m
}
const B=(x,y,z,a,b,d,c,r)=>mesh(new T.BoxGeometry(a,b,d),c,x,y,z,r), C=(x,y,z,a,h,c,r,bot=a)=>mesh(new T.CylinderGeometry(a,bot,h,32),c,x,y,z,r)
const E=(x,y,z,a,b,d,c,r)=>{let m=mesh(new T.SphereGeometry(1,18,12),c,x,y,z,r);m.scale.set(a,b,d);return m}
function line(pts,c,th=.012){return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))),pts.length*5,th,8,false),c,0,0,0)}
const ink=0x20282c,oak=0xb77a47,light=0xeac08d,cream=0xfff7e1,blue=0x3e636b,grey=0xa7b5ae,orange=0xef602a,green=0x4c6c47
B(0,-.115,0,4.64,.21,3.64,oak)
for(let i=0;i<18;i++)B(0,0,-1.70+i*.2,4.60,.035,.196,[0xe4bb8e,0xdca977,0xe2b480,0xebc79e][i%4])
B(0,1.23,-1.812,4.68,2.46,.095,0xd1d5c6)
B(-2.31,1.23,0,.095,2.46,3.60,0xf6ebd7)
B(0,.09,-1.75,4.55,.16,.05,cream);B(-2.25,.09,0,.05,.16,3.56,cream)
B(0,2.46,-1.813,4.68,.04,.1,light);B(-2.31,2.46,0,.1,.04,3.63,light)
// Window, slats and shelves
B(-2.24,1.51,-.87,.04,1.44,1.44,0xc0e0ea)
for(let z of [-1.60,-.87,-.14])B(-2.195,1.51,z,.08,1.52,.05,cream)
for(let y of [.78,1.56,2.24])B(-2.19,y,-.87,.08,.05,1.52,cream)
B(-2.14,.76,-.87,.25,.065,1.61,light)
for(let i=0;i<5;i++)B(-2.14,2.23-i*.061,-.87,.10,.024,1.52,light,[.32,0,0])
B(-2.21,1.02,.98,.06,2,1.45,0x765135)
for(let z of [.26,.97,1.7])B(-2.005,1.02,z,.48,2,.045,light)
for(let i=0;i<5;i++)B(-2.005,.12+i*.475,.98,.50,.048,1.48,light)
for(let [j,z,col] of [[0,.61,blue],[0,1.33,blue],[1,1.33,cream],[2,.61,0xafb2a7],[3,1.33,orange]]){
 let y=.317+j*.475
 B(-1.994,y,z,.437,.335,.605,col);B(-1.986,y+.155,z,.45,.05,.616,col)
 B(-1.768,y+.044,z,.02,.054,.15,ink);B(-1.768,y-.056,z,.02,.06,.19,cream)
}
for(let i=0;i<6;i++)B(-1.99,1.12+(.26+i*.016)/2,1.095+i*.083,.33,.26+i*.016,.074,[orange,cream,ink,grey,oak,cream][i])
for(let i=0;i<3;i++){C(-1.936,.68,.425+i*.185,.085,.106,ink); C(-1.936,.739,.425+i*.185,.064,.02,grey)}
function camera(x,y,z,rot=0){
 let g=new T.Group();scene.add(g)
 const add=m=>g.add(m)
 add(B(0,0,0,.34,.214,.139,ink));add(B(0,.098,0,.165,.092,.14,ink))
 add(B(-.133,-.005,.048,.106,.215,.165,0x353b3c))
 for(let [a,d,r,c] of [[.09,.11,.098,0x64635d],[.173,.15,.112,ink],[.234,.014,.113,orange],[.262,.04,.111,ink],[.284,.006,.086,0x3d5964]])add(C(.022,0,d,r,a,c,[pi/2,0,0]))
 g.rotation.y=rot;g.position.set(x,y,z)
}
camera(-1.99,1.68,.605,1.1)
function pot(x,y,z,k){
 C(x,y+.135*k,z,.17*k,.27*k,0xc97247,[],.123*k);C(x,y+.27*k,z,.149*k,.018*k,0x513c29)
 for(let i=0;i<11;i++){
 let t=i*2.4,l=k*(.26+(i%4)*.07),h=k*(.4+i*.046),dx=Math.cos(t)*l*.7,dz=Math.sin(t)*l*.7
 line([[x,y+.24*k,z],[x+dx*.3,y+h*.8,z+dz*.3],[x+dx,y+h,z+dz]],green,.007*k)
 E(x+dx,y+h,z+dz,k*.066,l*.48,k*.112,[green,0x66843c,0x315546][i%3],[dz*3/k,0,-dx*3/k])
 }}
pot(-2,2.056,.55,.63);pot(-1.79,.025,-1.2,1.19);pot(2,.025,-1.36,1.39)
// Desk and peripherals
B(.23,.825,-1.21,2.52,.105,.887,light)
for(let x of [-.86,1.32])for(let z of [-.876,-1.516]) B(x,.403,z,.073,.778,.073,ink)
B(.19,.68,-1.47,2.27,.053,.208,ink)
B(1.038,.409,-1.16,.374,.742,.662,blue)
for(let i=0;i<9;i++)B(1.038,.522+i*.025,-.824,.259,.011,.012,ink)
B(.142,.887,-1.049,1.093,.016,.461,0x42585a)
B(.14,.922,-1.389,.426,.042,.253,ink); B(.14,1.17,-1.404,.087,.52,.076,ink)
B(.14,1.354,-1.343,1.272,.723,.073,ink);B(.14,1.355,-1.303,1.216,.656,.012,0x234553)
for(let i=0;i<12;i++)B(-.363+i*.089,1.122+(.04+i%4*.041)/2,-1.29,.069,.04+i%4*.041,.015,[orange,grey,0x6e9898][i%3])
B(-.04,1.575,-1.29,.68,.032,.012,cream); C(.564,1.473,-1.29,.125,.013,orange,[pi/2,0,0])
B(.035,.914,-.988,.666,.03,.212,ink)
for(let j=0;j<4;j++)for(let i=0;i<14;i++)B(-.266+i*.046,.936,-1.058+j*.046,.039,.016,.038,i===13?orange:0xdadfd6)
E(.514,.928,-.985,.062,.031,.102,cream)
for(let x of [-.652,.958]){
 B(x,1.038,-1.398,.23,.32,.207,ink)
 for(let j of [0,1])C(x,.994+.125*j,-1.284,.077-j*.043,.028,grey,[pi/2,0,0])
 C(x,.994,-1.26,.036,.018,ink,[pi/2,0,0])
}
for(let i=0;i<3;i++){B(1.21,.91,-1.285+i*.16,.316,.064,.143,ink);B(1.21,.96,-1.285+i*.16,.23,.044,.109,i===1?orange:grey)}
line([[.14,1.18,-1.42],[.15,.885,-1.677],[.21,.698,-1.664],[.938,.704,-1.617]],orange,.015)
B(.1,2.016,-1.592,1.807,.056,.318,oak)
for(let i=0;i<7;i++)B(-.665+i*.077,2.18,-1.571,.067,.266,.185,[blue,cream,ink,orange,grey][i%5])
pot(.726,2.05,-1.56,.55)
B(1.603,1.756,-1.734,.697,.906,.043,oak);B(1.603,1.756,-1.704,.632,.841,.022,cream)
C(1.606,1.852,-1.68,.229,.02,orange,[pi/2,0,0]); B(1.601,1.568,-1.661,.548,.166,.024,blue)
// Rug and chair
B(.114,.04,.347,2.56,.034,1.94,0x8faaa0)
for(let z of [-.47,-.4,1.14,1.21])B(.114,.062,z,2.54,.009,.028,0xe6d1a9)
for(let x of [-1.05,1.278])B(x,.062,.37,.031,.009,1.87,0xe6d1a9)
C(.147,.31,-.043,.054,.433,ink)
for(let i=0;i<5;i++){let a=i*2*pi/5,x=.147+.345*Math.sin(a),z=-.043+.345*Math.cos(a);B((.147+x)/2,.168,(z-.043)/2,.056,.055,.381,ink,[0,a,0]); E(x,.115,z,.054,.05,.052,ink)}
B(.147,.548,-.043,.651,.122,.61,blue);B(.147,.867,.247,.65,.651,.11,blue,[.16,0,0]);B(.147,.91,.316,.145,.47,.033,ink,[.16,0,0])
for(let x of [-.185,.481]){B(x,.653,-.01,.041,.226,.047,ink);B(x,.779,-.01,.077,.042,.41,ink)}
// Tripod
for(let i=0;i<3;i++){let t=i*2*pi/3+.15,x=1.86+.476*Math.sin(t),z=.386+.476*Math.cos(t)
 line([[x,.05,z],[1.86,1.226,.386]],ink,.032)
 line([[x*.53+1.86*.47,.601,z*.53+.386*.47],[1.86,1.226,.386]],0x454947,.045)
 E(x,.061,z,.05,.043,.05,ink)}
C(1.86,1.335,.386,.046,.401,ink);C(1.86,1.518,.386,.101,.059,orange);camera(1.86,1.672,.386,-.78)
// Pack and small bench
B(-1.52,.255,-.096,.044,.48,.681,oak);B(-.86,.255,-.096,.044,.48,.681,oak);B(-1.19,.509,-.096,.756,.079,.685,light)
B(-1.19,.652,-.095,.54,.217,.373,ink);B(-1.19,.735,-.095,.566,.043,.392,grey)
for(let x of [-1.39,-1.00])B(x,.692,.102,.064,.106,.026,orange)
B(-.708,.361,.921,.565,.591,.376,orange); E(-.708,.629,.921,.284,.178,.19,orange)
B(-.708,.286,1.116,.516,.344,.133,0xc84b1e);B(-.708,.448,1.184,.477,.024,.016,ink)
for(let x of [-.898,-.518]){B(x,.567,1.1,.048,.264,.037,ink); B(x,.494,1.12,.061,.078,.03,grey)}
line([[-.819,.72,.918],[-.79,.856,.917],[-.647,.856,.917],[-.597,.72,.918]],ink,.021)
B(-.71,.302,1.19,.114,.066,.013,cream)
return scene
}
if(typeof module!=='undefined'){const t=require('./cache/three.js'),s=studio(t);s.updateMatrixWorld();const array=[];s.traverse(m=>{if(!m.isMesh)return
const g=m.geometry;array.push({verts:g.attributes.position.array.reduce((a,x,i)=>{if(i%3==0)a.push([]);a.at(-1).push(x);return a},[]),faces:Array.from(g.index.array),matrix:m.matrixWorld.elements,color:m.material.color.toArray(),box:g.type==='BoxGeometry'})});require('fs').writeFileSync('model.json',JSON.stringify(array))}

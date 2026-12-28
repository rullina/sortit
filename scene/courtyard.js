import * as T from 'three'
import { toApartment, lightState } from './district.js'

// One mesh for the neighbourhood. Window lights never affect room lighting.
export function courtyard(site) {
  const pos=[], colors=[], shade=[], faces=[], surface=[]
  const point = (p,h) => toApartment(p,h,site.anchor)
  const palettes=new Map()
  function rgb(hex) {
    if (!palettes.has(hex)) palettes.set(hex,new T.Color(hex).toArray())
    return palettes.get(hex)
  }
  function face(points,day,night,kind=0) {
    const start=pos.length/3
    for(const p of points) { pos.push(...p);colors.push(...rgb(day));shade.push(...rgb(night));surface.push(kind) }
    faces.push(start,start+1,start+2)
    if(points.length===4) faces.push(start,start+2,start+3)
  }
  let seed=482
  const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function walls({p,height,levels,dist,kind}) {
    const palette=[0xead7b6,0xd7c6b7,0xddbea2,0xdfd7c4,0xc1cbd2]
    const wall=palette[Math.floor(roll()*palette.length)]
    const top=height, step=top/levels
    const loop = p.map(([x,y])=>new T.Vector2(x,y))
    for(const tri of T.ShapeUtils.triangulateShape(loop,[]))
      face(tri.map(i=>point(p[i],top)),0x9a9da2,0x354664,1)
    for(let i=0;i<p.length;i++) {
      const [x,y]=p[i], [a,b]=p[(i+1)%p.length], len=Math.hypot(a-x,b-y)
      if(len<.01) continue
      const dx=(a-x)/len,dy=(b-y)/len
      // Only draw detail on the side facing the apartment.
      const n=x*dy-y*dx<0?1:-1
      const at=(u,h,l)=>point([x+u*dx+n*dy*l,y+u*dy-n*dx*l],h)
      const patch=(left,right,low,high,l,dark,night,k=0)=>face([at(left,low,l),at(right,low,l),at(right,high,l),at(left,high,l)],dark,night,k)
      patch(0,len,0,top,0,Math.abs(dx)>.7?wall:0xafaeb4,Math.abs(dx)>.7?0x334565:0x253453)
      if(dist>145||len<1.9||!levels) continue
      patch(0,len,top-.31,top,.03,0x9295a2,0x263753)
      const count=Math.max(1,Math.round(len/3.25))
      for(let j=0;j<count;j++){
        const u=len*(j+.5)/count,w=Math.min(len/count*.31,.84)
        const bay=j%5===2&&kind==='apartments'
        if(bay) patch(u-1.28,u+1.28,.6,top-.4,.06,0xe3e2d9,0x40506e)
        for(let k=0;k<levels;k++){
          const h=k*step+step*.31,l=bay?.12:.08,lit=roll()>.72
          if(dist<85)patch(u-w-.085,u+w+.085,h-.09,h+1.5,l-.014,0xf1efde,0x53607a)
          patch(u-w,u+w,h,h+1.4,l,roll()>.5?0x667e96:0x405477,lit?(roll()>.4?0xffc16d:0xffebc3):0x0c1730,lit?2:0)
          if(dist<85)patch(u-.05,u+.05,h,h+1.4,l+.02,0xc8d2d7,0x303e54)
          if(bay)patch(u-1.24,u+1.24,h-.71,h-.04,.14,0xb7c3cc,0x283656)
        }
      }
    }
  }
  for(const b of site.buildings) if(!b.own && b.dist<275 && b.p.length>=3) walls(b)
  face([[-395,-395],[395,-395],[395,395],[-395,395]].map(p=>point(p,0)),0x84956a,0x24314a,1)
  function line(a,b,w,h,col,night) {
    const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)
    if(l<.02) return
    const side=(p,s)=>point([p[0]+s*dy/l*w,p[1]-s*dx/l*w],h)
    face([side(a,1),side(a,-1),side(b,-1),side(b,1)],col,night)
  }
  for(const {p,kind} of site.roads) for(let i=1;i<p.length;i++){
    const w=kind==='residential'?3:kind==='service'?1.9:1.3
    line(p[i-1],p[i],w+.52,.036,0xccccbb,0x334059)
    line(p[i-1],p[i],w,.06,0x848a8a,0x111d30)
  }
  // Sparse landmarks beside long driveways. These are illustrations, not live parking data.
  for(const {p,kind} of site.roads) if(kind==='service') for(let j=1;j<p.length;j++){
    const [x,y]=p[j-1], dx=p[j][0]-x,dy=p[j][1]-y, len=Math.hypot(dx,dy)
    if(len<10||Math.hypot(x,y)>80)continue
    for(let i=4;i<len-3;i+=6){
      const car=(u,w,h)=>point([x+((i+u)*dx-(3.25+w)*dy)/len,y+((i+u)*dy+(3.25+w)*dx)/len],h)
      const band=(u,v,h,w)=>[car(-u,-w,h),car(v,-w,h),car(v,w,h),car(-u,w,h)]
      const bottom=band(2.04,2.04,.12,.85),body=band(2.04,2.04,.89,.85),roof=band(1.24,.76,1.46,.71)
      const paint=[0x948977,0x6d88a9,0xdddede,0x952819][Math.floor(roll()*4)]
      const dark=[0x57637d,0x1c3547,0x849098,0x4b2731][Math.floor(roll()*4)]
      for(let a=0;a<4;a++){
        const b=(a+1)%4
        face([bottom[a],bottom[b],body[b],body[a]],paint,dark)
        face([body[a],body[b],roof[b],roof[a]],0x344861,0x0e1423)
      }
      face(roof,paint,dark)
      if(i===4){
        const a=car(2.8,1.71,0),b=car(2.8,1.71,4.4)
        face([a,[a[0]+.10,a[1],a[2]],[b[0]+.10,b[1],b[2]],b],0x445063,0x314356)
        face([car(2.57,1.47,4.4),car(3,1.47,4.4),car(3,1.95,4.4),car(2.57,1.95,4.4)],0xe6e2db,0xffdc91,2)
      }
    }
  }
  // Vegetation is illustrative, not a survey of individual trees.
  for(let i=0;i<75;i++){
    const x=roll()*85-44,y=6+roll()*29,h=5+roll()*10,r=1.6+roll()*1.3
    if(Math.abs(y-13)<3||Math.abs(y-23-Math.abs(x-15)*.57)<4)continue
    const crown=(j,k)=>point([x+Math.cos(j*Math.PI/3)*r*k,y+Math.sin(j*Math.PI/3)*r*k],h-3)
    for(let j=0;j<6;j++){
      const a=crown(j,1),b=crown(j+1,1)
      face([a,b,point([x,y],h)],j%2?0x719669:0x5a8154,0x1c3143,3)
      face([a,b,point([x,y],h-5)],0x345f39,0x0e2333,3)
    }
    face([point([x-.13,y],0),point([x+.13,y],0),point([x+.12,y],h-3),point([x-.12,y],h-3)],0x644432,0x131e27)
  }
  const geometry=new T.BufferGeometry()
  for(const [key,data,n] of [['position',pos,3],['sunny',colors,3],['night',shade,3],['kind',surface,1]])
    geometry.setAttribute(key,new T.Float32BufferAttribute(data,n))
  geometry.setIndex(faces)
  const uniforms={day:{value:1},cloud:{value:0},season:{value:2},indoor:{value:0},horizon:{value:new T.Color()},zenith:{value:new T.Color()}}
  const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms,
    vertexShader:`attribute vec3 sunny,night; attribute float kind;
    uniform float day,cloud,season; varying vec3 tint,world;
    void main(){
      world=position;
      vec3 c=sunny;
      if(kind==3.) c=season<.5?vec3(.43,.48,.51):season>2.5?vec3(.55,.23,.055):c;
      if(kind==1. && season<.5) c=vec3(.83,.88,.95);
      c=mix(c,vec3(dot(c,vec3(.3,.6,.1))),cloud*.23)*(1.-cloud*.35);
      vec3 moon=night*(kind==2.?1.25:1.);
      if(kind==1. && season<.5) moon=vec3(.095,.125,.215);
      tint=mix(moon,c,day);
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec3 tint,world;
    uniform float indoor,cloud,day;uniform vec3 horizon;
    void main(){
      float d=length(world-cameraPosition);
      vec3 c=mix(tint,horizon,smoothstep(18.,285.-cloud*55.,d)*.94);
      vec3 dusk=mix(vec3(.009,.015,.039),c/(1.+c),.59);
      vec3 sunlit=mix(vec3(.26,.58,.94),c,.40)+vec3(.105,.085,.045);
      vec3 plan=mix(dusk,sunlit,day);
      gl_FragColor=vec4(mix(plan,c,indoor),1.);
    }`})
  const town=new T.Mesh(geometry,mat),group=new T.Group()
  const sky=new T.Mesh(new T.SphereGeometry(355,30,16),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`varying float height;void main(){height=normalize(position-cameraPosition).y; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float height; uniform vec3 horizon,zenith;void main(){gl_FragColor=vec4(mix(horizon,zenith,smoothstep(0.,.65,height)),1.);}`
  }))
  sky.renderOrder=-5
  group.name='neighbourhood'
  group.add(town,sky)
  function update({alt,cloud,month}){
    const state=lightState(alt,cloud,month)
    for(const name of ['day','cloud','season']) uniforms[name].value=state[name]
    uniforms.horizon.value.set(0x304666).lerp(new T.Color(0xffceb0),Math.max(0,1-Math.abs(alt)/8)*.56*(1-state.cloud)).lerp(new T.Color(0xe0eef4),state.day)
    uniforms.zenith.value.set(0x0b1631).lerp(new T.Color(0x5ea9ea).lerp(new T.Color(0xabb5c3),state.cloud),state.day)
  }
  function indoor(on){uniforms.indoor.value=on?1:0;sky.visible=on}
  function dispose(){for(const mesh of [town,sky]) {mesh.material.dispose();mesh.geometry.dispose()}}
  indoor(false)
  return {group,indoor,update,dispose}
}
// Both Three releases use this exact factory. Import only the engine selected by the host.
export async function create(canvas,fixture){
  return make(await import('/vendor/three/three.module.min.js'),canvas,fixture)
}
export function build(T,fixture){
  const scene=new T.Scene()
  scene.background=new T.Color(fixture.clear)
  const camera=new T.PerspectiveCamera()
  const ray=new T.Raycaster()
  const geometries={
    box:new T.BoxGeometry(1,1,1),
    sphere:new T.SphereGeometry(.5,32,16),
    cylinder:new T.CylinderGeometry(.5,.5,1,32)
  }
  const meshes=fixture.parts.map(p=>{
    const material=new T.MeshStandardMaterial({
      color:p.color,roughness:p.roughness,metalness:p.metalness,
      transparent:p.alpha<1,opacity:p.alpha,depthWrite:p.alpha===1,
      emissive:p.color,emissiveIntensity:p.glow
    })
    const mesh=new T.Mesh(geometries[p.shape],material)
    mesh.name=p.key
    mesh.userData.id=p.id
    mesh.position.set(...p.p)
    mesh.scale.set(...p.size)
    mesh.castShadow=p.cast
    mesh.receiveShadow=p.receive
    scene.add(mesh)
    return mesh
  })
  const l=fixture.light
  const key=new T.DirectionalLight(l.fill,1.65)
  key.position.set(...l.key)
  const spot=new T.SpotLight(l.color,5,l.range,l.angle*Math.PI/180,.45,2)
  spot.position.set(...l.position)
  spot.target.position.set(...l.target)
  spot.castShadow=true
  spot.shadow.mapSize.set(1024,1024)
  spot.shadow.camera.near=.025
  spot.shadow.bias=-.00035
  spot.shadow.normalBias=.001
  scene.add(new T.AmbientLight(l.fill,.86),key,key.target,spot,spot.target)
  let size
  function update(f){
    size=[f.width,f.height]
    camera.aspect=f.width/f.height
    camera.fov=f.fov
    camera.near=ray.near=f.near
    camera.far=ray.far=f.far
    camera.position.set(...f.eye)
    camera.lookAt(...f.target)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    spot.visible=f.lamp
    meshes.forEach((m,i)=>{
      const p=fixture.parts[i]
      m.visible=(!p.only||p.only===f.place)&&!(f.packed&&p.id==='stand')
      if(p.movable)m.position.x=p.p[0]+f.offset
      if(p.glow)m.material.emissiveIntensity=f.lamp?p.glow:0
    })
    scene.updateMatrixWorld()
  }
  function pick(x,y){
    ray.setFromCamera(new T.Vector2(2*x/size[0]-1,1-2*y/size[1]),camera)
    return [...new Set(ray.intersectObjects(meshes.filter(m=>m.visible),false).map(h=>h.object.name))]
  }
  function project(point){
    const p=new T.Vector3(...point).project(camera)
    return [(1+p.x)*size[0]/2,(1-p.y)*size[1]/2]
  }
  function release(){
    spot.shadow.dispose()
    for(const m of meshes)m.material.dispose()
    for(const g of Object.values(geometries))g.dispose()
    scene.clear()
  }
  return {scene,camera,update,pick,project,release,spot}
}
export async function make(T,canvas,fixture){
  const context=canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,stencil:false,preserveDrawingBuffer:false})
  if(!context)throw Error('WebGL 2 unavailable')
  const renderer=new T.WebGLRenderer({canvas,context,alpha:false,antialias:true})
  const model=build(T,fixture)
  const old=String(T.REVISION)==='160'
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=old?T.PCFSoftShadowMap:T.PCFShadowMap
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.NoToneMapping
  let width,height
  return {
    info:{version:'r'+T.REVISION,shadow:old?'PCFSoft 1024':'PCF 1024',spotCd:5,ambient:.86,directional:1.65,
      pick:'Raycaster on visible triangles',samples:context.getParameter(context.SAMPLES),
      halfAngleDeg:fixture.light.angle,rangeM:fixture.light.range,penumbra:.45,decay:2,
      output:'sRGB, no tone mapping',limitations:'PCF filters differ by release. Host retries on a fresh canvas.'},
    draw(frame){
      if(frame.width!==width||frame.height!==height){
        width=frame.width;height=frame.height;renderer.setSize(width,height,false)
      }
      model.update(frame)
      renderer.render(model.scene,model.camera)
    },
    pick:model.pick,project:model.project,
    dispose(){model.release();renderer.dispose()}
  }
}

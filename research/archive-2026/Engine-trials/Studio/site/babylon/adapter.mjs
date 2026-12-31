// The studio serves the pinned UMD with a module-local storage guard.
export async function create(canvas,fixture){
  await import('/vendor/babylon/babylon.js')
  const B=globalThis.BABYLON
  const engine=new B.Engine(canvas,true,{alpha:false,depth:true,stencil:false,preserveDrawingBuffer:false,
    useExactSrgbConversions:true,doNotHandleContextLost:true},false)
  let lost
  try{
    if(engine.webGLVersion!==2)throw Error('WebGL 2 required')
    engine.setHardwareScalingLevel(1)
    const a=make(B,engine,fixture)
    await new Promise((resolve,reject)=>{
      lost=()=>reject(Error('Context lost during preparation'))
      canvas.addEventListener('webglcontextlost',lost,{once:true})
      a.scene.onReadyTimeoutDuration=9000
      a.scene.onReadyTimeoutObservable.addOnce(()=>reject(Error('Scene preparation timed out')))
      a.scene.executeWhenReady(resolve)
    })
    return a
  }catch(error){engine.dispose();throw error}
  finally{if(lost)canvas.removeEventListener('webglcontextlost',lost)}
}
export function make(B,engine,fixture){
  const scene=new B.Scene(engine)
  scene.useRightHandedSystem=true
  const vec=p=>B.Vector3.FromArray(p)
  const rgb=hex=>B.Color3.FromHexString(hex).toLinearSpace(true)
  scene.clearColor=B.Color4.FromHexString(fixture.clear+'ff')
  const camera=new B.FreeCamera('view',new B.Vector3(0,1,4),scene)
  camera.fovMode=B.Camera.FOVMODE_VERTICAL_FIXED
  camera.setTarget(B.Vector3.Zero())
  camera.minZ=.01;camera.maxZ=30
  scene.activeCamera=camera
  const l=fixture.light
  const ambient=new B.HemisphericLight('ambient',B.Axis.Y,scene)
  ambient.groundColor=ambient.diffuse=rgb(l.fill)
  ambient.specular=B.Color3.Black()
  ambient.intensity=.86
  const directional=new B.DirectionalLight('fill',vec(l.key).normalize().scale(-1),scene)
  directional.diffuse=directional.specular=rgb(l.fill)
  directional.intensityMode=B.Light.INTENSITYMODE_ILLUMINANCE
  directional.intensity=1.65
  const angle=l.angle*Math.PI/90
  const lamp=new B.SpotLight('task',vec(l.position),vec(l.target).subtract(vec(l.position)).normalize(),angle,1,scene)
  lamp.innerAngle=angle*.55
  // Inverse square with a finite range and an explicit inner cone.
  lamp.falloffType=B.Light.FALLOFF_GLTF
  lamp.intensityMode=B.Light.INTENSITYMODE_LUMINOUSINTENSITY
  lamp.intensity=5
  lamp.diffuse=lamp.specular=rgb(l.color)
  lamp.range=l.range
  lamp.shadowMinZ=.025;lamp.shadowMaxZ=l.range
  const shadows=new B.ShadowGenerator(1024,lamp)
  shadows.usePercentageCloserFiltering=true
  shadows.filteringQuality=B.ShadowGenerator.QUALITY_HIGH
  shadows.bias=.00035
  shadows.normalBias=.001
  const nodes=fixture.parts.map(p=>{
    const mesh=p.shape==='box'?B.MeshBuilder.CreateBox(p.key,{size:1},scene):
      p.shape==='cylinder'?B.MeshBuilder.CreateCylinder(p.key,{height:1,diameter:1,tessellation:32},scene):
      B.MeshBuilder.CreateSphere(p.key,{diameter:1,segments:14},scene)
    mesh.metadata={id:p.id,key:p.key}
    mesh.position.copyFromFloats(...p.p)
    mesh.scaling.copyFromFloats(...p.size)
    const mat=new B.PBRMaterial(p.key,scene)
    mat.albedoColor=rgb(p.color)
    mat.roughness=p.roughness
    mat.metallic=p.metalness
    mat.alpha=p.alpha
    if(p.alpha<1){
      mat.transparencyMode=B.Material.MATERIAL_ALPHABLEND
      mat.disableDepthWrite=true
      mat.useSpecularOverAlpha=false
      mat.useRadianceOverAlpha=false
    }
    if(p.glow)mat.emissiveColor=mat.albedoColor.scale(p.glow)
    mesh.material=mat
    mesh.receiveShadows=p.receive
    if(p.cast)shadows.addShadowCaster(mesh,false)
    return mesh
  })
  let w,h
  function draw(f){
    if(f.width!==w||f.height!==h){
      w=f.width;h=f.height;engine.setSize(w,h,true)
    }
    camera.minZ=f.near;camera.maxZ=f.far
    camera.fov=f.fov*Math.PI/180
    camera.position.copyFromFloats(...f.eye)
    camera.setTarget(vec(f.target))
    lamp.intensity=f.lamp?5:0
    for(const [i,m] of nodes.entries()){
      const p=fixture.parts[i]
      m.setEnabled((!p.only||p.only===f.place)&&!(p.id==='stand'&&f.packed))
      if(p.movable)m.position.x=p.p[0]+f.offset
      if(p.glow)m.material.emissiveColor=m.material.albedoColor.scale(f.lamp?p.glow:0)
    }
    scene.render()
  }
  function pick(x,y){
    const ray=scene.createPickingRay(x,y,B.Matrix.Identity(),camera,false)
    return scene.multiPickWithRay(ray,m=>m.isEnabled()&&m.isVisible&&m.isPickable)
      .sort((a,b)=>a.distance-b.distance).map(hit=>hit.pickedMesh.metadata.key)
  }
  function project(p){
    const pixel=B.Vector3.Project(vec(p),B.Matrix.Identity(),scene.getTransformMatrix(),camera.viewport.toGlobal(w,h))
    return [pixel.x,pixel.y]
  }
  return {draw,pick,project,scene,dispose(){scene.dispose();engine.dispose()},
    info:{version:B.Engine.Version,pick:'createPickingRay + multiPickWithRay triangles',shadowMap:1024,
      filter:shadows.filter,pcf:shadows.usePercentageCloserFiltering,spotCd:5,hemispheric:.86,directional:1.65,
      note:'PBR, equal sky and ground, glTF spot falloff. Host recreates canvas. Storage probe disabled in module scope.'}}
}

import * as T from '/three-vendor/three.module.min.js';

export async function create(canvas, data) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,stencil:false,preserveDrawingBuffer:false});
  if (!gl) throw Error('WebGL2 unavailable');
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:false,antialias:false,stencil:false});
  renderer.outputColorSpace=T.LinearSRGBColorSpace;
  renderer.setSize(960,540,false);
  renderer.setClearColor(new T.Color(...data.clear),1);
  renderer.sortObjects=false;
  const scene=new T.Scene(), camera=new T.Camera(), uVP={value:new T.Matrix4()};
  for(const {position,color,transparent} of data.batches) {
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(position,3));
    geometry.setAttribute('color',new T.BufferAttribute(color,4));
    const material=new T.RawShaderMaterial({
      uniforms:{uVP},transparent,side:T.DoubleSide,forceSinglePass:true,depthWrite:!transparent,
      depthFunc:T.LessEqualDepth,toneMapped:false,
      blending:transparent?T.CustomBlending:T.NoBlending,
      blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
      vertexShader:`precision highp float;
        attribute vec3 position;
        attribute vec4 color;
        uniform mat4 uVP;
        varying vec4 tint;
        void main(){gl_Position=uVP*vec4(position,1.0);tint=color;}`,
      fragmentShader:`precision highp float;
        varying vec4 tint;
        void main(){gl_FragColor=tint;}`
    });
    const mesh=new T.Mesh(geometry,material);
    mesh.frustumCulled=false;
    scene.add(mesh);
  }
  return {
    draw(vp){uVP.value.fromArray(vp);renderer.render(scene,camera);},
    dispose(){
      for(const m of scene.children){m.geometry.dispose();m.material.dispose();}
      renderer.dispose();
    }
  };
}

import { Renderer } from '/vendor/ogl/src/core/Renderer.js';
import { Transform } from '/vendor/ogl/src/core/Transform.js';
import { Mesh } from '/vendor/ogl/src/core/Mesh.js';
import { Geometry } from '/vendor/ogl/src/core/Geometry.js';
import { Program } from '/vendor/ogl/src/core/Program.js';

const vertex = `precision highp float;
  attribute vec3 position;
  attribute vec4 color;
  uniform mat4 uVP;
  varying vec4 tint;
  void main(){gl_Position=uVP*vec4(position,1.0);tint=color;}`;
const fragment = `precision highp float;
  varying vec4 tint;
  void main(){gl_FragColor=tint;}`;

export async function create(canvas, data) {
  const attrs = {alpha:false, antialias:false, depth:true, stencil:false,
    preserveDrawingBuffer:false, premultipliedAlpha:true};
  // OGL tries WebGL1 on failure. Require WebGL2 before constructing the renderer.
  const gl = canvas.getContext('webgl2', attrs);
  if (!gl) throw Error('WebGL2 unavailable');
  const renderer = new Renderer({canvas, width:960, height:540, dpr:1, webgl:2, ...attrs});
  if (!renderer.isWebgl2 || gl !== renderer.gl) throw Error('WebGL2 context mismatch');
  gl.clearColor(...data.clear, 1);
  gl.clearDepth(1);
  // OGL 1.0.11 caches LEQUAL before setting it on a fresh context.
  gl.depthFunc(gl.LEQUAL);
  const scene = new Transform(), uVP = {value:null};
  for (const {position, color, transparent} of data.batches) {
    const geometry = new Geometry(gl, {
      position:{size:3, data:position}, color:{size:4, data:color}
    });
    const program = new Program(gl, {vertex, fragment, uniforms:{uVP},
      transparent, cullFace:null, depthFunc:gl.LEQUAL, depthWrite:!transparent});
    // The canvas uses premultiplied alpha. The fixture supplies straight RGBA.
    if (transparent) program.setBlendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    new Mesh(gl, {geometry, program, frustumCulled:false}).setParent(scene);
  }
  return {
    draw(vp) {
      uVP.value = vp;
      renderer.render({scene, sort:false, frustumCull:false, update:false});
    },
    dispose() {
      gl.useProgram(null);
      for (const {geometry, program} of scene.children) {
        geometry.remove();
        gl.deleteShader(program.vertexShader);
        gl.deleteShader(program.fragmentShader);
        program.remove();
      }
      scene.children.length = 0;
      renderer.state.uniformLocations.clear();
    }
  };
}

// Desk 02. The host owns projection, display RGB, frame scheduling and fallback.
const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec4 color;
uniform mat4 uVP;
varying vec4 vColor;
void main() {
  gl_Position = uVP * vec4(position, 1.0);
  vColor = color;
}`;
const fragmentSource = `
precision highp float;
varying vec4 vColor;
void main() { gl_FragColor = vColor; }`;

async function runtime() {
  if (!globalThis.BABYLON) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/vendor/babylon/babylon.js';
      script.onload = resolve;
      script.onerror = () => reject(new Error('Missing local Babylon.js 7.54.3'));
      document.head.append(script);
    });
  }
  if (globalThis.BABYLON?.Engine.Version !== '7.54.3') throw new Error('Babylon.js version mismatch');
  return globalThis.BABYLON;
}

export async function create(canvas, data) {
  const attributes = { alpha: false, antialias: false, depth: true, stencil: false, preserveDrawingBuffer: false };
  const gl = canvas.getContext('webgl2', attributes);
  if (!gl) throw new Error('WebGL2 unavailable');
  const B = await runtime();
  const [width, height] = [canvas.width, canvas.height];
  const engine = new B.Engine(canvas, false, attributes, false);
  try {
    engine.setSize(width, height);
    engine.setDepthFunctionToLessOrEqual();
    const scene = new B.Scene(engine);
    scene.clearColor = new B.Color4(...data.clear, 1);
    scene.skipFrustumClipping = true;
    scene.skipPointerMovePicking = true;
    // Babylon requires an active camera. The shader ignores its matrices.
    scene.activeCamera = new B.FreeCamera('unused', B.Vector3.Zero(), scene);
    const matrix = B.Matrix.Identity();
    const jobs = data.batches.map(({position, color, transparent}, i) => {
      const mesh = new B.Mesh('batch' + i, scene);
      mesh.alwaysSelectAsActiveMesh = true;
      mesh.isPickable = false;
      mesh.isUnIndexed = true;
      mesh.alphaIndex = i;
      mesh.setVerticesData(B.VertexBuffer.PositionKind, position, false, 3);
      mesh.setVerticesData(B.VertexBuffer.ColorKind, color, false, 4);
      const material = new B.ShaderMaterial('display' + i, scene, {vertexSource, fragmentSource}, {
        attributes: ['position', 'color'], uniforms: ['uVP'], needAlphaBlending: transparent
      });
      material.backFaceCulling = false;
      material.disableDepthWrite = transparent;
      material.alphaMode = B.Constants.ALPHA_COMBINE;
      material.setMatrix('uVP', matrix);
      mesh.material = material;
      return material.forceCompilationAsync(mesh);
    });
    await Promise.all(jobs);
    return {
      draw(vp) {
        B.Matrix.FromArrayToRef(vp, 0, matrix);
        scene.render(false);
      },
      dispose() { engine.dispose(); }
    };
  } catch (e) {
    engine.dispose();
    throw e;
  }
}

// Matched laboratory only. See README.md for the offline dependency.
import * as pc from '/vendor/playcanvas/playcanvas.min.mjs'

export async function create(canvas, data) {
  const device = new pc.WebglGraphicsDevice(canvas, {
    powerPreference: 'default',
    alpha: false, antialias: false, depth: true, stencil: false, preserveDrawingBuffer: false
  })
  const shader = new pc.Shader(device, {
    name: 'Matched vertex colors',
    shaderLanguage: pc.SHADERLANGUAGE_GLSL,
    attributes: { position: pc.SEMANTIC_POSITION, color: pc.SEMANTIC_COLOR },
    vshader: `#version 300 es
      precision highp float;
      in vec3 position;
      in vec4 color;
      uniform mat4 uVP;
      out vec4 vColor;
      void main() {
        gl_Position = uVP * vec4(position, 1.0);
        vColor = color;
      }`,
    fshader: `#version 300 es
      precision highp float;
      in vec4 vColor;
      out vec4 fragColor;
      void main() { fragColor = vColor; }`
  })
  const vpSlot = device.scope.resolve('uVP')
  const xyz = new pc.VertexFormat(device, [
    { semantic: pc.SEMANTIC_POSITION, components: 3, type: pc.TYPE_FLOAT32 }
  ])
  const rgba = new pc.VertexFormat(device, [
    { semantic: pc.SEMANTIC_COLOR, components: 4, type: pc.TYPE_FLOAT32 }
  ])
  const opaque = new pc.DepthState(pc.FUNC_LESSEQUAL, true)
  const translucent = new pc.DepthState(pc.FUNC_LESSEQUAL, false)
  const blend = new pc.BlendState(true, pc.BLENDEQUATION_ADD,
    pc.BLENDMODE_SRC_ALPHA, pc.BLENDMODE_ONE_MINUS_SRC_ALPHA)
  const batches = data.batches.map(({ position, color, transparent }) => {
    const count = position.length / 3
    return {
      positions: new pc.VertexBuffer(device, xyz, count, { data: position }),
      colors: new pc.VertexBuffer(device, rgba, count, { data: color }),
      primitive: { type: pc.PRIMITIVE_TRIANGLES, base: 0, count, indexed: false },
      depth: transparent ? translucent : opaque,
      blend: transparent ? blend : pc.BlendState.NOBLEND
    }
  })
  const clear = { color: [...data.clear, 1], depth: 1,
    flags: pc.CLEARFLAG_COLOR | pc.CLEARFLAG_DEPTH }

  return {
    draw(vp) {
      device.updateBegin()
      device.setViewport(0, 0, canvas.width, canvas.height)
      device.setScissor(0, 0, canvas.width, canvas.height)
      device.clear(clear)
      device.setCullMode(pc.CULLFACE_NONE)
      device.setShader(shader)
      vpSlot.setValue(vp)
      for (const batch of batches) {
        device.setDepthState(batch.depth)
        device.setBlendState(batch.blend)
        device.setVertexBuffer(batch.positions)
        device.setVertexBuffer(batch.colors)
        device.draw(batch.primitive)
      }
      device.updateEnd()
    },
    dispose() {
      for (const batch of batches) {
        batch.positions.destroy()
        batch.colors.destroy()
      }
      shader.destroy()
      device.destroy()
    }
  }
}

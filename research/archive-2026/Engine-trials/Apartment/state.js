(() => {
  'use strict'
  const poses = ['overview', 'studio', 'exact', 'coarse']
  const tasks = ['one', 'zero']

  function next(state, action) {
    if (action === 'reset') return { pose: 'overview', task: 'one', coarse: false }
    if (tasks.includes(action)) return { ...state, task: action }
    if (!poses.includes(action)) throw new Error('Unknown control')
    const coarse = action === 'coarse' || (action !== 'exact' && state.coarse)
    return { ...state, pose: action, coarse }
  }

  function location(scene, state) {
    if (state.coarse) return { id: 'head', place: 'cab', point: null }
    const { id, place, point } = scene.items.find(item => item.id === 'head')
    return { id, place, point }
  }

  function frame(scene, state, edge) {
    const { position, target, quaternion, fov, near, far } = scene.cameras[state.pose]
    const camera = { position, target, quaternion, fov, aspect: 1, near, far }
    const overrides = state.coarse ? scene.cameras.coarse.overrides : {}
    return { ...state, camera, width: edge, height: edge, overrides }
  }

  function hit(scene, frame, indices) {
    for (const index of indices) {
      const node = scene.nodes[index]
      if (!node || node.type !== 'Mesh' || !node.visible) continue
      if (frame.overrides[index]?.visible === false || (frame.coarse && node.item === 'head')) continue
      for (const kind of ['item', 'place', 'furniture', 'room']) {
        if (node[kind]) return { kind, id: node[kind], node: index }
      }
      // Unlabelled architecture occludes objects behind it, as in the source viewer.
      return { kind: 'surface', id: null, node: index }
    }
    return null
  }

  function aim(scene) {
    const { point, foot } = scene.items.find(item => item.id === 'head')
    return point.map((v, i) => (v + foot[i]) / 2)
  }

  window.apartmentView = Object.freeze({ poses, tasks, next, location, frame, hit, aim })
})()

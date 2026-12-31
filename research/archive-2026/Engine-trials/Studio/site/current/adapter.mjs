import { make } from '/three/adapter.mjs'
import * as Three from '/vendor/current/three.module.js'

export async function create(canvas, fixture) {
  return make(Three, canvas, fixture)
}

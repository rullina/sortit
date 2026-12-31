// Preserve UV seams and hard edges. Merge only byte-identical P/N/UV tuples.
import assert from 'node:assert/strict'

export function packGeometry() {
  const chunks = [], geometries = [], records = new Map()
  let offset = 0
  const append = data => {
    const start = offset
    chunks.push(Buffer.from(data.buffer,data.byteOffset,data.byteLength))
    offset += data.byteLength
    return [start,data.length]
  }
  function add(g) {
    if (records.has(g)) return records.get(g)
    const {position, normal, uv} = g.attributes
    assert.ok(position.count === normal.count && position.count === uv.count)
    for (const a of [position,normal,uv]) {
      assert.ok(!a.isInterleavedBufferAttribute && a.array instanceof Float32Array)
      assert.ok(a.array.every(Number.isFinite))
    }
    const words = a => new Uint32Array(a.array.buffer,a.array.byteOffset,a.array.length)
    const p = words(position), n = words(normal), u = words(uv)
    const pos = [], norm = [], tex = [], remap = new Map()
    const index = new Uint32Array(g.index ? g.index.count : position.count)
    assert.equal(index.length % 3,0)
    for (let i=0;i<index.length;i++) {
      const j = g.index ? g.index.getX(i) : i
      assert.ok(j >= 0 && j < position.count)
      const x = j*3, s = j*2
      const key = [p[x],p[x+1],p[x+2],n[x],n[x+1],n[x+2],u[s],u[s+1]].join(',')
      if (!remap.has(key)) {
        remap.set(key,pos.length/3)
        pos.push(p[x],p[x+1],p[x+2])
        norm.push(n[x],n[x+1],n[x+2])
        tex.push(u[s],u[s+1])
      }
      index[i] = remap.get(key)
    }
    const record = {position:append(Uint32Array.from(pos)),normal:append(Uint32Array.from(norm)),
      uv:append(Uint32Array.from(tex)),index:append(index)}
    const id = geometries.push(record)-1
    records.set(g,id)
    return id
  }
  return {geometries, add, bytes:()=>Buffer.concat(chunks)}
}

import { generate, samples, variants, referenceCount } from './samples.mjs'
import { createMatcher } from './match.mjs'

export function openTrial() {
  let match = null, id = 0, variant = 0, previous = null
  return {
    view() {
      const pixels = generate(id, variants[variant])
      return { pixels, id, variant, canUndo: !!previous, result: match ? match(pixels) : null }
    },
    optIn() {
      match ??= createMatcher(Array.from({ length: referenceCount }, (_, n) => generate(n)))
    },
    choose(next, mode) {
      if (!Number.isInteger(next) || !samples[next] || !Number.isInteger(mode) || !variants[mode]) {
        throw new RangeError('Select a built-in sample and view.')
      }
      if (next === id && mode === variant) return
      previous = { id, variant }
      id = next
      variant = mode
    },
    undo() {
      if (!previous) return
      id = previous.id
      variant = previous.variant
      previous = null
    },
    reset() {
      match = previous = null
      id = variant = 0
    }
  }
}

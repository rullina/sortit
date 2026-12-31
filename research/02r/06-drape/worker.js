'use strict'
try {
  importScripts('../../../packing/pile/fold.js', '../../../packing/pile/pile.js',
    '../../../packing/transport/ranking.js', 'experiment.js')
  const results = ['tee', 'sweat'].map(id => compare(id, pileRun, pileMeasure))
  postMessage({ results })
} catch (error) {
  postMessage({ error: error.message })
}
close()

'use strict'
// Build an offline single file with the unchanged trial sources, no network or eval.
const fs = require('node:fs')
const path = require('node:path')
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n')
function build() {
  const modules = ['core','solver','garments'].map(name =>
    "load('./"+name+".cjs', function(module, require){\n"+read(name+'.cjs')+"\n})").join('\n')
  return read('proof.template.html').replace('/* TRIAL */',() => modules)
}
if (require.main === module) {
  if (!process.argv[2]) throw Error('Supply a new output path for fold.html')
  fs.writeFileSync(process.argv[2],build(),{flag:'wx'})
}
module.exports = {build}

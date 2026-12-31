import assert from "node:assert/strict"
import { isDeepStrictEqual } from "node:util"
import { readFileSync } from "node:fs"
import { join as path } from "node:path"
import { pathToFileURL } from "node:url"
const src=process.env.SORTIT_QA_SRC
assert(src)
const load = file => import(pathToFileURL(path(src,file)))
const json = file => JSON.parse(readFileSync(path(src,file),"utf8"))
const lab = "3c266be/research/02r/08-intent/"
const {cases,score} = await load(lab+"cases.mjs")
const {compare,context,join,sample} = await load(lab+"intent.mjs")
const {parse} = await load("f621495/capture/index.js")
const {whenSaid} = await load("f621495/capture/notes.js")
const w = json(lab+"lexicon.json")
const pins = json("pins.json")
const base = "b02ad84", revision = "f621495", isolated = "3c266be"
const pick = pin => ["capture/notes.js","capture/index.js"].map(f => readFileSync(path(src,pin,f)))
assert.deepEqual(pick(isolated),pick(base))
assert.deepEqual(pick(revision)[0],pick(base)[0])
const data = { pins:[base,revision,isolated].map(k=>pins[k]), panel:"phrase-policy", boundary:"whole-batch parsing only, no callbacks", cases:[], counts:{}, limits:["Review is stricter than product policy. Parser proposals only."] }
const project = e => e.map(({kind,item,place})=>({kind,item,place}))
const more = [
  ["Hedged bag", join(w.seems,sample.replace(w.cabinet,w.bag)),false,[]],
  ["Shelf without number", join(w.head,w.put,w.on,w.shelfAcc),false,[]],
  ["Bare shelf in specified cabinet", join(sample,"01",w.on,w.shelfAcc),true,[]],
  ["Wrong shelf number", join(sample,w.on,w.shelfAcc,"04"),false,[]],
  ["Unique fully qualified shelf", join(sample,"02",w.on,w.shelfAcc,"03"),true,[{kind:"seen",item:"head",place:"t03"}]],
  ["Same shelf number, two cabinets",join(w.head,w.put,w.on,w.shelfAcc,"03"),true,[]]
].map(([name,text,second,expected])=>({name,text,second,expected}))
for(const {name,text,second,expected} of [...cases,...more]){
  const ctx=context(second)
  const {current,trial}=compare(text,second)
  const said=whenSaid(text,new Date(2026,0,14,21).getTime())
  const parsed=text.trim() && text.length<=160 && !/[\r\n]/.test(text) ? parse(said.at==null?text:said.rest,ctx) : []
  const offers=parsed.length&&parsed.every(p=>p.status==="ready")?parsed.map(p=>p.event):[]
  const observations=Object.fromEntries([[base,current.events],[revision,offers],[isolated,trial.events]].map(([k,e])=>[k,project(e)]))
  const verdict=Object.fromEntries(Object.entries(observations).map(([key,obs])=>[key,isDeepStrictEqual(obs,expected)?(obs.length?"matched":"held"):(obs.length?"unexpected proposal":"missed")]))
  const set=data.cases.length<40?"original":"extra"
  const totals=data.counts[set]??={}
  for(const [key,v] of Object.entries(verdict)){const count=totals[key]??={};count[v]=(count[v]||0)+1}
  data.cases.push({id:name,set,text,second:!!second,expected,observations,verdict})
}
assert.equal(cases.length,40)
assert.equal(score().current.falseReady.length,15)
assert.equal(score().trial.hits.length,11)
assert.equal(data.cases.length,46)
assert.deepEqual(data.cases.at(-1).observations[isolated],[])
assert.equal(data.cases.at(-2).observations[isolated][0].place,"t03")
assert.equal(data.cases.find(c=>c.id==="Negative scope").verdict[revision],"held")
console.log(JSON.stringify(data,null,2))

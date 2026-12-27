'use strict'
// Synthetic measured envelopes. Fixed XYZ axes, mm and g. No pressure or drape model.
const item = (id,sizeMm,massG,flags) => ({id,sizeMm,massG,...flags})
const bag = (id,innerMm,openingMm,limitG,items) => ({id,innerMm,openingMm,limitG,items})
const protectedGear = {fragile:true,protected:true}
const garment = {soft:true,turn:true}
const {packing:v1} = require('../../contracts/v1/room-trip.json')
// v1 supplies no pocket load rating. Use a synthetic limit equal to the declared mass.
const pocket = (id,opening) => bag('v1-'+id,[...v1.innerMm],opening,v1.massG,[
  item(v1.item,[...v1.envelopeMm],v1.massG,protectedGear)
])
const cases = [
  pocket('clear',[...v1.clearOpeningMm]),
  pocket('narrow',[...v1.narrowOpeningMm]),
  pocket('exact',[80,90]),
  pocket('minus-one',[79,90]),
  pocket('unknown',null),
  bag('photo',[420,300,180],[400,280],4800,[
    item('camera-case',[200,150,130],340,{...protectedGear,first:true}),
    item('camera',[140,90,90],780,{...protectedGear,inside:'camera-case'}),
    item('lens-case',[120,150,130],650,{...protectedGear,turn:true}),
    item('head',[80,90,80],230,protectedGear),
    item('charger',[130,80,60],290,{turn:true}),
    item('power-bank',[130,80,30],210,{turn:true}),
    item('filter-tin',[90,90,30],110,protectedGear),
    item('cables',[100,80,40],130,{turn:true,soft:true}),
    item('card-wallet',[80,50,15],40,{first:true,turn:true})
  ]),
  bag('clothing',[480,340,200],[460,320],4200,[
    item('jeans',[230,300,55],660,garment),
    item('hoodie',[230,300,85],520,garment),
    item('tee-a',[230,150,35],160,garment),
    item('tee-b',[230,150,35],155,garment),
    item('towel',[230,150,50],260,garment),
    item('socks-a',[110,90,55],75,garment),
    item('socks-b',[110,90,55],70,garment),
    item('rain-shell',[210,140,60],305,{...garment,first:true})
  ]),
  bag('identical',[320,220,120],[300,200],1200,
    Array.from({length:12},(_,i) => item('brick-'+i,[100,100,60],100))),
  // The first box fits last. Load two half-width supports first to complete.
  bag('adversarial',[260,140,110],[240,120],1100,[
    item('retrieve',[240,120,40],200,{first:true}),
    item('left',[120,120,70],450),
    item('right',[120,120,70],450)
  ]),
  bag('novel',[323,233,131],[307,211],1901,[
    item('fin',[69,211,97],401,{turn:true}),
    item('plate',[173,89,64],361),
    item('cube',[65,89,64],197),
    item('cap',[238,89,67],310,{first:true}),
    item('rod',[122,238,31],250,{turn:true}),
    item('gauge',[238,122,100],380,protectedGear)
  ]),
  bag('nested',[180,120,100],[180,120],650,[
    item('sensor',[30,20,20],80,{inside:'pouch',first:true,...protectedGear}),
    item('case',[120,120,100],360,{protected:true}),
    item('pouch',[80,50,50],60,{inside:'case',protected:true}),
    item('grip',[60,120,90],150)
  ]),
  bag('unknown',[210,170,130],[190,150],1300,[
    item('cell',[50,40,20],60),
    item('unknown-size',null,50),
    item('missing-mass',[80,70,30],null),
    item('uncased',[110,90,90],210,{fragile:true,soft:true}),
    item('host',[100,90,80],110),
    item('unknown-child',null,70,{inside:'host'})
  ]),
  bag('overload',[200,100,100],[200,100],999,[
    item('a',[100,100,100],500), item('b',[100,100,100],500)
  ]),
  bag('fixed-turn',[170,110,95],[160,100],450,[
    item('fixed',[100,155,40],210),item('rotates',[100,155,40],210,{turn:true})
  ]),
  bag('no-compression',[250,180,90],[250,180],800,[
    item('jumper',[230,160,91],500,garment)
  ]),
  bag('deadline',[450,310,185],[430,290],6400,
    Array.from({length:36},(_,i) => item('unit-'+i,
      [55+i*17%73,52+i*19%59,31+i*29%61],90+i*7%130,
      {turn:true,first:i%11===0,soft:i%5===0})))
]
module.exports = {cases}

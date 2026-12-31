// Evening workbench. Coordinates in metres, box sizes include both faces.
const parts = []
const oak = '#be8151', edge = '#e6ac76', walnut = '#74402b', ink = '#1e2f39'
const teal = '#21605f', brass = '#e5aa50', paper = '#f5dfbf'
const metal = { metalness:.47, roughness:.34 }
function add(id,key,p,size,color,opts={}) {
  parts.push({id,key,shape:'box',p,size,color,roughness:.72,metalness:0,alpha:1,
    cast:true,receive:true,movable:false,only:null,glow:0,...opts})
}
const room = (...a)=>add('room',...a)
const furniture = (key,p,size,c,o={})=>add('cab',key,p,size,c,{movable:true,...o})
const desk = (...a)=>add('desk',...a)
const bag = (...a)=>add('bag',...a)
const pocket = (...a)=>add('front',...a)
const round = {shape:'cylinder'}, still={cast:false}
room('wall',[0,1,-.56],[3.16,2.16,.08],'#415664',still)
room('skirting',[0,.055,-.505],[3.16,.11,.03],ink)
room('return',[-1.54,1,.32],[.08,2.16,1.84],'#2b414d')
for(let i=0;i<13;i++) room('floor'+i,[0,-.035,-.45+i*.15],[3.16,.07,.148],
  ['#855b45','#80543f','#77503f','#865d48'][i%4],still)
room('rug',[.04,.005,.80],[2.1,.01,.80],'#425e63',still)
for(const x of [-.96,-.93,1.01,1.04])room('stripe'+x,[x,.011,.80],[.012,.002,.8],'#c5a278',still)
// A framed geometric print on the back wall.
room('frame',[.32,1.43,-.49],[.62,.76,.04],walnut)
room('mat',[.32,1.43,-.468],[.59,.73,.01],paper)
room('print',[.32,1.43,-.458],[.50,.64,.012],'#a55737')
room('sun',[.39,1.52,-.447],[.23,.23,.012],'#ffc675',{shape:'sphere'})
room('horizon',[.32,1.27,-.439],[.5,.09,.008],'#453948')
room('water',[.32,1.169,-.44],[.50,.115,.008],teal)
for(let i=0;i<10;i++) room('slat'+i,[.84+i*.07,1.08,-.485],[.034,2,.055],'#916348')
// Cabinet. Its shelf cannot be inferred from its outline.
const cx=-.78
furniture('back',[cx,.932,-.431],[.89,1.714,.032],walnut)
for(const s of [-1,1]){
  furniture('side'+s,[cx+s*.432,.933,-.188],[.035,1.712,.48],oak)
  for(const z of [-.33,0]) furniture('foot'+s+z,[cx+s*.36,.045,z],[.065,.09,.065],ink)
}
for(const [i,y] of [.105,.575,1.355,1.78].entries())furniture('board'+i,[cx,y,-.185],[.902,.039,.496],oak)
add('s03','shelf',[cx,.949,-.185],[.832,.034,.49],edge,{movable:true})
add('s03','plate',[cx,.947,.065],[.108,.026,.01],brass,{...metal,movable:true})
for(let i=0;i<2;i++){
  furniture('door'+i,[cx+(i-.5)*.414,.34,.054],[.405,.42,.032],teal)
  furniture('grip'+i,[cx+(i-.5)*.09,.442,.08],[.022,.12,.022],brass,metal)
}
for(let i=0;i<6;i++){
  let h=[.24,.23,.28,.22,.26,.255][i]
  furniture('book'+i,[-1.13+i*.055,1.375+h/2,-.106],[.05,h,.22],[ink,'#c05e3f',paper,teal,oak,ink][i])
  furniture('foil'+i,[-1.13+i*.055,1.415,.006],[.032,.009,.005],edge)
}
for(let i=0;i<3;i++)furniture('linen'+i,[-.72,.635+.083*i,-.132],[.49,.078,.27],[paper,'#b9664c','#8eaca5'][i])
for(const [i,x] of [-1.095,-.974].entries()){
  const h=i?.122:.176
  furniture('lens'+i,[x,.966+h/2,-.09],[.096,h,.096],ink,round)
  furniture('ring'+i,[x,.966+h*.72,-.09],[.10,.01,.10],brass,{...metal,...round})
}
furniture('case',[-.56,1.474,-.13],[.32,.19,.24],'#31404a')
furniture('clasp',[-.56,1.48,-.005],[.045,.042,.012],brass,metal)
// Desk with a small lamp, cable spool, notebooks and a folded tabletop stand.
desk('top',[.62,.73,-.005],[1.48,.06,.77],oak)
desk('lip',[.62,.745,.38],[1.48,.024,.012],edge)
for(const x of [-.035,1.27])for(const z of [-.29,.275])desk('leg'+x+z,[x,.35,z],[.06,.70,.06],ink)
desk('pad',[.41,.764,.062],[.73,.008,.55],'#204044')
for(let i=0;i<2;i++)desk('journal'+i,[1.112,.776+i*.036,.127],[.297,.032,.208],i?paper:'#a6432f')
desk('band',[1.193,.794,.127],[.021,.071,.211],walnut)
for(let i=0;i<3;i++)add('stand','stand'+i,[.12+i*.018,.782,.077],[.016,.026,.338],ink)
add('stand','lock',[.138,.782,.155],[.061,.033,.018],brass,metal)
for(let i=0;i<2;i++)desk('spool'+i,[.79,.778+i*.031,-.17],[.131,.032,.131],i?ink:brass,round)
desk('base',[1.016,.779,-.205],[.235,.038,.235],ink,round)
desk('stem',[1.016,1.115,-.205],[.024,.65,.024],brass,{...round,...metal})
desk('arm',[.881,1.431,-.205],[.295,.025,.03],brass,metal)
desk('crossbar',[.746,1.431,.049],[.025,.025,.534],brass,metal)
desk('shade',[.746,1.379,.304],[.21,.132,.21],'#b85231',round)
desk('bulb',[.746,1.309,.304],[.182,.012,.182],'#ffcd7c',{...round,...still,glow:2})
// One transparent front, an opaque rear and solid piping. No invisible proxies.
bag('body',[.44,.984,.032],[.341,.431,.218],teal)
bag('cap',[.44,1.199,.032],[.31,.038,.19],'#2b7771')
bag('handle',[.44,1.247,.032],[.141,.02,.024],ink)
for(const s of [-1,1]){
  bag('loop'+s,[.44+s*.06,1.226,.032],[.021,.046,.024],ink)
  bag('strap'+s,[.44+s*.096,1.007,-.095],[.05,.338,.038],ink)
  bag('seam'+s,[.44+s*.157,.985,.143],[.012,.426,.012],ink)
}
bag('badge',[.44,1.115,.146],[.095,.043,.012],oak)
for(let i=0;i<3;i++)bag('stitch'+i,[.42+i*.02,1.115,.154],[.009,.021,.005],walnut)
pocket('lining',[.44,.904,.158],[.19,.174,.034],ink)
pocket('base-pocket',[.44,.825,.226],[.166,.015,.102],'#296965')
for(const s of [-1,1])pocket('pipe'+s,[.44+s*.079,.9025,.226],[.008,.14,.102],teal)
pocket('zip',[.44,.978,.226],[.166,.011,.105],brass,metal)
pocket('pull',[.503,.966,.284],[.012,.036,.009],brass,metal)
pocket('window',[.44,.9025,.2765],[.15,.14,.003],'#8adddb',{alpha:.25,cast:false,roughness:.22})
export const anchors = {front:[.44,.865,.225],s03:[-.738,.9985,-.037]}
for(const [only,[x,y,z]] of Object.entries(anchors)){
  const piece=(k,dy,d,h,color,shape='cylinder')=>add('head',only+'-'+k,[x,y+dy,z],[d,h,d],color,
    {only,movable:only==='s03',shape,roughness:.3,metalness:.32})
  piece('base',-.025,.055,.015,ink)
  piece('band',-.015,.054,.005,brass)
  piece('ball',.001,.038,.038,'#fc8d2c','sphere')
  piece('collar',.019,.028,.009,ink)
  piece('plate',.028,.046,.009,brass,'box')
}
export const fixture={parts,clear:'#152032',light:{position:[.746,1.294,.304],target:[.53,.77,.205],
  color:'#ffd396',angle:52,range:3.5,fill:'#d0e1ff',key:[3,5,4]}}



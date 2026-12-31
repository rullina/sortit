// Local survey axes in metres. The map reference point is on the window plane.
export const toApartment = ([right,out], height, [x,floor,z]) => [x+right,height-floor,z-out]

export function lightState(altitude, cloud, month) {
  const limit = n => Math.min(1,Math.max(0,n))
  const a = limit((altitude+7)/15)
  return {day:a*a*(3-2*a),cloud:limit(cloud/100),season:Math.floor(month%12/3)}
}

export function roomInfo({rects}) {
  const area = rects.reduce((sum,[x,z,u,v])=>sum+(u-x)*(v-z),0)
  const [x,z,u,v] = rects[0]
  return rects.length===1 ? {area,width:u-x,depth:v-z} : {area}
}

export function coverage({rooms,views=[]}) {
  return rooms.filter(r=>!views.some(({room,at:[x,,z]})=>room===r.id &&
    r.rects.some(([a,b,c,d])=>x>a && x<c && z>b && z<d))).map(r=>r.id)
}
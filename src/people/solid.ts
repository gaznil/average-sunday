/** Ground-level body discs, shared by the foot controller and people features. */
export interface BodyPoint {x:number; z:number; y?:number}
interface Body {
  id:string
  point:BodyPoint
  touch?:(from:BodyPoint)=>void
}

export const bodyRadius=.24
const clearance=2*bodyRadius
const sameFloor=(a:BodyPoint,b:BodyPoint)=>Math.abs((a.y??0)-(b.y??0))<.7

/** Test the segment as well as its end. An actor already inside may move out in any outward direction. */
export function enters(from:BodyPoint,x:number,z:number,other:BodyPoint,room=clearance){
  if(!sameFloor(from,other)) return false
  const dx=x-from.x,dz=z-from.z,rx=other.x-from.x,rz=other.z-from.z
  const approach=rx*dx+rz*dz
  if(approach<=0||Math.abs(rx)>room+Math.abs(dx)||Math.abs(rz)>room+Math.abs(dz)) return false
  const t=Math.min(1,approach/(dx*dx+dz*dz))
  return (rx-t*dx)**2+(rz-t*dz)**2<room*room-1e-9
}

const worlds=new WeakMap<object,ReturnType<typeof createSolids>>()
export const solidsOf=(world:object)=>worlds.get(world)

export function createSolids(){
  const fixed:Body[]=[]
  const sources:(()=>Iterable<Body>)[]=[]
  function* bodies(){
    yield* fixed
    for(const source of sources) yield* source()
  }
  function blocker(from:BodyPoint,x:number,z:number){
    for(const body of bodies()) if(body.point!==from&&enters(from,x,z,body.point)) return body
  }
  const api={
    add(id:string,point:BodyPoint,touch?:Body['touch']){fixed.push({id,point,touch})},
    source(read:()=>Iterable<Body>){sources.push(read)},
    bind(world:object){worlds.set(world,api)},
    bodies,
    blocker,
    room(at:BodyPoint,ignore?:BodyPoint,gap=clearance){
      for(const {point} of bodies()) if(point!==ignore&&sameFloor(at,point)&&Math.hypot(at.x-point.x,at.z-point.z)<gap) return false
      return true
    },
  }
  return api
}

/** Keep Rapier in charge of walls and furniture, including when sliding sideways around a person. */
export function walkAround(world:object,from:BodyPoint,dx:number,dz:number,sweep:(dx:number,dz:number)=>BodyPoint){
  const solids=solidsOf(world)
  const straight=sweep(dx,dz)
  if(!solids) return straight
  const hit=solids.blocker(from,from.x+straight.x,from.z+straight.z)
  if(!hit) return straight
  hit.touch?.(from)
  const rx=from.x-hit.point.x,rz=from.z-hit.point.z,r=Math.hypot(rx,rz)
  const sideways=(straight.x*rz-straight.z*rx)/r
  const stride=Math.hypot(straight.x,straight.z)
  const tangent=Math.sign(sideways||1)*Math.max(Math.abs(sideways),stride*.55)
  const inward=Math.max(0,Math.min(r-clearance,(rx*-straight.x+rz*-straight.z)/r))
  for(const side of [tangent,-tangent,0]){
    const next=sweep((rz*side-rx*inward)/r,(-rx*side-rz*inward)/r)
    if(!solids.blocker(from,from.x+next.x,from.z+next.z)) return next
  }
  return {x:0,z:0}
}

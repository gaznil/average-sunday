// All identifiers are scoped to one occupied room. Store neither addresses nor report text.
interface Member {id:string;network:string;joined:number}
export interface Policy {
  blocked:[string,string][]
  votes:[string,string,string][]
  removed:string[]
}
export function emptyPolicy():Policy{return {blocked:[],votes:[],removed:[]}}
export const removed=(p:Policy,m:Pick<Member,'id'|'network'>)=>p.removed.includes(m.id)||p.removed.includes(m.network)
export const blocked=(p:Policy,a:string,b:string)=>p.blocked.some(([x,y])=>x===a&&y===b||x===b&&y===a)
export function moderate(p:Policy,a:Member,b:Member,report:boolean,now:number){
  if(a.id===b.id||blocked(p,a.id,b.id)) return false
  p.blocked.push([a.id,b.id])
  if(!report||now-a.joined<120000||a.network===b.network) return false
  // Three people on three connections, so one person with several browsers can't throw somebody out.
  const votes=p.votes.filter(([target])=>target===b.id)
  if(votes.some(([,id,network])=>id===a.id||network===a.network)) return false
  p.votes.push([b.id,a.id,a.network])
  if(votes.length<2) return false
  p.removed.push(b.id,b.network)
  return true
}

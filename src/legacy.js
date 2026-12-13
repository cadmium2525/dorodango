// A reservation lives only on the run. Cancelling that run returns the
// predecessor to play without reconstructing or deleting a saved work.
export function status(state,ball) {
  if(ball.successorId) return '先代'
  if(state.run?.legacy?.parentId===ball.id) return '継承中'
  if(state.series?.id===ball.id) return '大会出場中'
  return ''
}

export function playable(state){
  return state.shelf.filter(b=>!b.successorId && state.run?.legacy?.parentId!==b.id)
}

export function powder(parent,skill=parent.skills[0]??null){
  if(skill!==null&&!parent.skills.includes(skill))throw new Error('先代が持っていない特殊能力です')
  const [stat,second]=[0,1,2,3,4].sort((a,b)=>parent.stats[b]-parent.stats[a])
  const bonus=4+Math.floor(parent.stats[stat]/16)+Math.min(3,parent.wins)
  return {
    parentId:parent.id,generation:(parent.legacy?.generation??1)+1,
    seed:parent.legacy?.seed??parent.seed,color:parent.color,stat,bonus,
    second,skill
  }
}

export function lineage(state,work){
  const byId=new Map(state.shelf.map(b=>[b.id,b]))
  let first=work
  while(first.legacy && first.legacy.parentId<first.id && byId.has(first.legacy.parentId)){
    first=byId.get(first.legacy.parentId)
  }
  const family=[first]
  while(first.successorId>first.id && byId.has(first.successorId)){
    first=byId.get(first.successorId)
    family.push(first)
  }
  return family
}

export function heirName(state){
  const legacy=state.run?.legacy
  if(!legacy)return '泥団子 '+(state.shelf.length+1)
  const parent=state.shelf.find(b=>b.id===legacy.parentId)
  const root=lineage(state,parent)[0]
  const suffix='・'+legacy.generation+'代目'
  return root.name.slice(0,16-suffix.length).replace(/[\uD800-\uDBFF]$/,'')+suffix
}

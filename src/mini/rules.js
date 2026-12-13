// Normalised workbench coordinates. The visible ball has a radius of 0.31–0.45.
export const cap = n=>Math.max(0,Math.min(1,n))
const tau=Math.PI*2
export function randomFor(run,action){
  const slot=run.tour?.bonus ? 12+run.tour.index*2+run.tour.round : run.turn+1
  let seed=((run.seed||0) ^ Math.imul(slot,0x9e3779b9) ^ action)>>>0
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
export function circle(angle,r=1){
  return {x:Math.cos(angle)*r,y:Math.sin(angle)*r}
}
export function clods(random) {
  const stone=Math.floor(random()*5), phase=random()*tau
  return Array.from({length:5},(_,i)=>({
    ...circle(phase+i*tau/5,.393), stone:i===stone||i===(stone+2)%5
  }))
}
export function drops(random,length){
  const order=[]
  while(order.length<length){
    // Avoid adjacent duplicates so each flash has a distinct location.
    const first=order.length===0
    const next=Math.floor(random()*(first?4:3))
    order.push(first||next<order.at(-1)?next:next+1)
  }
  return order
}
export function squeeze(strength,center,half){
  return cap(1-Math.max(0,Math.abs(strength-center)-half)*3.8)
}
// Progress is signed until the player completes a circle. Wiggling back and
// forth in a corner cannot imitate a real revolution in either direction.
export function roll(prev,point,radius,tolerance){
  if(Math.min(Math.hypot(prev.x,prev.y),Math.hypot(point.x,point.y))<.09)return {angle:0,quality:0}
  const angle=Math.atan2(point.y*prev.x-point.x*prev.y,point.x*prev.x+point.y*prev.y)
  if(Math.abs(angle)>Math.PI/2)return {angle:0,quality:0}
  const error=Math.abs(Math.hypot(point.x,point.y)-radius)
  return {angle:angle/tau,quality:cap(1-Math.max(0,error-tolerance)*4.8)}
}
// Integrate how much of each swipe actually passed through the stain.
// Project its centre onto the swipe and clip that circle's chord to the stroke.
export function rub(prev,point,stain,radius){
  const dx=point.x-prev.x,dy=point.y-prev.y,length=Math.hypot(dx,dy)
  if(length<.00001)return 0
  const sx=stain.x-prev.x,sy=stain.y-prev.y
  const middle=(sx*dx+sy*dy)/length
  const perpendicular=(sx*dy-sy*dx)/length
  const half=Math.sqrt(Math.max(0,radius*radius-perpendicular*perpendicular))
  return Math.max(0,Math.min(length,middle+half)-Math.max(0,middle-half))
}
export function dryStep(temperature,position,elapsed,dt,weather){
  const wind=Math.sin(elapsed*1.18)*.072+(weather.temp-25)*.003
  return cap(temperature+(Math.max(-1,Math.min(position,1))*.28+wind)*dt)
}
export function grade(quality,errors){
  return cap(quality*(1-Math.min(.72,errors*.082)))
}

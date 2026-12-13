import {skills,soils,evaluate} from './grow.js'

export function initial(){
  return {version:1,coins:0,wins:0,losses:0,crowns:[0,0,0,0],open:0,
    shelf:[],run:null,series:null,owned:[],recipes:[],record:[],muted:false,title:null,selected:null}
}

export function titles(s){
  return [
    ['見習い職人',true,'最初から取得'],
    ['泥団子職人',s.shelf.length>=1,'1個完成'],
    ['土の探究者',s.shelf.length>=7,'全採取場所を解放'],
    ['公園のエース',s.crowns[0]>0,'公園大会で優勝'],
    ['街のチャンピオン',s.crowns[1]>0,'地区大会で優勝'],
    ['日本一の泥魂',s.crowns[2]>0,'全国大会で優勝'],
    ['世界の覇者',s.crowns[3]>0,'世界大会で優勝'],
    ['伝説の名人',s.shelf.some(b=>b.score>=90),'SSの泥団子を完成'],
    ['奇跡の職人',s.shelf.some(b=>b.pattern),'突然変異を発見'],
    ['百戦錬磨',s.wins>=100,'通算100勝']
  ]
}
export function complete(s,name){
  const r=s.run
  if(!r||r.turn!==12) return
  const ball={...r,...evaluate(r),id:s.shelf.length+1,name:name.trim().slice(0,16)||'泥団子 '+(s.shelf.length+1),
    created:Date.now(),wins:0,losses:0}
  delete ball.guide
  s.run=null
  s.shelf.push(ball);s.selected=ball.id;s.coins+=120
  return ball
}
export const cups=[
  {name:'公園大会',place:'ひだまり公園',level:42},
  {name:'地区大会',place:'風の丘運動場',level:51},
  {name:'全国大会',place:'東京スタジアム',level:60},
  {name:'世界大会',place:'ワールドアリーナ',level:69}
]
export const rounds=['1回戦','準決勝','決勝']
const names=[
  ['コロ丸','あかつち君','公園の主'],
  ['駆ける疾風','河原の怪物','鉄壁の石松'],
  ['浪速の一番星','黒潮エース','富士の剛球'],
  ['サハラの太陽','アンデスの月','大地の王者']
]
const stats=[[10,6,-7,-10,1],[-6,-11,12,10,-5],[3,6,-7,-8,6]]
export function cpu(level,index=0,round=0,name){
  const mean=level+round*4
  const attributes=stats[round].map((v,i)=>Math.round(Math.min(100,mean+v+(i===index?2:0))))
  const ball={stats:attributes,skills:[],cracks:0,seed:index*230+round*59+mean,name:name||names[index][round],
    color:soils[(index*3+round+1)%soils.length].color,pattern:null}
  if(index>=1)ball.skills.push(skills[[0,1,3][round]].name)
  if(index>=2)ball.skills.push(skills[[7,6,0][round]].name)
  if(index===3&&round===2){ball.pattern='金砂';ball.color='#bc8228';ball.skills.push('不屈の泥魂')}
  return {...ball,...evaluate(ball)}
}
export function record(s,player,opponent,match,cup=false){
  const {win,reason}=match
  const field=win?'wins':'losses'
  s[field]++;player[field]++
  let prize=win?60:15,champion=false,next=null
  let stage='自由対戦'
  if (cup&&s.series) {
    const {tier,round}=s.series
    stage=cups[tier].name+' '+rounds[round]
    if(win&&round===2){
      champion=true
      prize+=100*(tier+1)
      s.crowns[tier]++
      if(s.open===tier&&tier<3){s.open++;next=cups[s.open].name}
    }
    if(!win||champion)s.series=null
    else s.series.round++
  }
  s.coins+=prize
  s.record.unshift({id:player.id,who:opponent.name,stage,win,reason,at:Date.now()})
  s.record=s.record.slice(0,100)
  return {prize,champion,next,stage}
}
export function strongest(s,exclude){
  return s.shelf.filter(b=>b.id!==exclude).sort((a,b)=>b.score-a.score||b.wins-a.wins)[0]
}

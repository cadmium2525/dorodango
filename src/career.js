import {skills,soils,evaluate,trainingCups} from './grow.js'
import {heirName} from './legacy.js'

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
    ['百戦錬磨',s.wins>=100,'通算100勝'],
    ['泥の継承者',s.shelf.some(b=>b.legacy),'先代の粉を使って育成完了'],
    ['師を超えし者',s.shelf.some(b=>b.mastered),'先代の記憶に勝利'],
    ['代々の匠',s.shelf.some(b=>b.legacy?.generation>=3),'3代目の泥団子を完成']
  ]
}
export function complete(s,name){
  const r=s.run
  if(!r||r.turn!==12||r.tour||r.event) return
  const parent=r.legacy && s.shelf.find(b=>b.id===r.legacy.parentId)
  if(r.legacy && (!parent||parent.successorId||s.series?.id===parent.id))return
  const ball={...r,...evaluate(r),id:s.shelf.length+1,name:name.trim().slice(0,16)||heirName(s),
    created:Date.now(),wins:0,losses:0}
  delete ball.guide
  delete ball.report
  if(parent)parent.successorId=ball.id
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
export function trainingRival({index,round}){
  const cup=trainingCups[index]
  return cpu(cup.level,index,round,cup.rivals[round])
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
    else {
      s.series.round++
      delete s.series.seed
    }
  }
  if(!cup&&opponent.id&&player.legacy?.parentId===opponent.id){
    stage='先代の記憶'
    if(win&&!player.mastered){
      player.mastered=true
      prize+=100
    }
  }
  s.coins+=prize
  s.record.unshift({id:player.id,who:opponent.name,stage,win,reason,at:Date.now(),
    tactic:match.tactic,rivalTactic:match.rivalTactic,highlight:match.highlight})
  s.record=s.record.slice(0,100)
  return {prize,champion,next,stage}
}
export function strongest(s,exclude){
  return s.shelf.filter(b=>b.id!==exclude).sort((a,b)=>b.score-a.score||b.wins-a.wins)[0]
}

// 36 playtested openings. At least one unmodified preset wins and at
// least one loses in each. The physics test re-checks this on balance edits.
const openings=[
  [1,3,4,15,6,7,8,9,16,11,12,13],
  [4,5,7,8,9,10,12,14,16,26,27,28],
  [2,3,5,6,7,8,10,11,14,15,20,21]
]
export function daily(date=new Date()){
  const key=Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000)
  const index=key%3
  const player=cpu(62,0,index,['岩鉄丸','水切り石','もち太郎'][index])
  const opponent=cpu(61,1,(index+1)%3)
  const shot=3*openings[index][Math.floor(key/3)%12]+index
  return {key,player,opponent,seed:Math.imul(shot,0x9e3779b9)>>>0}
}
export function dailyResult(s,key,win){
  if(!s.daily || s.daily.key<key)s.daily={key,tries:0,won:false}
  if(s.daily.key!==key)return 0
  s.daily.tries++
  if(!win||s.daily.won)return 0
  s.daily.won=true
  s.coins+=40
  return 40
}

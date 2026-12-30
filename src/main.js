import {trackStars} from './stars.js'
import {actorFrame,ACTORS} from './actors.js'
import {makeProps} from './props.js'
import {sin,cos,round,floor,limit,oval,poly,star,wrap} from './drawing.js'
const $=s=>document.querySelector(s)
const $$=s=>[...document.querySelectorAll(s)]
// Bookmarks in articles and profiles may use the previous homepage's fragments.
const previousLinks=new Map([
  ['about-me','about'], ['-about-me','about'], ['-news','news'],
  ['-publications','publications'], ['-internships','experience'],
  ['-my-projects','projects'], ['-honors-and-awards','honors'],
  ['-education','education'], ['-talks--reports','talks'], ['-service','talks'],
  ['-gallery','end-page']
])
function followPreviousLink(){
  const id=previousLinks.get(location.hash.slice(1))
  if(id)document.getElementById(id).scrollIntoView({behavior:'instant'})
}
addEventListener('hashchange',followPreviousLink)
addEventListener('load',followPreviousLink)
const reduced=matchMedia('(prefers-reduced-motion:reduce)')
const calendar=$('.calendar'),date=new Date()
calendar.hidden=false
calendar.querySelector('time').textContent=[date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join(' / ')
calendar.querySelector('small').textContent=date.toLocaleDateString('en-US',{weekday:'short'})

const header=$('#nav'),nav=$('nav'),sections=$$('nav a').map(a=>({a,section:$(a.hash)}))
const hero=$('.cover'),portrait=$('.face'),sky=$('.sky'),field=$('#field'),mill=$('#mill')
const ctx=field.getContext('2d'),mc=mill.getContext('2d')
let active=null,skyVisible=true,millVisible=false
function highlight(){
  header.classList.toggle('scrolled',scrollY>30)
  let current=null
  for(let item of sections)if(item.section.getBoundingClientRect().top<Math.min(innerHeight*.28,210))current=item
  if(innerHeight+scrollY>=document.documentElement.scrollHeight-2)current=sections.at(-1)
  if(active===current)return
  active?.a.removeAttribute('aria-current')
  active=current
  if(active){
    const a=active.a
    a.setAttribute('aria-current','location')
    if(nav.scrollWidth>nav.clientWidth)nav.scrollTo({left:a.offsetLeft-nav.offsetLeft-(nav.clientWidth-a.offsetWidth)/2,behavior:reduced.matches?'instant':'smooth'})
  }else nav.scrollLeft=0
}
trackStars($('#projects'))
const filter=$('.filter')
filter.hidden=false
for(let button of $$('.filter button'))button.addEventListener('click',()=>{
  for(let item of $$('.filter button'))item.setAttribute('aria-pressed',String(item===button))
  for(let row of $$('.paper'))row.hidden=button.dataset.kind==='core'&&row.dataset.core==='false'
  highlight()
})
const qr=$('#qr')
$('#wechat').addEventListener('click',event=>{
  if(qr.showModal){event.preventDefault();qr.showModal()}
})
qr.addEventListener('click',event=>{
  if(event.target===qr&&!(qr.getBoundingClientRect().left<=event.clientX&&event.clientX<=qr.getBoundingClientRect().right&&qr.getBoundingClientRect().top<=event.clientY&&event.clientY<=qr.getBoundingClientRect().bottom))qr.close()
})
for(const video of $$('video')){
  const link=video.closest('a')
  function play(){
    if(reduced.matches)return
    video.play().then(()=>video.classList.add('running')).catch(()=>video.classList.remove('running'))
  }
  function stop(){video.pause();video.classList.remove('running')}
  link.addEventListener('pointerenter',play)
  link.addEventListener('focus',play)
  link.addEventListener('pointerleave',stop)
  link.addEventListener('blur',stop)
  if(window.IntersectionObserver)new IntersectionObserver(([e])=>{
    if(!e.isIntersecting)stop()
    else if(matchMedia('(hover:none)').matches&&e.intersectionRatio>.86)play()
  },{threshold:[0,.87]}).observe(link)
}
if(window.IntersectionObserver){
  const once=new IntersectionObserver(entries=>{
    for(const e of entries)if(e.isIntersecting){e.target.classList.remove('pending');once.unobserve(e.target)}
  },{rootMargin:'35px'})
  for(const box of $$('.base>h2,.paper,.work-list li,.games article,.about-flow,.band-head,#projects h2')){
    if(box.getBoundingClientRect().top<innerHeight)continue
    box.classList.add('reveal','pending');once.observe(box)
  }
  document.documentElement.classList.add('js')
}
// Keep the 80×72 artwork on its own pixel grid. The field is limited to 1080px
// for the scenery and would otherwise resample the face twice on HiDPI screens.
const art=new Map()
const traveler=document.createElement('canvas'),ink=traveler.getContext('2d')
traveler.id='traveler'
sky.append(traveler)
let pixelRatio=1,roadScale=1,roadScaleY=1,lastSprite=null
function drawTraveler(frame,x,y,s){
  const scale=s*roadScale*pixelRatio
  const w=round(frame.width*scale),h=round(frame.height*scale)
  if(w!==traveler.width||h!==traveler.height){
    traveler.width=w;traveler.height=h
    lastSprite=null
  }
  const [ax,ay]=ACTORS.hero.anchor
  const left=round(round(x)*roadScale*pixelRatio-w+ax*scale)
  const top=round(round(y)*roadScaleY*pixelRatio-ay*scale)
  traveler.style.transform='translate('+left/pixelRatio+'px,'+top/pixelRatio+'px)'
  if(frame===lastSprite)return
  lastSprite=frame
  traveler.style.width=w/pixelRatio+'px'
  traveler.style.height=h/pixelRatio+'px'
  ink.setTransform(-1,0,0,1,w,0)
  ink.clearRect(0,0,w,h)
  ink.imageSmoothingEnabled=scale<1
  ink.drawImage(frame,0,0,w,h)
}
function actor(name,x,y,s,action,phase){
  const beat=wrap(phase,8)
  // Shorten just the shut-eye hold. Keep the original eight poses and breath cycle.
  const blink=name==='hero'&&action==='idle'&&beat>=5&&beat<6
  const frame=blink&&beat<5.27?4:blink&&beat>=5.73?6:floor(beat)
  const id=name+action+frame
  if(!art.has(id))art.set(id,actorFrame(name,action,frame))
  const [ax,ay]=ACTORS[name].anchor
  ctx.save();ctx.translate(round(x),round(y));ctx.scale(-s,s)
  oval(ctx,'#45253d65',0,.6,22,3.2)
  if(name==='hero')drawTraveler(art.get(id),x,y,s)
  else ctx.drawImage(art.get(id),-ax,-ay)
  ctx.restore()
}
function swallows(c,x,y,t,s){
  c.save();c.translate(x,y);c.scale(s,s)
  const w=sin(t*2)>.2?cos(t*11):.75
  poly(c,'#103f7a',-1,0,.1,-.7,1.1,-3*w-.7,4,-5.3*w-.7,2.1,-1.8*w,.75,.5)
  poly(c,'#182954',-1.6,0,0,-.4,4,-.4,2,.5,3.5,1.6,0,.9)
  poly(c,'#15365f',-1,.25,-4,1.1*w,-6.1,3.7*w+.5,-3.1,2.18*w+.5,.6,1)
  poly(c,'#ffffdf',-1.45,.2,1.4,.45,-.15,1.18,-1.3,.72)
  c.restore()
}
let progress=0,position=0,lastMove=-1000,lastTime=-60,raf=0,clock=0,needsLayout=true,props=null
function foreground(t,walking){
  const w=field.width,h=field.height,phone=w/h<1.23
  ctx.clearRect(0,0,w,h)
  ctx.imageSmoothingEnabled=false
  const s=Math.min(w/680,h/(phone?478:560))*1.24
  const x=w*((phone?.59:.56)+.15*progress),y=h*(phone?.974:.968)-progress*h*.038-progress*progress*8
  const run=walking?'run':'idle'
  actor('hero',x,y,s,run,walking?x/s/7:t*3.7)
  actor('cabbage',x+44*s,y-3*s,s*.83,run,walking?x/s/4:t*3.2)
  for(let i=0;i<3;i++){
    const d=wrap(t*.036+i*.124+.31,1)
    const birdX=w*(1.09-d*.42)
    const birdY=h*(.18+i*.031+.018*sin(t*.91+4*i))
    ctx.globalAlpha=Math.min(1,d*8,(1-d)*8)*.92
    swallows(ctx,birdX,birdY,t+i,Math.min(1,w/900)*(1.25+.33*sin(i*2)))
  }
  ctx.globalAlpha=1
  for(let i=0;i<18;i++){
    const x=w*(.42+wrap(sin(i*7)+t*.032,.58))
    const y=h*(.78+sin(t+i)*.14+cos(t*.32+i*7)*.06)
    const b=sin(i+t*1.7)
    if(b>.05)star(ctx,x,y,b*2.25,'#fffab4')
  }
}
function request(){if(!raf)raf=requestAnimationFrame(draw)}
function draw(now){
  raf=0
  if(document.hidden)return
  const dt=now-lastTime
  const dirty=needsLayout
  if(dirty){
    needsLayout=false
    highlight()
    const r=hero.getBoundingClientRect()
    skyVisible=r.bottom>0
    const wind=mill.getBoundingClientRect()
    millVisible=wind.bottom>-40&&wind.top<innerHeight+40
    if(skyVisible){
      const next=reduced.matches?0:limit(-r.top/r.height)
      if(next!==position)lastMove=now
      position=next;progress=limit(position*1.45)
      if(!reduced.matches){
        sky.style.transform='translate3d(0,'+progress*3.6+'%,0)'
        portrait.style.translate='0 '+(-progress*42)+'px'
        portrait.querySelector('figure').style.rotate=(-progress*6)+'deg'
      }else{
        sky.style.transform=portrait.style.translate=portrait.querySelector('figure').style.rotate=''
      }
    }
  }
  if(!skyVisible&&!millVisible)return
  if(!dirty&&dt<33){request();return}
  lastTime=now
  clock+=Math.min(70,dt)/1000
  const t=reduced.matches?0:clock
  if(skyVisible)foreground(t,!reduced.matches&&now-lastMove<144)
  if(millVisible){
    props??=makeProps()
    mc.setTransform(3,0,0,3,0,0);mc.clearRect(0,0,112,112)
    props.mill(mc,56,56,43,-.32*t-.74)
  }
  if(!reduced.matches)request()
}
function refresh(){needsLayout=true;request()}
function resize(){
  const factor=Math.min(1.4,1080/sky.clientWidth)
  field.width=round(sky.clientWidth*factor)
  field.height=round(sky.clientHeight*factor)
  roadScale=sky.clientWidth/field.width
  roadScaleY=sky.clientHeight/field.height
  pixelRatio=window.devicePixelRatio||1
  lastSprite=null
  refresh()
}
addEventListener('scroll',refresh,{passive:true})
addEventListener('resize',resize);addEventListener('pageshow',refresh)
document.addEventListener('visibilitychange',refresh)
document.querySelector('details').addEventListener('toggle',refresh)
reduced.addEventListener('change',()=>{if(reduced.matches)for(const v of $$('video')){v.pause();v.classList.remove('running')}refresh()})
document.fonts.ready.then(resize)
resize()

export const {PI,sin,cos,abs,min,max,round,floor}=Math
export const tau=2*PI
export const limit=t=>max(0,min(1,t))
export function curve(a,b,x){const z=limit((x-a)/(b-a));return z*z*(3-2*z)}
export const mix=(x,y,p)=>x+(y-x)*p
export const rand=i=>{const v=sin(125.23*i+.25)*56421;return v-floor(v)}
export const wrap=(x,a)=>((x%a)+a)%a
export function poly(c,color,...points){
  c.beginPath()
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.closePath();c.fillStyle=color;c.fill()
}
export function oval(c,color,x,y,r,h=r){
  c.beginPath();c.ellipse(x,y,r,h,0,0,tau);c.fillStyle=color;c.fill()
}
export function glow(c,color,x,y,r,h=r){
  c.save();c.translate(x,y);c.scale(r,h)
  const g=c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,color);g.addColorStop(.36,color.slice(0,7)+'37');g.addColorStop(1,color.slice(0,7)+'00')
  c.globalCompositeOperation='lighter'
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
export function star(c,x,y,r,color='#fff6ad'){
  poly(c,color,x-r,y,x-r*.19,y-r*.19,x,y-r*1.38,x+r*.19,y-r*.19,x+r,y,x+r*.19,y+r*.19,x,y+r*1.38,x-r*.19,y+r*.19)
}

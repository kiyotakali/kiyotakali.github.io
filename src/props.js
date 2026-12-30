import {Group,Scene,Mesh,BufferGeometry,Float32BufferAttribute,MeshBasicMaterial,Color,
  DoubleSide,OrthographicCamera,WebGLRenderer} from 'three'

// All little models share a single transparent render target. Local units are
// world pixels, +Y is up, +Z faces the eye. Keep the original faces for Canvas.
const mat=new MeshBasicMaterial({vertexColors:true,side:DoubleSide})
const {sin,cos,PI}=Math
const child=g=>{const c=new Group;g.add(c);return c}
function polygon(g,color,...pts){
  ;(g.userData.polys??=[]).push({pts,color})
}
function finish(root){
  const parts=[]
  root.traverse(o=>{if(o.userData.polys) parts.push(o)})
  for(const g of parts){
    const pos=[],rgb=[]
    for(const {pts,color} of g.userData.polys){
      const c=new Color(color)
      for(let i=1;i<pts.length-1;i++)for(const v of [pts[0],pts[i],pts[i+1]]){
        pos.push(...v);rgb.push(c.r,c.g,c.b)
      }
    }
    const shape=new BufferGeometry()
    shape.setAttribute('position',new Float32BufferAttribute(pos,3))
    shape.setAttribute('color',new Float32BufferAttribute(rgb,3))
    g.add(new Mesh(shape,mat))
  }
  root.userData.parts=parts
  return root
}
function box(g,x,y,z,w,h,d,front,top='#ebba76',side='#6e3927'){
  const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,f=z+d/2,a=z-d/2
  polygon(g,side,[l,b,a],[l,t,a],[r,t,a],[r,b,a])
  polygon(g,side,[l,b,f],[l,b,a],[r,b,a],[r,b,f])
  for(const q of [l,r])polygon(g,side,[q,b,a],[q,b,f],[q,t,f],[q,t,a])
  polygon(g,top,[l,t,a],[l,t,f],[r,t,f],[r,t,a])
  polygon(g,front,[l,b,f],[l,t,f],[r,t,f],[r,b,f])
}
function ring(g,x,y,z,r,inside,d,color,rim,N=16){
  const point=(i,R,k)=>[x+cos(i*2*PI/N)*R,y+sin(i*2*PI/N)*R,z+k]
  for(let i=0;i<N;i++){
    const a=point(i,r,0),b=point(i+1,r,0)
    polygon(g,sin(i*2*PI/N)>.2?rim:'#452a2b',point(i,r,-d),point(i+1,r,-d),b,a)
    if(inside){
      polygon(g,'#5d3426',point(i,inside,0),point(i+1,inside,0),point(i+1,inside,-d),point(i,inside,-d))
      polygon(g,color,a,b,point(i+1,inside,0),point(i,inside,0))
    }else polygon(g,color,a,b,[x,y,z])
  }
}
function windmill(){
  const g=new Group
  for(let i=0;i<4;i++){
    const arm=child(g)
    arm.rotation.z=i*PI/2
    // Timber spars, cloth panels and their thin battens.
    box(arm,-1,21,0,1.8,45,1.6,'#713e2c','#e1ad74','#5f3f39')
    box(arm,-.7,21,.87,.55,45,.14,'#bb7540')
    polygon(arm,'#b67547',[-.3,11,0],[6.8,11,0],[10.1,43,0],[-.3,43,0])
    polygon(arm,'#fff1cb',[0,11.55,.12],[6.24,11.55,.12],[9.45,42.2,.12],[0,42.2,.12])
    polygon(arm,'#fffdf0',[0,11.6,.23],[2.75,11.6,.23],[4.25,42.1,.23],[0,42.1,.23])
    for(let j=0;j<6;j++){
      const y=11.25+j*5.15,w=7+j*.53
      polygon(arm,'#dfb287',[-.1,y,.32],[w,y,.32],[w,y+.46,.32],[-.1,y+.46,.32])
    }
    box(arm,4,42.86,0,11.8,.65,1,'#a56239')
  }
  ring(g,0,0,2,3.25,0,4,'#694537','#e4ac71',10)
  ring(g,0,0,2.2,1.65,0,.2,'#d99b59','#a07246',10)
  ring(g,0,0,2.45,.85,0,.15,'#4e3534','#9a6150',8)
  return finish(g)
}
function project(g,c){
  g.updateMatrixWorld(true)
  const queue=[]
  for(const part of g.userData.parts){
    const m=part.matrixWorld.elements
    for(const f of part.userData.polys){
      let depth=0
      const screen=f.pts.map(([x,y,z])=>{
        depth+=m[2]*x+m[6]*y+m[10]*z+m[14]
        return [m[0]*x+m[4]*y+m[8]*z+m[12],-(m[1]*x+m[5]*y+m[9]*z+m[13])]
      })
      queue.push({screen,z:depth/screen.length,color:f.color})
    }
  }
  queue.sort((a,b)=>a.z-b.z)
  for(const {screen,color} of queue){
    c.fillStyle=color;c.beginPath()
    for(const v of screen)c.lineTo(...v)
    c.closePath();c.fill()
  }
}
export function makeProps(){
  const models={sails:windmill()}
  const buffer=document.createElement('canvas'),scene=new Scene,cam=new OrthographicCamera(-56,56,56,-56,1,512)
  cam.position.z=200
  let renderer
  try{
    const context=buffer.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
    if(context){
      renderer=new WebGLRenderer({canvas:buffer,context,alpha:true,antialias:true})
      renderer.setSize(336,336,false)
    }
  }catch(e){renderer=null}
  function draw(ctx,g,x,y,scale){
    if(renderer&&!renderer.getContext().isContextLost()){
      scene.add(g);renderer.render(scene,cam);scene.remove(g)
      ctx.drawImage(buffer,x-56*scale,y-56*scale,112*scale,112*scale)
    }else{
      ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);project(g,ctx);ctx.restore()
    }
  }
  return {
    mode:renderer?'webgl2':'canvas',
    mill(c,x,y,r,angle){
      const g=models.sails
      g.rotation.set(-.05,-.20,angle)
      draw(c,g,x,y,r/43)
    },
  }
}

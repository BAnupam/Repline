import {gear} from './gear.mjs';
import {Scene,Group,Mesh,ShaderMaterial,OrthographicCamera,DirectionalLight,HemisphereLight,PlaneGeometry,ShadowMaterial,WebGLRenderer,PCFShadowMap,CanvasTexture,MeshBasicMaterial,DoubleSide} from 'three';

import { numeral } from './numeral.mjs';

function graphite(){
  return new ShaderMaterial({
    uniforms:{night:{value:document.documentElement.dataset.mode==='dark'?1:0},sweep:{value:-3}},
    vertexShader:`
      varying vec3 N;
      varying vec3 P;
      void main(){
        N=normalize(normalMatrix*normal);
        P=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 N;
      varying vec3 P;
      uniform float night;
      uniform float sweep;
      float strip(float t, float pos, float w) {return exp(-pow(abs(t-pos)/w,2.));}
      void main(){
        vec3 n=normalize(N);
        vec3 r=reflect(vec3(0.,0.,-1.),n);
        float t=P.y+.3*P.x;
        float face=.085+.12*strip(t,.46,.49)+.055*strip(t,-.62,.24);
        float rim=.16+.13*n.y-.105*n.x+.1*strip(t,-.6,.35)+.13*strip(t,.84,.28);
        float v=mix(rim,face,smoothstep(.91,.99,n.z));
        v*=.45+.55*smoothstep(.0,.36,n.z);
        float glow=strip(P.y,.94,.22)*(.3+.7*max(0.,n.y))*strip(P.x,.05,.48);
        v+=.27*strip(t,sweep,.19);
        v=mix(v,clamp(v*1.52+.24,0.,.91),night);
        float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.54);
        gl_FragColor=vec4(vec3(v,v,v+.012)+vec3(.62,-.04,-.05)*glow+.029*(grain-.5),1.);
      }`
  });
}

function shadowMap(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#0f1425a0');g.addColorStop(.53,'#0f14253e');g.addColorStop(1,'#0f142500');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);return new CanvasTexture(c);
}

export function mount(canvas,label,ids) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true});
  if(!gl) return null;
  const renderer=new WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=PCFShadowMap;
  const world=new Scene(),camera=new OrthographicCamera(-1,1,1,-1,.01,90);
  const sculpture=new Group();world.add(sculpture);
  const material=graphite(),number=new Group();
  sculpture.add(number);
  const solo=!label;
  const pitch=1.76/Math.max(2,label.length);
  [...label].forEach((n,i)=>{
    const m=new Mesh(numeral(n),material);
    m.position.x=(i-(label.length-1)/2)*pitch;
    m.scale.x=pitch*.91;m.castShadow=false;
    number.add(m);
  });
  const ground=new Mesh(new PlaneGeometry(40,40),new ShadowMaterial({opacity:.095}));
  ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;ground.position.y=-.008;world.add(ground);
  const texture=shadowMap();
  function contact(x,z,w,d,opacity){
    const m=new Mesh(new PlaneGeometry(w,d),new MeshBasicMaterial({map:texture,transparent:true,opacity,depthWrite:false,side:DoubleSide}));
    m.rotation.x=-Math.PI/2;m.position.set(x,.001,z);sculpture.add(m);
  }
  if(!solo)contact(0,0,2.95,1.4,.72);
  ids.forEach((id,i)=>{
    const model=gear(id-10);
    const x=(i-(ids.length-1)/2)*.74,s=solo?1:ids.length===1?.79:ids.length===2?.66:.49;
    model.position.set(x,0,solo?0:.36);
    model.scale.multiplyScalar(s);
    sculpture.add(model);
    contact(x,model.position.z+.04,s*1.6,s*1.22,.96);
  });
  world.add(new HemisphereLight(0xf6faff,0xffe6dc,1.6));
  const key=new DirectionalLight(0xfff9ee,2.05);
  key.position.set(-2.7,6,4);key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-4,right:4,top:5,bottom:-3,near:.1,far:20});
  key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.008;key.shadow.radius=4;
  world.add(key);
  const edge=new DirectionalLight(0xdcecff,2.3);
  edge.position.set(3,2,-3);world.add(edge);
  let old='',yaw=0,w=0,h=0;
  function draw(width=w,height=h,angle=yaw) {
    if(!width||!height)return;
    w=width;h=height;yaw=angle;
    const ratio=Math.min(Math.max(1.75,devicePixelRatio||1),2.25,1800/height);
    const keySize=[Math.round(width*ratio),Math.round(height*ratio)].join('/');
    if(old!==keySize){renderer.setSize(Math.round(width*ratio),Math.round(height*ratio),false);old=keySize;}
    const H=solo?Math.max(1.76,1.74*height/width):2.53*height/width, span=H*width/height;
    const size=Math.max(.01,H-.29);
    number.scale.y=size/1.84;
    number.position.y=size/2;
    const theta=solo?angle:-.085+angle+.05*Math.max(0,Math.min(1,(3.8-H)/2));
    sculpture.rotation.y=theta;
    camera.left=-span/2;camera.right=span/2;camera.bottom=-H/2;camera.top=H/2;
    camera.position.set(0,H/2-.155+1.58,12);
    camera.lookAt(0,H/2-.155,0);
    camera.updateProjectionMatrix();
    renderer.render(world,camera);
  }
  return {draw,theme(){material.uniforms.night.value=document.documentElement.dataset.mode==='dark'?1:0;draw()},light(t){material.uniforms.sweep.value=t},dispose(){
    world.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
    texture.dispose();key.shadow.dispose();renderer.dispose();
    if(!canvas.isConnected)renderer.forceContextLoss();
  }};
}

let listeners,current,stage,resize,frame;
function attach(){
  const c=document.querySelector('dialog[open] canvas[data-number]')||document.querySelector('main canvas[data-number]');
  if(c===current)return;
  listeners?.abort();resize?.disconnect();stage?.dispose();current?.parentElement?.classList.remove('rendered');stage=null;current=c;
  cancelAnimationFrame(frame);
  if(!c)return;
  const ids=c.dataset.cast.split(',').filter(Boolean).map(Number);
  try{stage=mount(c,c.dataset.number,ids)}catch(e){console.error(e)}
  if(!stage)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let angle=0,target=0;
  const start=c.closest('.levelUp')&&!reduced.matches?performance.now():-Infinity;
  const paint=()=>{
    angle+=(target-angle)*.18;
    const elapsed=performance.now()-start;
    if(elapsed<1200)stage.light(elapsed/300-2);
    stage.draw(c.clientWidth,c.clientHeight,angle);
    if(!c.parentElement.classList.contains('rendered'))c.parentElement.classList.add('rendered');
    if(Math.abs(target-angle)>.001||elapsed<1100)frame=requestAnimationFrame(paint);
  };
  const turn=value=>{
    target=reduced.matches?0:value;cancelAnimationFrame(frame);frame=requestAnimationFrame(paint);
  };
  const solo=!c.dataset.number;
  listeners=new AbortController();
  const on=(name,fn)=>c.addEventListener(name,fn,{signal:listeners.signal});
  on('pointermove',e=>turn((e.offsetX/c.clientWidth-.5)*(solo?6.28:.35)));
  if(solo)on('pointerdown',e=>c.setPointerCapture(e.pointerId));
  on('pointerleave',()=>{if(!solo)turn(0)});
  on('webglcontextlost',()=>c.parentElement.classList.remove('rendered'));
  on('webglcontextrestored',()=>turn(0));
  resize=new ResizeObserver(()=>{if(current===c)paint()});resize.observe(c);
  paint();
}
new MutationObserver(attach).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
attach();

new MutationObserver(()=>stage?.theme()).observe(document.documentElement,{attributes:true,attributeFilter:['data-mode']});

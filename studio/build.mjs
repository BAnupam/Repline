import {gear} from './gear.mjs';
/** Orthographic z-buffer for the static thumbnails and non-WebGL fallback.
 * Uses the same three-dimensional source geometry as the live stage. */
import {PNG} from 'pngjs';
import {Mesh, Vector3, Matrix3, Color} from 'three';
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs';
import {build} from 'esbuild';

import {numeral} from './numeral.mjs';

function still(obj,w,h,scale,y0,metal){
  obj.updateMatrixWorld();
  const image=new PNG({width:w,height:h});
  const zbuf=new Float32Array(w*h).fill(-Infinity);
  const pos=new Vector3(),normal=new Vector3(),light=new Vector3(-.57,1,.64).normalize();
  const gauss=t=>Math.exp(-t*t);
  obj.traverse(child=>{
    if(!child.isMesh)return;
    const g=child.geometry,mat=child.matrixWorld,nMat=new Matrix3().getNormalMatrix(mat);
    const tint=new Color(),base=new Color(child.material.color).convertLinearToSRGB();
    const vertices=[];
    for(let i=0;i<g.attributes.position.count;i++){
      pos.fromBufferAttribute(g.attributes.position,i).applyMatrix4(mat);
      normal.fromBufferAttribute(g.attributes.normal,i).applyMatrix3(nMat).normalize();
      const {x,y,z}=normal;
      const v=.69+.47*normal.dot(light)+.19*Math.pow(1-Math.abs(z),2);
      const t=pos.y*.5+.2*pos.x;
      const steel=z>.95?.09+.12*gauss((t-.25)*3):.17+.14*y-.115*x+.1*gauss((t-.4)*6);
      const lit=c=>Math.max(0,Math.min(255,255*c));
      if(g.attributes.color)base.copy(tint.fromBufferAttribute(g.attributes.color,i)).convertLinearToSRGB();
      const rgb=metal?[lit(steel+.28*gauss((pos.y-.96)*6)),lit(steel-.01),lit(steel+.02)]:[base.r,base.g,base.b].map(c=>lit(c*v+.055*Math.max(y,0)));
      vertices.push([w/2+pos.x*scale,y0-pos.y*scale,pos.z,...rgb]);
    }
    const idx=g.index?.array;
    for(let i=0;i<(idx?.length??vertices.length);i+=3){
      const [a,b,c]=[0,1,2].map(j=>vertices[idx?idx[i+j]:i+j]);
      const det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
      if(Math.abs(det)<1e-7)continue;
      const min=k=>Math.max(0,Math.floor(Math.min(a[k],b[k],c[k])));
      const max=k=>Math.min((k?h:w)-1,Math.ceil(Math.max(a[k],b[k],c[k])));
      const x0=min(0),x1=max(0),y1=max(1);
      for(let y=min(1);y<=y1;y++)for(let x=x0;x<=x1;x++){
        const u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/det;
        const v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/det;
        if(u<0||v<0||u+v>1)continue;
        const at=k=>u*a[k]+v*b[k]+(1-u-v)*c[k];
        const j=y*w+x;
        if(at(2)<zbuf[j])continue;
        zbuf[j]=at(2);
        for(let k=0;k<3;k++)image.data[4*j+k]=at(k+3);
        image.data[4*j+3]=255;
      }
    }
  });
  return PNG.sync.write(image);
}
const dir='assets/studio';
mkdirSync(dir,{recursive:true});
for(let i=0;i<15;i++){
  const g=gear(i);stillWrite('p'+(10+i),still(g,380,380,230,190+115*g.userData.h,false));
}
for(let i=0;i<10;i++){
  const m=new Mesh(numeral(String(i)));m.rotation.y=-.2;
  stillWrite(i,still(m,452,760,399,380,true));
}
function stillWrite(n,b){writeFileSync(dir+'/'+n+'.png',b)}
const license=readFileSync('node_modules/three/LICENSE','utf8');
const {outputFiles}=await build({entryPoints:['studio/scene.mjs'],bundle:true,format:'iife',minify:true,write:false,legalComments:'none',banner:{js:'/* '+license+' */'}});
const source=outputFiles[0].text;
writeFileSync('studio/scene.json',JSON.stringify({source}));

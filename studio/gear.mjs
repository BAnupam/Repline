import {Group,Mesh,MeshStandardMaterial,CylinderGeometry,SphereGeometry,TorusGeometry,Box3,Vector3} from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export function gear(id){
 const g=new Group(),a=[0xfc5b30,0x4b86fa,0xb494ee,0x32ad83,0xeeb231][Math.floor(id/3)],b=0x222630,c=0xf4efe4,m=0x959da8;
 function add(geo,color,x,y,z,rot=0){
  const obj=new Mesh(geo,new MeshStandardMaterial({color,metalness:color===m?.75:.12,roughness:.39}));
  obj.position.set(x,y,z);obj.rotation.z=rot;obj.castShadow=obj.receiveShadow=true;g.add(obj);return obj
 }
 const cyl=(r,h,color,x,y,z=0,rot=0,top=r)=>add(new CylinderGeometry(top,r,h,40),color,x,y,z,rot);
 const box=(w,h,d,color,x,y,z=0,rot=0)=>add(new RoundedBoxGeometry(w,h,d,3,.08),color,x,y,z,rot);
 const ball=(w,h,d,color,x,y,z=0)=>{const o=add(new SphereGeometry(1,36,24),color,x,y,z);o.scale.set(w,h,d);return o};
 const ring=(r,t,color,x,y,z=0)=>add(new TorusGeometry(r,t,16,56),color,x,y,z);
 switch(id){
 case 0:case 2:
  cyl(.052,id===2?2.46:1.52,m,0,0,0,1.57);
  for(const s of [-1,1]){
   for(let j=0;j<3;j++)cyl((id===2?.4:.28)-j*.034,.106,j===1?a:b,s*((id===2?.83:.25)+j*.108),0,0,1.57);
   cyl(.084,.1,a,s*(id===2?1.16:.58),0,0,1.57)
  }
  if(!id)g.rotation.z=.28;break;
 case 1:ring(.28,.074,b,0,.41);ball(.42,.39,.37,a,0,0);cyl(.33,.14,b,0,-.27);ball(.2,.2,.04,b,0,.01,.34);ring(.11,.018,c,0,.01,.38);break;
 case 3:box(1,.085,.88,b,0,0);cyl(.42,1.09,a,0,.56,0,0,.066);cyl(.265,.17,c,0,.56,0,0,.215);break;
 case 4:case 5:
  for(const s of [-1,1]){
   if(id===4){box(.082,.8,.08,b,s*.58,.42);box(.13,.1,.62,a,s*.58,0)}
   else box(.07,.07,2,b,s*.55,0);
  }
  if(id===4)box(1.31,.14,.1,a,0,.82);
  else for(let j=-2;j<=2;j++)box(1.22,.065,.11,a,0,.03,j*.47);
  break;
 case 6:for(const s of [-1,1])ball(.34,.27,.12,a,s*.28,0);box(.32,.32,.19,a,0,.081);box(1.35,.15,.1,b,0,.05,-.07);ball(.215,.04,.03,c,.26,.01,.12);break;
 case 7:cyl(.36,1.3,a,0,0);for(let j=-5;j<=5;j++)cyl(.39,.069,b,0,j*.112);cyl(.235,1.31,b,0,0);g.rotation.z=.37;break;
 case 8:box(.24,.88,.23,b,-.12,-.32,0,-.27);box(.91,.43,.42,a,0,.16);cyl(.09,.33,m,.57,.16,0,1.57);ball(.235,.235,.235,b,.81,.16);break;
 case 9:box(1,.56,.76,a,0,0);box(1.04,.13,.79,c,0,.25);box(.24,.69,.83,b,0,.035);break;
 case 10:cyl(.24,.84,a,0,0,0,0,.31);cyl(.34,.16,b,0,.47);box(.36,.12,.18,c,.11,.59);break;
 case 11:cyl(.64,.13,b,0,0);cyl(.58,.035,c,0,.073);for(let j=0;j<8;j++)ball(.145,.14,.145,j%2?a:0xe15d39,.35*Math.cos(j),.2,.35*Math.sin(j));break;
 case 12:case 14:
  cyl(.28,1.21,a,0,0,0,1.57);
  for(const s of [-1,1])cyl(.292,.091,b,s*.34,0,0,1.57);
  if(id===14)box(1.21,.046,1.2,a,0,-.26,.59);break;
 case 13:box(.88,.54,.54,a,0,0);box(.88,.54,.54,b,.17,.55,0,.04);break;
 }
 g.rotation.y=-.48;g.rotation.x=.24;
 const bounds=new Box3().setFromObject(g,true),size=bounds.getSize(new Vector3()),scale=1.45/Math.max(size.x,size.y);
 const root=new Group();root.add(g);g.position.copy(bounds.getCenter(new Vector3())).negate();g.position.y=-bounds.min.y;root.scale.setScalar(scale);root.userData.h=size.y*scale;
 return root;
}

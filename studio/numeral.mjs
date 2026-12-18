import { Shape, Path, ExtrudeGeometry } from 'three';

// A condensed, open-counter display alphabet. Coordinates use a 100 by 180 grid.
function ring(path,x,y,w,h,r) {
  path.moveTo(x+r,y);path.lineTo(x+w-r,y);path.quadraticCurveTo(x+w,y,x+w,y+r);
  path.lineTo(x+w,y+h-r);path.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  path.lineTo(x+r,y+h);path.quadraticCurveTo(x,y+h,x,y+h-r);
  path.lineTo(x,y+r);path.quadraticCurveTo(x,y,x+r,y);return path;
}
function polygon(p,points) {
  points.forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y));p.closePath();return p;
}
function outline(n) {
  const p=new Shape();
  if(n==='0'){
    ring(p,1,0,98,180,48);p.holes.push(ring(new Path(),31,21,38,138,18));
  } else if(n==='1'){
    polygon(p,[[12,30],[53,1],[72,1],[72,179],[47,179],[47,32],[12,55]]);
  } else if(n==='2'){
    p.moveTo(2,53);p.bezierCurveTo(2,16,21,0,51,0);
    p.bezierCurveTo(82,0,98,18,98,48);
    p.bezierCurveTo(98,73,87,86,71,106);
    p.lineTo(30,157);p.lineTo(98,157);p.lineTo(98,179);p.lineTo(2,179);p.lineTo(2,158);
    p.lineTo(53,93);p.bezierCurveTo(68,74,74,64,74,48);
    p.bezierCurveTo(74,30,66,21,50,21);p.bezierCurveTo(34,21,26,31,26,53);p.closePath();
  } else if(n==='3'){
    p.moveTo(1,47);p.bezierCurveTo(3,14,20,0,50,0);
    p.bezierCurveTo(99,0,113,59,78,86);p.bezierCurveTo(116,106,103,180,50,180);
    p.bezierCurveTo(18,180,1,164,1,130);p.lineTo(24,130);p.bezierCurveTo(26,151,33,159,50,159);
    p.bezierCurveTo(86,159,85,98,51,98);p.lineTo(36,98);p.lineTo(36,77);p.lineTo(51,77);
    p.bezierCurveTo(81,77,82,21,50,21);p.bezierCurveTo(33,21,26,31,24,47);p.closePath();
  } else if(n==='4'){
    polygon(p,[[55,1],[83,1],[83,117],[100,117],[100,138],[83,138],[83,179],[60,179],[60,138],[0,138],[0,116]]);
    p.holes.push(polygon(new Path(),[[60,39],[24,117],[60,117]]));
  } else if(n==='5'){
    p.moveTo(3,1);p.lineTo(96,1);p.lineTo(96,22);p.lineTo(33,22);p.lineTo(33,71);
    p.bezierCurveTo(60,58,98,57,98,88);p.lineTo(98,152);
    p.bezierCurveTo(98,190,2,190,2,152);p.lineTo(2,115);p.lineTo(32,115);p.lineTo(32,150);
    p.bezierCurveTo(32,165,68,165,68,150);p.lineTo(68,94);
    p.bezierCurveTo(68,79,42,80,32,88);p.lineTo(3,85);p.closePath();
  } else if(n==='6'||n==='9'){
    p.moveTo(98,37);p.lineTo(98,28);p.bezierCurveTo(98,-10,2,-10,2,28);
    p.lineTo(2,152);p.bezierCurveTo(2,190,98,190,98,152);p.lineTo(98,85);
    p.bezierCurveTo(98,59,67,59,32,71);p.lineTo(32,30);
    p.bezierCurveTo(32,15,68,15,68,30);p.lineTo(68,37);p.closePath();
    p.holes.push(ring(new Path(),32,84,36,76,15));
  } else if(n==='7'){
    polygon(p,[[1,1],[99,1],[99,20],[47,179],[21,179],[73,23],[1,23]]);
  } else {
    p.moveTo(50,0);p.bezierCurveTo(99,0,111,60,78,86);p.bezierCurveTo(113,107,106,180,50,180);
    p.bezierCurveTo(-6,180,-13,107,22,86);p.bezierCurveTo(-11,60,1,0,50,0);
    p.holes.push(ring(new Path(),27,20,46,57,23),ring(new Path(),25,97,50,63,25));
  }
  return p;
}
export function numeral(n){
  const geo=new ExtrudeGeometry(outline(n),{depth:10,bevelEnabled:true,bevelThickness:8,bevelSize:9,bevelSegments:1,curveSegments:24});
  geo.translate(-50,-90,-5);geo.rotateX(Math.PI);
  if(n==='9')geo.rotateZ(Math.PI);
  geo.scale(.0085,.0093,.012);
  return geo;
}

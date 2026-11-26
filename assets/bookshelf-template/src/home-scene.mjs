import * as THREE from "three";

export function buildReadingCorner(scene, {box, canvas, texture, material, walnut, drawSoon}) {
  const tableTop = 2.96;
  const wallZ = -1.15;
  const lampX = -4.37;
  const lampZ = .51;

  const plasterCanvas = canvas(512,512);
  const plasterContext = plasterCanvas.getContext("2d");
  plasterContext.fillStyle="#b9aa96";
  plasterContext.fillRect(0,0,512,512);
  let grainSeed=164;
  for(let i=0;i<27000;i++){
    grainSeed=(grainSeed*1664525+1013904223)>>>0;
    const x=grainSeed%512, y=(grainSeed>>>11)%512;
    plasterContext.fillStyle=i%3?"#e5dbcc13":"#74655010";
    plasterContext.fillRect(x,y,1,grainSeed%4+1);
  }
  const wallCloth=texture(plasterCanvas);
  wallCloth.wrapS=wallCloth.wrapT=THREE.RepeatWrapping;
  wallCloth.repeat.set(3,2);
  const plaster = material("#e8ddce",wallCloth);
  const wall = box(scene,28,15,.22,0,3,wallZ-.11,plaster);
  wall.castShadow=false;
  const baseboard = material("#d8c9b5");
  box(scene,25,.18,.09,0,-2.98,wallZ+.055,baseboard,.014);

  const floorMap=walnut.clone();
  floorMap.repeat.set(4,6);
  floorMap.wrapS=THREE.RepeatWrapping;floorMap.wrapT=THREE.RepeatWrapping;
  floorMap.rotation=Math.PI/2;
  const floor=box(scene,35,.18,24,0,-3.24,7,material("#847262",floorMap,.7));
  floor.castShadow=false;
  const rugCanvas=canvas(512,256);
  const rug=rugCanvas.getContext("2d");
  rug.fillStyle="#857b69";rug.fillRect(0,0,512,256);
  for(let x=0;x<512;x+=3){
    rug.fillStyle=x%5?"#d9cfb134":"#3b302235";
    rug.fillRect(x,0,1,256);
  }
  for(let y=0;y<256;y+=3){
    rug.fillStyle=y%4?"#d9cfb12d":"#4133282a";
    rug.fillRect(0,y,512,1);
  }
  rug.strokeStyle="#dacfaa83";
  rug.lineWidth=2;
  rug.strokeRect(18,12,476,232);
  rug.strokeRect(24,17,464,222);
  const carpet=box(scene,12.7,.021,4.65,0,-3.136,3.76,material("#cec0aa",texture(rugCanvas),1),.009);
  carpet.castShadow=false;

  // The warm falloff is concentrated around the shade; the rest of the wall stays neutral.
  const glow=canvas(256,256), glowContext=glow.getContext("2d");
  const falloff=glowContext.createRadialGradient(128,128,0,128,128,128);
  falloff.addColorStop(0,"rgba(255,174,78,.65)");
  falloff.addColorStop(.36,"rgba(255,166,75,.38)");
  falloff.addColorStop(.73,"rgba(251,137,52,.10)");
  falloff.addColorStop(1,"rgba(251,137,52,0)");
  glowContext.fillStyle=falloff;glowContext.fillRect(0,0,256,256);
  const wallGlow=new THREE.Mesh(new THREE.PlaneGeometry(5.8,4.75),
    new THREE.MeshBasicMaterial({map:texture(glow),transparent:true,depthWrite:false,toneMapped:false}));
  wallGlow.position.set(lampX-.04,4.23,wallZ+.014);scene.add(wallGlow);

  function lathe(profile,color,x,y,z,options={}){
    const mat=options.mat||material(color,null,options.roughness??.88);
    let points=profile.map(([r,h])=>new THREE.Vector2(r,h));
    if(options.smooth){
      points=new THREE.SplineCurve(points).getPoints(48);
      for(const point of points)point.x=Math.max(0,point.x);
    }
    const geometry=new THREE.LatheGeometry(points,56);
    const mesh=new THREE.Mesh(geometry,mat);
    mesh.position.set(x,y,z);
    mesh.castShadow=options.castShadow!==false;
    mesh.receiveShadow=options.receiveShadow!==false;
    scene.add(mesh);
    return mesh;
  }
  lathe([
    [0,0],[.37,0],[.43,.025],[.435,.065],[.37,.11],[.29,.13],
    [.295,.18],[.305,.31],[.31,.48],[.28,.65],[.18,.75],[.15,.78],
    [.26,.80],[.33,.85],[.32,.92],[.22,.96],[.145,.98],[.115,1.02],
    [.12,1.14],[.18,1.21],[.20,1.23],[0,1.23]
  ],"#312d2a",lampX,tableTop,lampZ,{roughness:.5});
  lathe([[0,0],[.085,0],[.085,.27],[0,.27]],"#a4895b",lampX,tableTop+1.20,lampZ,{roughness:.43});

  const fabric=canvas(384,192), cloth=fabric.getContext("2d");
  const linen=cloth.createLinearGradient(0,0,0,192);
  linen.addColorStop(0,"#f4e6ca");linen.addColorStop(.62,"#e6c795");linen.addColorStop(1,"#ccb087");
  cloth.fillStyle=linen;cloth.fillRect(0,0,384,192);
  for(let x=0;x<384;x+=4){
    cloth.fillStyle=x%8===0?"#9274512b":"#fff1cf3d";
    cloth.fillRect(x,0,1,192);
  }
  for(let y=0;y<192;y+=3){
    cloth.fillStyle="#b098721f";cloth.fillRect(0,y,384,1);
  }
  const shade=new THREE.MeshStandardMaterial({color:"#ffeabf",map:texture(fabric),roughness:1,
    emissive:"#ffb24f",emissiveIntensity:.36,side:THREE.DoubleSide});
  lathe([[.95,0],[.953,.027],[.90,.10],[.82,.24],[.72,.42],[.62,.60],[.515,.77],[.46,.85],[.435,.87]],
    "#fff2d1",lampX,tableTop+1.39,lampZ,{mat:shade,castShadow:false,receiveShadow:false});
  for(const [y,r] of [[tableTop+1.395,.949],[tableTop+2.26,.438]]){
    const trim=new THREE.Mesh(new THREE.TorusGeometry(r,.019,9,48),material("#c4a476",null,.92));
    trim.rotation.x=Math.PI/2;trim.position.set(lampX,y,lampZ);scene.add(trim);
  }
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(.087,16,12),new THREE.MeshBasicMaterial({color:"#ffd18b"}));
  bulb.position.set(lampX,tableTop+1.50,lampZ);scene.add(bulb);
  const pool=new THREE.PointLight("#ffc481",23,7,2);
  pool.position.set(lampX,tableTop+1.46,lampZ+.02);scene.add(pool);
  const lampBounce=new THREE.PointLight("#ffc688",4.2,4.3,2);
  lampBounce.position.set(lampX+.42,2.43,1.85);scene.add(lampBounce);

  function frame(id, x, y, width, height, woodColor) {
    const rim=material(woodColor,walnut,.72);
    const dark=material("#574438");
    const mat=material("#eee2ca");
    box(scene,width+.04,height+.04,.075,x,y,wallZ+.045,dark,.022);
    box(scene,width,height,.10,x,y,wallZ+.092,rim,.024);
    box(scene,width-.13,height-.13,.018,x,y,wallZ+.148,mat,.007);
    const art=new THREE.Mesh(new THREE.PlaneGeometry(width-.30,height-.30),material("#e1d2b7"));
    art.position.set(x,y,wallZ+.161);
    scene.add(art);
    const path=window.readingCornerPhotos?.[id];
    if(!path)return;
    const img=new Image();
    img.onload=()=>{
      const c=canvas(576,576);
      const ctx=c.getContext("2d");
      const widthRatio=width-.30,heightRatio=height-.30;
      c.height=Math.round(c.width*heightRatio/widthRatio);
      const scale=Math.max(c.width/img.width,c.height/img.height);
      const w=img.width*scale,h=img.height*scale;
      ctx.drawImage(img,(c.width-w)/2,(c.height-h)/2,w,h);
      art.material.map=texture(c);
      art.material.color.set("#ffffff");
      art.material.needsUpdate=true;
      drawSoon();
    };
    img.src=path;
  }

  frame("left",-1.78,4.33,1.72,1.22,"#a07853");
  frame("center",.45,4.64,2.56,1.68,"#765038");
  frame("right",2.69,4.35,1.45,1.94,"#9f7456");

  const vase=lathe([[0,0],[.265,0],[.29,.03],[.36,.17],[.42,.40],[.375,.67],[.24,.86],[.19,.96],[.205,1],[.158,1]],
    "#c9bea3",4.03,tableTop,-.06,{roughness:.51,smooth:true});
  const mouth=new THREE.Mesh(new THREE.CircleGeometry(.155,24),material("#6f6655"));
  mouth.rotation.x=-Math.PI/2;
  mouth.position.copy(vase.position).add(new THREE.Vector3(0,.913,0));scene.add(mouth);
  const pot=lathe([[0,0],[.20,0],[.23,.025],[.28,.14],[.28,.39],[.20,.51],[.14,.55],[.157,.59],[.13,.59]],
    "#78806d",4.78,tableTop,.22,{roughness:.62,smooth:true});
  const smallMouth=new THREE.Mesh(new THREE.CircleGeometry(.128,20),material("#454c3e"));
  smallMouth.rotation.x=-Math.PI/2;
  smallMouth.position.copy(pot.position).add(new THREE.Vector3(0,.53,0));scene.add(smallMouth);

  const colors=["#827059","#6f775e","#9d8668"];
  let height=tableTop;
  for(const [i,w] of [1.04,.94,.86].entries()){
    const binding=material(colors[i]);
    box(scene,w,.103,.64,2.93,height+.064,.62,binding,.014);
    const pageBlock=box(scene,w-.06,.061,.619,2.93,height+.063,.64,material("#dfd3b7"),.005);
    pageBlock.rotation.y= -.035+i*.044;
    height+=.112;
  }
}

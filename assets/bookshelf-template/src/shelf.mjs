import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { buildReadingCorner } from "./home-scene.mjs";

const stage = document.getElementById("shelf-stage");
const fallback = document.getElementById("shelf-books");
const open = document.getElementById("open-book");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const halfTurn = Math.PI/2;
const issues = window.bookshelfIssues;
const upcoming = window.bookshelfUpcoming || {};
const featuredSlot = Number(Object.keys(issues)[0]) || 1;
const colors = [
  ["#ead9b7","#5b4634"],["#d4dfe0","#3b5360"],["#e5dfcc","#4f5948"],
  ["#e6d8d2","#66504d"],["#ddc7a8","#654a36"],["#dce4de","#335344"],
  ["#e8ddc8","#64503f"],["#b8c9b8","#354e41"],["#e2ddc5","#50553c"],
  ["#c3cfb5","#43563c"],["#efe8d7","#6c5d48"],["#c8d3c5","#405748"],
  ["#c6a293","#583c33"],["#e8e2d5","#645b4c"],["#849bab","#fff5df"],
  ["#b08e72","#3e3026"],["#e8dfcb","#66553f"],["#95a186","#35432e"],
  ["#e5ddcc","#5b5446"],["#a4b9c1","#354f59"]
];
const widths = [.56,.68,.44,.78,.54,.63,.78,.49,.67,.57,.7,.57,.43,.76,.55,.72,.48,.71,.52,.66];
const heights = [2.15,1.84,2.23,2.05,1.78,2.36,2.12,1.83,2.28,2.02,1.85,2.14,2.23,1.85,2.09,1.82,2.26,2.04,2.23,1.96,1.94,2.13,1.82,2.24,1.91,2.06,2.18,1.87,2.03,2.16];
function spineThickness(slot,height,fallback){
  const atlas=window.bookshelfSpineAtlas,tile=atlas?.tiles[slot];
  if(!tile)return fallback;
  const [iw,ih]=atlas.imageSize||[1,1];
  const aspect=tile.uv[2]*iw/(tile.uv[3]*ih);
  return Math.max(.16,(height+.018)*aspect-.043);
}
const totalSlots = Math.max(1, Math.min(48, window.bookshelfConfig.slots || 24));
const books = Array.from({length:totalSlots}, (_,i) => heights[i % heights.length]).map((height,i) => ({
  slot:i+1, height:height*1.08, thickness:spineThickness(i+1,height*1.08,widths[i%widths.length]), color:colors[i%colors.length][0], ink:colors[i%colors.length][1],
  featured:!!issues[i+1], issue:issues[i+1], upcoming:upcoming[i+1]
})).sort((a,b)=>(a.issue?.chronology??a.upcoming?.chronology??Infinity)-(b.issue?.chronology??b.upcoming?.chronology??Infinity));
books.forEach((book,index)=>book.number=index+1);
const bookForSlot = slot => books.find(book=>book.slot===Number(slot));
const featured = bookForSlot(featuredSlot);
const named=books.filter(book=>book.issue||book.upcoming);
const blanks=books.filter(book=>!book.issue&&!book.upcoming);
const upperBlankCount=Math.max(0,(window.bookshelfConfig.upperSlots || 12)-named.length);
const namedBooks=[...named,...blanks.slice(0,upperBlankCount)];
const unletteredBooks=blanks.slice(upperBlankCount);
let selected = null;

function slotText(slot) {return String(slot).padStart(2,"0");}
function updateCaption(book) {
  book = book || featured;
  document.getElementById("shelf-title").textContent = book.issue?.edition.title || book.upcoming?.title || (selected ? "空白册" : "");
  document.getElementById("shelf-note").textContent = book.issue ? [book.issue.activity,book.issue.coverDate].filter(Boolean).join(" · ") : book.upcoming?.date || "";
  open.hidden = !book.featured;
  open.dataset.slot=book.slot;
  if(book.issue)open.textContent="打开"+book.issue.edition.title+"册 ↗";
}
function select(book) {
  selected = book;
  updateCaption(book);
  for (const item of books) item.button.setAttribute("aria-pressed",String(item === book));
}
fallback.replaceChildren();
for (const [rowIndex,row] of [namedBooks,unletteredBooks].entries()) {
  const line = document.createElement("div");
  line.setAttribute("role","group");
  line.setAttribute("aria-label",rowIndex===0?"上层书架":"下层书架");
  for (const book of row) {
    const button = document.createElement("button");
    button.type = "button";
    button.style.cssText = `--spine:${book.color};--spine-ink:${book.ink};--book-height:${Math.round(book.height*47)}px`;
    button.textContent = book.issue?.edition.title || book.upcoming?.title || "";
    button.setAttribute("aria-label",book.issue || book.upcoming ? "选中"+(book.issue?.edition.title||book.upcoming.title)+"特辑" : "选中预留书位 "+slotText(book.number));
    button.setAttribute("aria-pressed","false");
    button.dataset.slot = book.slot;
    button.onclick = () => select(book===selected ? null : book);
    book.button = button;
    line.append(button);
  }
  fallback.append(line);
}

function canvas(w,h) {
  const element = document.createElement("canvas");
  element.width = w;
  element.height = h;
  return element;
}
function texture(element) {
  const tex = new THREE.CanvasTexture(element);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function grain(ctx,w,h,seed,amount) {
  for (let i=0;i<9000;i++) {
    seed = (1664525*seed+1013904223)>>>0;
    const x = (seed%3059)/3059*w;
    const y = ((seed>>>11)%1249)/1249*h;
    ctx.fillStyle = seed%2 ? `rgba(255,255,230,${amount})` : `rgba(0,0,0,${amount})`;
    ctx.fillRect(x,y,1+(seed%4),1+(seed%2));
  }
}
function printedSpine(book){
  const sheet=canvas(320,1152),ctx=sheet.getContext('2d');ctx.scale(2,2);
  const style=(book.number-1)%6;
  const accents=['#6d493b','#334d60','#687659','#92754c','#5c5c50','#7a584a'];
  const accent=accents[style],paper='#eee7d5';
  const ground=style===3?'#405b67':style===4?'#687456':book.color;
  ctx.fillStyle=ground;ctx.fillRect(0,0,160,576);
  // The wrap, colour panels and fine binding folds belong to the printed paper.
  if(style===0){ctx.fillStyle=paper;ctx.fillRect(0,0,160,430);ctx.fillStyle=accent;ctx.fillRect(0,430,160,146);}
  if(style===1){ctx.fillStyle='#ece7dc';ctx.fillRect(0,0,135,576);ctx.fillStyle=accent;ctx.fillRect(135,0,25,576);ctx.fillRect(0,0,160,40);}
  if(style===2){ctx.fillStyle=paper;ctx.fillRect(13,0,134,576);ctx.fillStyle=accent;ctx.fillRect(13,449,134,3);}
  if(style===3){ctx.fillStyle='#f1e9d7';ctx.fillRect(18,75,124,337);ctx.strokeStyle='#d0c2a5';ctx.lineWidth=.65;ctx.strokeRect(23,80,114,327);}
  if(style===4){ctx.fillStyle='#e8dfc7';ctx.fillRect(0,0,160,90);ctx.fillRect(0,427,160,149);}
  if(style===5){ctx.fillStyle='#eee8dc';ctx.fillRect(0,0,160,576);ctx.fillStyle=accent;ctx.fillRect(0,32,160,8);ctx.fillRect(0,543,160,8);}
  grain(ctx,160,576,book.slot*83,.022);
  const edge=ctx.createLinearGradient(0,0,160,0);
  edge.addColorStop(0,'#1f170b3b');edge.addColorStop(.055,'#fff9e31c');edge.addColorStop(.14,'#ffffff00');edge.addColorStop(.86,'#ffffff00');edge.addColorStop(.95,'#1f170b12');edge.addColorStop(1,'#1f170b42');ctx.fillStyle=edge;ctx.fillRect(0,0,160,576);
  ctx.lineWidth=.7;ctx.strokeStyle='#4d3c2728';
  for(const x of [8,151]){ctx.beginPath();ctx.moveTo(x,9);ctx.lineTo(x,568);ctx.stroke();}
  ctx.strokeStyle='#fff9e95c';ctx.beginPath();ctx.moveTo(10,8);ctx.lineTo(149,8);ctx.stroke();
  const title=book.issue?.edition.title||book.upcoming?.title;
  const date=book.issue?.spineDate||book.upcoming?.date;
  ctx.textAlign='center';ctx.textBaseline='middle';
  if(title){
    const chars=[...title],light=style===4,ink=light?'#fff7df':'#302d27';
    ctx.fillStyle=ink;
    const family=style===1||style===4?'"PingFang SC",sans-serif':'"Songti SC",serif';
    const size=chars.length<=2?55:chars.length<=4?44:39;
    const step=Math.min(size+9,286/Math.max(1,chars.length-1));
    const start=style===3?122:style===4?133:109;
    ctx.font=(style===1||style===4?'600 ':'700 ')+size+'px '+family;
    chars.forEach((glyph,i)=>ctx.fillText(glyph,style===1?71:80,start+i*step));
    ctx.fillStyle=style===0||style===3?'#fff5df':'#484033';
    ctx.font='18px Georgia,serif';ctx.fillText(date,style===1?71:80,487);
    ctx.strokeStyle=style===0||style===3?'#efe4ca69':'#78654960';ctx.lineWidth=.7;
    ctx.beginPath();ctx.moveTo(37,516);ctx.lineTo(123,516);ctx.stroke();
  }else{
    ctx.fillStyle=style===0||style===3?'#fff5df':'#554b3b';ctx.font='14px Georgia,serif';
  }
  return texture(sheet);
}
function jacket(book,spine,image) {
  if(spine)return printedSpine(book);
  const composed=!!image && !spine && !!book.issue?.coverIsComposed;
  const x = canvas(spine?160:composed?432:384,576);
  const ctx=x.getContext("2d");
  ctx.fillStyle=book.color;
  ctx.fillRect(0,0,x.width,x.height);
  // Complete covers carry their own typography; do not overlay a second title.
  if(composed){
    ctx.drawImage(image,0,0,x.width,x.height);
    return texture(x);
  }
  if (image) {
    const scale= Math.max(x.width/image.width,x.height/image.height);
    const w=image.width*scale, h=image.height*scale;
    ctx.drawImage(image,(x.width-w)/2,(x.height-h)/2,w,h);
    const shade=ctx.createLinearGradient(0,0,0,230);
    shade.addColorStop(0,"#13223382");
    shade.addColorStop(1,"transparent");
    ctx.fillStyle=shade;
    ctx.fillRect(0,0,x.width,230);
  }
  grain(ctx,x.width,x.height,book.slot,spine ? .027 : .022);
  ctx.fillStyle=book.ink;
  ctx.textAlign="center";
  ctx.textBaseline="middle";
  const center=x.width/2;
  if (spine) {
    // Restrained printed bands give light paper jackets some variation.
    if(book.number%4===1){ctx.globalAlpha=.11;ctx.fillRect(0,438,x.width,108);ctx.globalAlpha=1;}
    if(book.number%4===2){ctx.globalAlpha=.23;ctx.fillRect(9,28,5,510);ctx.globalAlpha=1;}
    ctx.globalAlpha=.32;
    const band=book.featured?2.3:1.3;
    ctx.fillRect(28,45,x.width-56,band);
    ctx.fillRect(28,490,x.width-56,band);
    if (book.featured || book.upcoming) {
      ctx.fillRect(28,52,x.width-56,1.25);
      ctx.fillRect(28,497,x.width-56,1.25);
    }
    ctx.globalAlpha=1;
    if (book.featured || book.upcoming) {
      ctx.shadowColor="transparent";
      ctx.shadowOffsetY=0;
      ctx.font='45px "Songti SC",serif';
      const title=[...(book.issue?.edition.title || book.upcoming.title)];
      const size=Math.min(45,330/title.length*.9),step=Math.min(68,310/Math.max(1,title.length-1));
      ctx.font=size+'px "Songti SC",serif';
      title.forEach((glyph,i)=>ctx.fillText(glyph,center,110+i*step));
      ctx.font='18px Georgia,serif';
      ctx.fillText(book.issue?.spineDate || book.upcoming.date,center,463);
      ctx.shadowOffsetY=0;
    }
    ctx.font='20px Georgia,serif';
    
  } else {
    ctx.strokeStyle=book.ink+"58";
    ctx.lineWidth=1.5;
    ctx.strokeRect(27,27,x.width-54,x.height-54);
    if (book.featured) {
      ctx.textAlign="left";
      ctx.fillStyle="#fff7e5";
      const title=book.issue.edition.title;
      ctx.font=(title.length>3?67:94)+'px "Songti SC",serif';
      ctx.fillText(title,35,117);
      ctx.font='23px "Songti SC",serif';
      ctx.fillText(book.issue.subtitle,38,200);
      ctx.strokeStyle="#fff7e5a8";
      ctx.beginPath();ctx.moveTo(38,474);ctx.lineTo(346,474);ctx.stroke();
      ctx.font='13px sans-serif';
      ctx.fillText(book.issue.activity,38,494);
      ctx.fillText(book.issue.coverDate,38,516);
    } else if (book.upcoming) {
      ctx.textAlign="left";
      const title=[...book.upcoming.title],size=title.length>6?44:61;
      ctx.font=size+'px "Songti SC",serif';
      for(let start=0,row=0;start<title.length;start+=5,row++)ctx.fillText(title.slice(start,start+5).join(""),34,115+row*(size+18));
      ctx.font='20px Georgia,serif';ctx.fillText(book.upcoming.date,36,486);
    } else {
      ctx.font='22px Georgia,serif';
      
    }
  }
  return texture(x);
}
function woodTexture() {
  const x=canvas(640,320);
  const ctx=x.getContext("2d");
  ctx.fillStyle="#886e51";
  ctx.fillRect(0,0,x.width,x.height);
  for(let i=0;i<220;i++){
    const y=(i*137)%320;
    ctx.strokeStyle=i%3?"#392d2319":"#f0cd981e";
    ctx.beginPath();
    ctx.moveTo(0,y);
    ctx.bezierCurveTo(180,y+Math.sin(i*4)*4,441,y+Math.cos(i)*2,640,y+Math.sin(i)*3);
    ctx.stroke();
  }
  grain(ctx,x.width,x.height,42,.034);
  return texture(x);
}
function pageTexture() {
  const x=canvas(320,128);
  const ctx=x.getContext("2d");
  ctx.fillStyle="#ece0c4";
  ctx.fillRect(0,0,x.width,x.height);
  for(let i=0;i<55;i++){
    const y=i*2.33;
    ctx.fillStyle=i%7===0?"#aa96767c":"#a395733a";
    ctx.fillRect(0,y,x.width,i%4===0?1:.65);
  }
  return texture(x);
}
const material = (color, map=null, roughness=.9) => new THREE.MeshStandardMaterial({color,map,roughness,metalness:0});
function box(parent,w,h,d,x,y,z,mat,radius=0,segments=1){
  const geometry=radius ? new RoundedBoxGeometry(w,h,d,segments,radius) : new THREE.BoxGeometry(w,h,d);
  const mesh=new THREE.Mesh(geometry,mat);
  mesh.position.set(x,y,z);
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}
// A convex cloth spine, with its jacket laid out along the arc.
function bindingSpine(parent,w,h,d,mat){
  const spine=new THREE.PlaneGeometry(d,h,32,64);
  const position=spine.attributes.position, uv=spine.attributes.uv;
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i);
    const v=uv.getY(i);
    const curvature=Math.sin(u*Math.PI)*Math.pow(Math.sin(v*Math.PI),.24);
    const radius=Math.min(.047,d*.14);
    let px=(u-.5)*d,py=(v-.5)*h;
    const cx=THREE.MathUtils.clamp(px,-d/2+radius,d/2-radius);
    const cy=THREE.MathUtils.clamp(py,-h/2+radius,h/2-radius);
    const dx=px-cx,dy=py-cy,length=Math.hypot(dx,dy);
    if(length>radius){px=cx+dx/length*radius;py=cy+dy/length*radius;}
    position.setXYZ(i,-w/2-.014-.078*curvature,py,-px);
    // The spine faces outward from the negative X edge of the book.
    uv.setX(i,1-u);
  }
  spine.computeVertexNormals();
  mat.side=THREE.DoubleSide;
  const mesh=new THREE.Mesh(spine,mat);
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}

let renderer;
try { renderer = new THREE.WebGLRenderer({alpha:false,antialias:true,powerPreference:"low-power"}); }
catch { /* The same slots remain available in the HTML shelf. */ }
if (renderer) mount(renderer);
updateCaption(featured);

function mount(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#e4dac9");
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.08;
  renderer.domElement.setAttribute("aria-hidden","true");
  stage.prepend(renderer.domElement);
  stage.dataset.render="three";
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  const camera=new THREE.PerspectiveCamera(22,1,.5,80);
  scene.add(new THREE.HemisphereLight("#f3e9df","#c0a893",1.39));
  const key=new THREE.DirectionalLight("#f4f7fb",1.75);
  key.position.set(5.8,8,8.5);
  key.castShadow=true;
  key.shadow.mapSize.set(1536,1536);
  Object.assign(key.shadow.camera,{left:-10,right:10,top:9,bottom:-9,near:.5,far:30});
  key.shadow.normalBias=.030;
  key.shadow.bias=-.00012;
  key.shadow.radius=3;
  scene.add(key);
  const fill=new THREE.DirectionalLight("#e2c7a6",.34);
  fill.position.set(-6,1,6);
  scene.add(fill);

  const walnut=woodTexture();
  const verticalWood=walnut.clone();
  verticalWood.center.set(.5,.5);
  verticalWood.rotation=Math.PI/2;
  const wood=material("#a18a78",walnut,.67);
  const vertical=material("#ad9280",verticalWood,.75);
  const back=material("#877868",walnut);
  const recess=material("#3e2d23");
  const bindings=material("#ffffff",pageTexture());
  const topPaper=material("#e4d5b6");
  const headband=material("#b9a780");
  const casing=box(scene,11.51,5.76,.17,0,-.02,-.84,back,.038);
  casing.castShadow=false;
  for(const x of [-5.75,5.75]){
    box(scene,.19,5.88,2.17,x,-.02,.23,vertical,.042).castShadow=false;
  }
  box(scene,11.61,.21,2.03,0,-3.035,.18,material("#49352c",walnut),.035);
  for(const y of [-2.87,-.13,2.85]) {
    box(scene,11.83,.201,2.25,0,y,.28,wood,.052);
    box(scene,11.54,.022,.08,0,y-.069,1.383,recess,.008);
  }
  const shadeCanvas=canvas(32,128);
  const shadeContext=shadeCanvas.getContext("2d");
  const gradient=shadeContext.createLinearGradient(0,0,0,128);
  gradient.addColorStop(0,"#160e08a8");gradient.addColorStop(1,"#160e0800");
  shadeContext.fillStyle=gradient;shadeContext.fillRect(0,0,32,128);
  const edgeShadow=new THREE.MeshBasicMaterial({map:texture(shadeCanvas),transparent:true,depthWrite:false});
  for(const y of [2.47,-.5]){
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(11.28,.64),edgeShadow);
    mesh.position.set(0,y,-.747);scene.add(mesh);
  }
  const restDepth=.27, previewDepth=2.8, peekDepth=1.20;
  let hovered=null, pulled=null;
  let wantDraw=false;
  let last=0, pan=0, targetPan=0, viewWidth=0, narrow=false, opening=false;
  let pendingOpen;
  const motionParts = {
    z:{pos:restDepth,vel:0}, yaw:{pos:halfTurn,vel:0}, hinge:{pos:0,vel:0}
  };
  let didLayout=false;
  const sheenCanvas=canvas(128,128),sheen=sheenCanvas.getContext('2d');
  const fold=sheen.createLinearGradient(0,0,128,0);
  fold.addColorStop(0,'#1d170d35');fold.addColorStop(.08,'#1d170d10');fold.addColorStop(.21,'#ffffff00');
  fold.addColorStop(.78,'#ffffff00');fold.addColorStop(.94,'#1d170d10');fold.addColorStop(1,'#1d170d35');
  sheen.fillStyle=fold;sheen.fillRect(0,0,128,128);
  const foldMaterial=new THREE.MeshBasicMaterial({map:texture(sheenCanvas),transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide});
  function bookRow(row,base) {
    const gap=.055;
    const span=row.reduce((total,book)=>total+book.thickness,0)+gap*(row.length-1);
    let x=-span/2;
    for(const [index,item] of row.entries()) {
      const h=item.height,w=h*.73,d=item.thickness;
      item.width=w;
      item.x=x+d/2;
      x+=d+gap;
      item.pose=structuredClone(motionParts);
      item.restDepth=restDepth+((item.number%3)-1)*.026;
      item.pose.z.pos=item.restDepth;
      item.group=new THREE.Group();
      item.base=base;
      item.group.position.set(item.x,base+h/2,item.restDepth);
      item.slotBounds=new THREE.Box3(
        new THREE.Vector3(item.x-d/2-gap/2,base,restDepth-w/2),
        new THREE.Vector3(item.x+d/2+gap/2,base+h,restDepth+w/2+.06)
      );
      item.group.rotation.order="ZYX";
      item.slant=0;
      item.group.rotation.y=halfTurn;
      item.group.rotation.z=item.slant;
      item.group.userData.book=item;
      scene.add(item.group);
      const cloth=material(item.color,null,.72);
      const front=material("#ffffff",jacket(item,false));
      // Keep the approved printed artwork's colours independent of room lighting.
      const spine=new THREE.MeshBasicMaterial({color:'#ffffff',map:jacket(item,true),toneMapped:false});
      // A rigid page block and two separate cover boards.
      box(item.group,w-.12,h-.08,d-.095,.022,0,0,[bindings,bindings,topPaper,topPaper,topPaper,topPaper],.008);
      for(const edge of [-1,1]){
        box(item.group,.075,.018,d-.11,-w/2+.09,edge*(h/2-.039),0,headband,.008);
      }
      box(item.group,w+.031,h+.025,.045,0,0,-d/2,cloth,.024,3);
      item.spineMesh=bindingSpine(item.group,w,h+.018,d+.043,spine);
      const softFold=new THREE.Mesh(item.spineMesh.geometry.clone(),foldMaterial);
      softFold.position.x=-.0015;softFold.renderOrder=1;item.group.add(softFold);
      item.spine=spine;
      item.cloth=cloth;
      item.hinge=new THREE.Group();
      item.hinge.position.set(-w/2,0,d/2);
      item.group.add(item.hinge);
      item.coverBoard=box(item.hinge,w+.031,h+.025,.045,w/2,0,0,[cloth,cloth,cloth,cloth,front,topPaper],.024,3);
      item.front=front;
    }
  }
  bookRow(namedBooks,-.025);
  bookRow(unletteredBooks,-2.765);
  buildReadingCorner(scene,{box,canvas,texture,material,walnut,drawSoon});
  const atlas=window.bookshelfSpineAtlas;
  if(atlas){
    const image=new Image();
    image.onload=()=>{
      const map=new THREE.Texture(image);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;map.needsUpdate=true;
      for(const item of books){
        const tile=atlas.tiles[item.slot];
        const title=item.issue?.edition.title||item.upcoming?.title||'';
        const date=item.issue?.spineDate||item.upcoming?.date||'';
        if(!tile||tile.title!==title||tile.date!==date)continue;
        const [x,y,w,h]=tile.uv,uv=item.spineMesh.geometry.attributes.uv;
        // Lift the artwork by 4.5% without scaling the type; clamp only the blank bottom edge.
        for(let i=0;i<uv.count;i++)uv.setXY(i,x+uv.getX(i)*w,y+Math.max(0,uv.getY(i)-.045)*h);
        uv.needsUpdate=true;
        item.spine.map?.dispose();item.spine.map=map;item.spine.needsUpdate=true;
        item.cloth.color.set(tile.sideColor);
        item.color=tile.sideColor;item.ink=tile.ink;
        item.button.style.setProperty('--spine',tile.sideColor);item.button.style.setProperty('--spine-ink',tile.ink);
        if(item.upcoming){item.front.map?.dispose();item.front.map=jacket(item,false);item.front.needsUpdate=true;}
      }
      stage.dataset.spines='generated-modern';drawSoon();
    };
    image.src=atlas.url;
  }
  for(const item of books){
    if(!item.issue?.coverTexture)continue;
    const photo=new Image();
    photo.onload=()=>{
      item.front.map?.dispose();
      item.front.map=jacket(item,false,photo);
      item.front.needsUpdate=true;
      drawSoon();
    };
    photo.src=item.issue.coverTexture;
  }

  function limitPan(value) {
    const max=Math.max(0,(13.3-viewWidth)/2);
    return THREE.MathUtils.clamp(value,-max,max);
  }
  function resize(){
    const {width,height}=stage.getBoundingClientRect();
    if(!width||!height)return;
    narrow=width<690;
    const aspect=width/height;
    const h=narrow?8.72:Math.max(9.32,13.0/aspect);
    viewWidth=h*aspect;
    camera.aspect=aspect;
    camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(h/40));
    camera.updateProjectionMatrix();
    if (!didLayout && narrow) pan=targetPan=-1.60;
    didLayout=true;
    targetPan=limitPan(targetPan);
    pan=limitPan(pan);
    renderer.setSize(width,height,false);
    drawSoon();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(stage);
  resize();

  function updateCamera(){
    camera.position.set(pan,1.21,20.7);
    camera.lookAt(pan,1.21,.15);
    camera.updateMatrixWorld();
  }
  function spring(state,target,dt){
    if(reduceMotion.matches){
      state.pos=target;state.vel=0;return false;
    }
    state.vel+=(target-state.pos)*105*dt;
    state.vel*=Math.exp(-19*dt);
    state.pos+=state.vel*dt;
    if(Math.abs(state.pos-target)<.0015 && Math.abs(state.vel)<.006){
      state.pos=target;state.vel=0;return false;
    }
    return true;
  }
  function drawSoon(){
    if (wantDraw) return;
    wantDraw=true;
    requestAnimationFrame(tick);
  }
  function tick(now){
    wantDraw=false;
    if (stage.offsetWidth===0) return;
    const dt=last?Math.min(.042,Math.max(.006,(now-last)/1000)):.017;
    last=now;
    let moving=Math.abs(pan-targetPan)>.002;
    pan=reduceMotion.matches ? targetPan : THREE.MathUtils.lerp(pan,targetPan,1-Math.exp(-14*dt));
    if(!moving)pan=targetPan;
    const blocked = books.some(book=>book!==selected && book.pose.z.pos>1.35);
    for(const item of books){
      const {z,yaw,hinge}=item.pose;
      const active=item===selected && !blocked;
      const peek=item===hovered && item!==selected && !pulled && !opening;
      const clear=z.pos>2.06;
      const desired=opening&&item.featured?3.16:(pulled?.book===item?pulled.depth:previewDepth);
      const rotate=active && desired>2.18 && (clear||reduceMotion.matches);
      const straight=Math.abs(yaw.pos-halfTurn)<.095;
      // Turn the boards back towards the spine before pushing the book into the row.
      const depth=active ? ((!straight&&!rotate) ? Math.max(desired,2.2) : desired)
        : straight ? (peek ? peekDepth : item.restDepth) : Math.max(z.pos,2.2);
      const yawAim=rotate ? 0 : halfTurn;
      const hingeAim=active&&opening&&item.featured?-.75:0;
      moving=spring(z,depth,dt)||moving;
      moving=spring(yaw,yawAim,dt)||moving;
      moving=spring(hinge,hingeAim,dt)||moving;
      const lean=item.slant*(1-THREE.MathUtils.clamp((z.pos-restDepth)/1.2,0,1));
      item.group.position.z=z.pos;
      item.group.position.x=item.x-Math.sin(lean)*item.height/2;
      item.group.rotation.z=lean;
      item.group.rotation.y=yaw.pos;
      item.hinge.rotation.y=hinge.pos;
    }
    updateCamera();
    renderer.render(scene,camera);
    if(moving || opening) drawSoon();
  }
  function pick(book){
    if(opening)return;
    setHover(null);
    select(book);
    if(narrow)targetPan=limitPan(book.x);
    drawSoon();
  }
  function frame(item){
    scene.updateMatrixWorld(true);
    const points=[];
    const rect=stage.getBoundingClientRect();
    for(const x of [-item.width/2,item.width/2])for(const y of [-item.height/2,item.height/2]){
      const p=item.group.localToWorld(new THREE.Vector3(x,y,item.thickness/2)).project(camera);
      points.push([rect.left+(p.x+1)*rect.width/2,rect.top+(1-p.y)*rect.height/2]);
    }
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);
    return {x,y,width:Math.max(...xs)-x,height:Math.max(...ys)-y};
  }
  function toggleBook(book){
    if(book===selected){
      setHover(null);
      select(null);
      drawSoon();
    }else{
      pick(book);
    }
  }
  function putAway(){
    if(opening)return;
    pulled=null;
    setHover(null);
    select(null);
    stage.dataset.drag="";
    drawSoon();
  }
  document.addEventListener('click',event=>{
    if(document.getElementById('shelf').hidden||!selected)return;
    if(event.target.closest('#shelf-stage,button,a,input,textarea,select,dialog'))return;
    putAway();
  });
  for(const book of books)book.button.onclick=()=>{
    if(document.activeElement===book.button) book.button.blur();
    toggleBook(book);
    (book.featured?open:document.getElementById("shelf-title")).focus({preventScroll:true});
  };
  document.getElementById("shelf-title").tabIndex=-1;
  document.getElementById("pan-left").onclick=()=>{targetPan=limitPan(targetPan-2.7);drawSoon();};
  document.getElementById("pan-right").onclick=()=>{targetPan=limitPan(targetPan+2.7);drawSoon();};
  const ray=new THREE.Raycaster();
  const hitPoint=new THREE.Vector3();
  function bookAt(e, stable=false, detail=false){
    const r=renderer.domElement.getBoundingClientRect();
    ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},camera);
    if(stable){
      let closest=null,distance=Infinity;
      for(const book of books){
        if(!ray.ray.intersectBox(book.slotBounds,hitPoint))continue;
        const next=ray.ray.origin.distanceToSquared(hitPoint);
        if(next<distance){closest=book;distance=next;}
      }
      return closest;
    }
    const hit=ray.intersectObjects(books.map(b=>b.group),true)[0];
    let node=hit?.object;
    while(node && !node.userData.book)node=node.parent;
    const book=node?.userData.book || bookAt(e,true);
    if(!detail)return book;
    const isCover=!!book && hit?.object===book.coverBoard && hit.face?.materialIndex===4;
    return {book,isCover};
  }
  let gesture;
  const pointer=renderer.domElement;
  function setHover(book) {
    if(hovered===book)return;
    hovered=book;
    stage.dataset.hover=book ? String(book.slot) : "";
    drawSoon();
  }
  pointer.addEventListener("pointerdown",e=>{
    if(e.button!==0||opening)return;
    const book=bookAt(e);
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY,pan:targetPan,kind:null,book,depth:book?.pose.z.pos};
  });
  pointer.addEventListener("pointermove",e=>{
    if(gesture?.id!==e.pointerId){
      if(e.pointerType==="mouse"){
        const hit=selected?.featured && selected.pose.yaw.pos<.85 ? bookAt(e,false,true) : null;
        const overCover=hit?.book===selected && hit?.isCover;
        setHover(overCover ? null : bookAt(e,true));
        pointer.style.cursor=overCover ? "pointer" : (hovered||narrow ? "grab" : "default");
      }
      return;
    }
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    if(!gesture.kind){
      if(narrow && Math.abs(dx)>8 && Math.abs(dx)>Math.abs(dy))gesture.kind="pan";
      else if(e.pointerType==="mouse" && gesture.book && Math.abs(dy)>8 && Math.abs(dy)>Math.abs(dx)){
        gesture.kind="pull";
        select(gesture.book);
      }
      if(gesture.kind){
        pointer.setPointerCapture(e.pointerId);
        pointer.classList.add("is-dragging");
        setHover(null);
      }
    }
    if(gesture.kind==="pan"){
      targetPan=limitPan(gesture.pan-dx*viewWidth/pointer.clientWidth);
      drawSoon();
    }else if(gesture.kind==="pull"){
      const depth=THREE.MathUtils.clamp(gesture.depth+dy*.028,restDepth,previewDepth);
      pulled={book:gesture.book,depth};
      stage.dataset.drag="true";
      drawSoon();
    }
  });
  function endGesture(e,allowPick){
    if(gesture?.id!==e.pointerId)return;
    if(gesture.kind==="pull"){
      const keep=allowPick && pulled.depth>=1.5;
      const book=gesture.book;
      pulled=null;
      stage.dataset.drag="";
      if(keep)pick(book);
      else {
        select(null);
        drawSoon();
      }
    }else if(allowPick && !gesture.kind && Math.hypot(gesture.x-e.clientX,gesture.y-e.clientY)<12){
      const {book,isCover}=bookAt(e,false,true);
      if(book?.featured && book===selected && isCover && book.pose.yaw.pos<.85) {
        setHover(null);
        open.click();
      }else if(book)toggleBook(book);
      else putAway();
    }
    gesture=null;
    pointer.classList.remove("is-dragging");
  }
  pointer.addEventListener("pointerup",e=>endGesture(e,true));
  pointer.addEventListener("pointercancel",e=>endGesture(e,false));
  pointer.addEventListener("pointerleave",e=>{
    setHover(null);
    if(!gesture?.kind)endGesture(e,false);
  });

  window.shelf3d={
    refreshCover(slot,src){
      const item=bookForSlot(slot);if(!item)return;
      const photo=new Image();photo.onload=()=>{item.front.map?.dispose();item.front.map=jacket(item,false,photo);item.front.needsUpdate=true;drawSoon();};photo.src=src;
    },
    bookFrame(slot=featuredSlot){return frame(bookForSlot(slot)||featured);},
    async beginReading(slot=featuredSlot){
      if(pendingOpen)return pendingOpen;
      const item=bookForSlot(slot)||featured;
      pick(item);
      pendingOpen=(async()=>{
        if(!reduceMotion.matches){
          const appeared=performance.now();
          while(item.pose.yaw.pos>.4 && performance.now()-appeared<1200){
            await new Promise(requestAnimationFrame);
          }
          opening=true;
          drawSoon();
          await new Promise(resolve=>setTimeout(resolve,270));
        }else{
          opening=true;
        }
        const origin=frame(item);
        opening=false;
        drawSoon();
        pendingOpen=null;
        return origin;
      })();
      return pendingOpen;
    }
  };
  drawSoon();
}

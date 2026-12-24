// Gabarit de faisabilité : parcelle, voisinage en maquette blanche, projet détaillé, règles du PLU.
// Repère : x = largeur de la parcelle, y = profondeur depuis la rue, z = hauteur (mètres).
import * as T from './three.module.min.js';
import {OrbitControls} from './OrbitControls.js';

export const P = {l:15, d:28};                                   // parcelle
export const R = {emprise:.30, h:7.5, egout:6, bande:15, h2:3.5, lat:3, rue:5, fond:8, terre:.40}; // règles fictives : au-delà de 15 m de la rue, un seul niveau
const M = {x0:3.5, x1:11.5, y0:6, y1:14, h:3};                    // maison existante
const E = {x0:3.5, x1:9.5, y0:14, y1:18, h:3.1};                  // extension
const TER = [3, 18, 10, 21], DAL = [3.5, 14, 10, 17], ALL = [11.7, 0, 14.6, 9], CHE = [6.7, 0, 8.3, 6];
const S = 6.5;                                                    // sommet de la surélévation
const aire = r => (r[2]-r[0])*(r[3]-r[1]);

export function bilan(o){
  const maison = aire([M.x0,M.y0,M.x1,M.y1]), ext = o==='ext' ? aire([E.x0,E.y0,E.x1,E.y1]) : 0, tot = P.l*P.d;
  const H = o==='sur' ? S : o==='ext' ? 5.4 : 5.4, bati = maison+ext;
  const terre = tot-bati-aire(ALL)-aire(CHE)-aire(o==='ext'?TER:DAL);
  const lat = Math.min(M.x0, P.l-M.x1), exige = R.lat, fond = P.d-(o==='ext'?E.y1:M.y1);
  return [
    ['Emprise au sol', Math.round(bati)+' m²', Math.round(tot*R.emprise)+' m² max.', bati<=tot*R.emprise],
    ['Hauteur', nb(H)+' m', nb(R.h)+' m max.', H<=R.h],
    ...(o==='ext' ? [['Hauteur côté jardin', nb(E.h)+' m', nb(R.h2)+' m max.', E.h<=R.h2]] : []),
    ['Retrait latéral', nb(lat)+' m', nb(exige)+' m min.', lat>=exige],
    ['Recul sur rue', nb(M.y0)+' m', R.rue+' m min.', M.y0>=R.rue],
    ['Fond de parcelle', nb(fond)+' m', R.fond+' m min.', fond>=R.fond],
    ['Pleine terre', Math.round(terre/tot*100)+' %', R.terre*100+' % min.', terre/tot>=R.terre]];
}
const nb = v => v.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2});

export function monter(boite){
  const ren = new T.WebGLRenderer({antialias:true,alpha:true});
  ren.setPixelRatio(Math.min(devicePixelRatio,2)); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
  boite.prepend(ren.domElement);
  const sc = new T.Scene(), cam = new T.PerspectiveCamera(28,1,1,400);
  const V = (x,y,z) => new T.Vector3(x,z,y);
  sc.add(new T.HemisphereLight(0xffffff,0xf0ede6,2.15));
  const so = new T.DirectionalLight(0xfffaf2,1.55); so.position.set(-9,34,38); so.target.position.set(7.5,0,13);
  so.castShadow = true; so.shadow.mapSize.set(2048,2048); so.shadow.radius = 3; so.shadow.bias = -.0012; so.shadow.normalBias = .14;
  Object.assign(so.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:1,far:110}); sc.add(so,so.target);

  const mat = (c,o={}) => new T.MeshStandardMaterial({color:c,roughness:.9,...o});
  const C = {blanc:mat(0xffffff), exist:mat(0xc3c1ba), toitE:mat(0xaeaca5), enduit:mat(0xfaf8f3), zinc:mat(0x35434a,{roughness:.5,metalness:.25}),
    alu:mat(0x23292b,{roughness:.5}), verre:mat(0x6f8a93,{roughness:.15,metalness:.4}), herbe:mat(0xc9d2b4), dalle:mat(0xdfdacf), rue:mat(0xe6e5e1), sol:mat(0xefece4), feuille:mat(0x9fb088), tronc:mat(0x8a7c6a), deck:mat(0xc09a6e)};
  const lattes = (() => {const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d'),n=16;
    for(let i=0;i<n;i++){let x=0;while(x<512){const w=90+((i*73+x*31)%170);g.fillStyle=['#b97a45','#ad6d3a','#c4864f','#a96b3c','#be804a'][(i*7+x)%5];g.fillRect(x,i*16,w,13);x+=w}g.fillStyle='#5f3a20';g.fillRect(0,i*16+13,512,3)}
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t})();
  const bois = (l,h) => {const t=lattes.clone();t.repeat.set(l/3,h/1.6);t.needsUpdate=true;return new T.MeshStandardMaterial({map:t,roughness:.75})};
  const trait = new T.LineBasicMaterial({color:0x6d716c,transparent:true,opacity:.55}), traitV = new T.LineBasicMaterial({color:0x9b9a93,transparent:true,opacity:.45});
  const G = {}; for(const k of['voisins','gabarit','cotes','base','ext','sur','toit']){G[k]=new T.Group();sc.add(G[k])}
  const aj = (g,me,tr) => {me.castShadow=me.receiveShadow=true;G[g].add(me);if(tr){const l=new T.LineSegments(new T.EdgesGeometry(me.geometry,25),tr);l.position.copy(me.position);l.rotation.copy(me.rotation);G[g].add(l)}return me};
  const bloc = (g,x0,y0,z0,x1,y1,z1,m,tr) => {const me=new T.Mesh(new T.BoxGeometry(x1-x0,z1-z0,y1-y0),m);me.position.set((x0+x1)/2,(z0+z1)/2,(y0+y1)/2);return aj(g,me,tr)};
  // prisme : profil [(a,z)...] extrudé le long de l'axe 'x' ou 'y'
  const prisme = (g,axe,pts,u0,u1,m,tr) => {
    const pos=[],n=pts.length,p=(u,i)=>axe==='x'?[u,pts[i][1],pts[i][0]]:[pts[i][0],pts[i][1],u];
    const tri=(a,b,c)=>pos.push(...a,...b,...c);
    for(let i=0;i<n;i++){const j=(i+1)%n;tri(p(u0,i),p(u1,i),p(u1,j));tri(p(u0,i),p(u1,j),p(u0,j))}
    for(let i=1;i<n-1;i++){tri(p(u0,0),p(u0,i),p(u0,i+1));tri(p(u1,0),p(u1,i+1),p(u1,i))}
    const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    const k=m.clone();k.side=T.DoubleSide;k.flatShading=true;b.computeVertexNormals();const me=aj(g,new T.Mesh(b,k),tr);if(g==='voisins'||g==='toit')me.receiveShadow=false;return me};
  const deuxPans = (g,x0,y0,x1,y1,h,r,m,mt,axe,tr) => {bloc(g,x0,y0,0,x1,y1,h,m,tr);const d=.3;
    axe==='x'?prisme(g,'x',[[y0-d,h],[(y0+y1)/2,h+r],[y1+d,h]],x0-.15,x1+.15,mt,tr):prisme(g,'y',[[x0-d,h],[(x0+x1)/2,h+r],[x1+d,h]],y0-.15,y1+.15,mt,tr)};
  // barre entre deux points du plan (y,z), à l'abscisse x
  const barre = (g,x,a,b,e,l,m) => {const dy=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dy,dz),me=new T.Mesh(new T.BoxGeometry(l,e,L),m);me.position.set(x,(a[1]+b[1])/2,(a[0]+b[0])/2);me.rotation.x=-Math.atan2(dz,dy);return aj(g,me)};
  // baie sur une façade : f = 'j' jardin (y=c), 'd' droite (x=c), 'g' gauche (x=c)
  const baie = (g,f,c,a,b,z0,z1,n=2) => {const s=f==='g'?-1:1,B=(u,w,q,Q,e,m)=>f==='j'?bloc(g,u,c-.02,q,w,c+e,Q,m):bloc(g,Math.min(c-.02*s,c+e*s),u,q,Math.max(c-.02*s,c+e*s),w,Q,m),t=.08;
    B(a,b,z0,z1,.03,C.verre);B(a,a+t,z0,z1,.07,C.alu);B(b-t,b,z0,z1,.07,C.alu);B(a,b,z0,z0+t,.07,C.alu);B(a,b,z1-t,z1,.07,C.alu);
    for(let i=1;i<n;i++){const u=a+(b-a)*i/n;B(u-.035,u+.035,z0,z1,.07,C.alu)}};
  const arbre = (g,x,y,h,r,m) => {const t=new T.Mesh(new T.CylinderGeometry(.07,.11,h,8),g==='voisins'?m:C.tronc);t.position.copy(V(x,y,h/2));aj(g,t);
    const q=new T.SphereGeometry(r,22,16),p=q.attributes.position,v=new T.Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const k=1+.09*Math.sin(v.x*7+v.y*5)*Math.cos(v.z*6);p.setXYZ(i,v.x*k,v.y*k*1.08,v.z*k)}
    q.computeVertexNormals();const s=new T.Mesh(q,m);s.position.copy(V(x,y,h+r*.6));aj(g,s)};
  const ligne = (g,pts,c,o={}) => {const l=new T.Line(new T.BufferGeometry().setFromPoints(pts),o.tirets?new T.LineDashedMaterial({color:c,dashSize:.6,gapSize:.35}):new T.LineBasicMaterial({color:c}));if(o.tirets)l.computeLineDistances();G[g].add(l);return l};
  const plan = (g,r,z,m) => {const me=new T.Mesh(new T.PlaneGeometry(r[2]-r[0],r[3]-r[1]),m);me.rotation.x=-Math.PI/2;me.position.copy(V((r[0]+r[2])/2,(r[1]+r[3])/2,z));me.receiveShadow=true;G[g].add(me);return me};

  // sol du quartier, fondu sur les bords
  {const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),a=g.createRadialGradient(128,128,70,128,128,127);a.addColorStop(0,'#fff');a.addColorStop(1,'#000');g.fillStyle=a;g.fillRect(0,0,256,256);
   const am=new T.CanvasTexture(c),me=new T.Mesh(new T.PlaneGeometry(110,110),mat(0xf4f3ef,{alphaMap:am,transparent:true}));me.rotation.x=-Math.PI/2;me.position.set(7.5,-.04,13);me.receiveShadow=true;sc.add(me)}
  plan('voisins',[-30,-9,45,-2],-.02,C.rue);
  for(const a of[[-30,-2.05,45,-1.9],[-30,-9.1,45,-8.95]])plan('voisins',a,-.01,C.dalle);
  // voisinage : volumes simples
  const v=(...a)=>deuxPans('voisins',...a,C.blanc,C.blanc,a.pop(),traitV);
  const vo=(x0,y0,x1,y1,h,r,axe)=>deuxPans('voisins',x0,y0,x1,y1,h,r,C.blanc,C.blanc,axe,traitV), vb=(x0,y0,x1,y1,h)=>bloc('voisins',x0,y0,0,x1,y1,h,C.blanc,traitV);
  vo(-12,5,-3.5,14,5.6,2.8,'x');vb(-8,14,-3.5,17.5,2.8);vb(-3,8,0,14,2.6);
  vo(18.5,5.5,27,14,3,2.6,'x');vo(27,8,31,15,3,1.5,'y');vb(15,9,18,15,2.5);
  vo(-26,5,-17,13,3,2.6,'x');vo(33.5,5,41,13,5.6,2.6,'x');
  vo(-11,33,-2,41,5.6,2.6,'x');vo(3,35,12,43,3,2.6,'x');vb(12,37,15,43,2.5);vo(18,33,27,41,5.6,2.8,'y');
  vo(-14,-20,-5,-12,5.6,2.6,'x');vo(0,-20,8,-12,3,2.6,'x');vo(12,-21,21,-12,5.6,2.8,'x');vo(26,-20,34,-12,3,2.4,'x');
  for(const x of[-14.5,0,15,31.5])if(x!==0&&x!==15)ligne('voisins',[V(x,0,.01),V(x,28,.01)],0xb9b6ad);
  ligne('voisins',[V(-28,28,.01),V(0,28,.01)],0xb9b6ad);ligne('voisins',[V(15,28,.01),V(43,28,.01)],0xb9b6ad);
  [[-10,21],[-5,25],[20,20],[26,24],[22,27.5],[-20,20],[5,31.5],[17,45],[-1.5,30.5]].forEach(([x,y],i)=>arbre('voisins',x,y,1.6+i%3*.4,1.1+i%2*.35,C.blanc));
  // parcelle
  bloc('base',0,0,-.03,P.l,P.d,.01,C.herbe);plan('base',ALL,.03,C.dalle);plan('base',CHE,.03,C.dalle);
  ligne('base',[V(0,0,.06),V(P.l,0,.06),V(P.l,P.d,.06),V(0,P.d,.06),V(0,0,.06)],0xFD9019);
  for(const[a,b]of[[[0,0],[P.l,0]],[[P.l,0],[P.l,P.d]],[[P.l,P.d],[0,P.d]],[[0,P.d],[0,0]]]){const m=new T.MeshBasicMaterial({color:0xFD9019}),h=a[1]===b[1];const me=new T.Mesh(new T.BoxGeometry(h?P.l:.09,.05,h?.09:P.d),m);me.position.copy(V((a[0]+b[0])/2,(a[1]+b[1])/2,.04));G.base.add(me)}
  arbre('base',2,24.5,1.9,1.25,C.feuille);arbre('base',12.8,22.5,1.7,1.05,C.feuille);arbre('base',2,3,1.8,1.1,C.feuille);
  // existant : un bloc
  bloc('base',M.x0,M.y0,0,M.x1,M.y1,M.h,C.exist,trait);
  prisme('toit','x',[[M.y0-.3,M.h],[10,5.4],[M.y1+.3,M.h]],M.x0-.15,M.x1+.15,C.toitE,trait);
  // extension
  {const e=E,h=e.h;const c=new T.Mesh(new T.BoxGeometry(6,h-.3,4),[bois(4,h),bois(4,h),C.zinc,C.zinc,bois(6,h),bois(6,h)]);c.position.set(6.5,(h-.3)/2,16);aj('ext',c);
   bloc('ext',e.x0-.12,e.y0,h-.3,e.x1+.12,e.y1+.35,h,C.zinc,trait);plan('ext',[e.x0+.1,e.y0+.05,e.x1-.1,e.y1+.12],h+.01,C.dalle);
   baie('ext','j',e.y1,4.3,8.7,.05,2.45,3);baie('ext','d',e.x1,15.3,16.9,.9,2.4,1);
   bloc('ext',5.4,15.3,h,7.4,16.6,h+.22,C.zinc);bloc('ext',5.5,15.4,h+.2,7.3,16.5,h+.25,C.verre);
   for(let y=TER[1]+.35;y<TER[3];y+=.2)bloc('ext',TER[0],y,.01,TER[2],y+.17,.12,C.deck)}
  // surélévation : toit Mansart en zinc
  {const b=3.15,a=.95,t=5.9,pr=[[M.y0,b],[M.y0+a,t],[10,S],[M.y1-a,t],[M.y1,b]];
   bloc('sur',M.x0-.08,M.y0-.1,M.h,M.x1+.08,M.y1+.1,b,C.zinc);
   prisme('sur','x',pr,M.x0+.2,M.x1-.2,C.zinc);prisme('sur','x',pr,M.x0,M.x0+.2,C.enduit);prisme('sur','x',pr,M.x1-.2,M.x1,C.enduit);
   for(const x of[M.x0+.1,M.x1-.1])for(let i=0;i<4;i++)barre('sur',x,pr[i],pr[i+1],.12,.28,C.zinc);
   for(let x=M.x0+.65;x<M.x1-.4;x+=.5)for(let i=0;i<4;i++)barre('sur',x,pr[i],pr[i+1],.09,.035,C.zinc);
   bloc('sur',4.2,12,b,7.8,M.y1+.02,5.65,C.enduit);bloc('sur',4.1,11.9,5.65,7.9,M.y1+.16,5.8,C.zinc);
   baie('sur','j',M.y1+.02,4.6,5.5,3.45,5.3,1);baie('sur','j',M.y1+.02,6,7.4,3.45,5.3,2);
   bloc('sur',8.9,12,3.5,10.5,M.y1-.05,5.4,C.zinc);baie('sur','j',M.y1-.05,9.15,10.25,3.75,5.15,1);bloc('sur',8.8,11.9,5.4,10.6,M.y1+.05,5.5,C.zinc);
   baie('sur','d',M.x1,9.2,10.8,3.9,5.3,2);plan('sur',DAL,.03,C.dalle)}
  // gabarit du PLU : volume principal côté rue (égout + faîtage), puis un seul niveau côté jardin
  {const x0=R.lat,x1=P.l-R.lat,a=R.rue,b=R.bande,c=P.d-R.fond,k=2.2,pf=[[a,.03],[a,R.egout],[a+k,R.h],[b-k,R.h],[b,R.egout],[b,.03]],bas=[[b,.03],[b,R.h2],[c,R.h2],[c,.03]];
   const m=new T.MeshBasicMaterial({color:0xFD9019,transparent:true,opacity:.045,depthWrite:false});
   for(const q of[pf,bas]){const me=prisme('gabarit','x',q,x0,x1,m);me.castShadow=me.receiveShadow=false;me.material.flatShading=false;
    for(const x of[x0,x1])ligne('gabarit',[...q,q[0]].map(p=>V(x,p[0],p[1])),0xe07a08,{tirets:1});
    for(const p of q)ligne('gabarit',[V(x0,p[0],p[1]),V(x1,p[0],p[1])],0xe07a08,{tirets:1})}}
  // cotes
  const et=[],cote=(o,a,b,txt,c=.5)=>{const g=new T.Group();g.userData.o=o;const A=V(...a),B=V(...b),d=B.clone().sub(A).normalize(),n=Math.abs(d.y)>.5?new T.Vector3(.3,0,0):new T.Vector3(-d.z,0,d.x).multiplyScalar(.3);
    const mk=p=>g.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(p),new T.LineBasicMaterial({color:0x34413c,depthTest:false,transparent:true})));
    mk([A,B,A.clone().add(n),A.clone().sub(n),B.clone().add(n),B.clone().sub(n)]);g.renderOrder=5;G.cotes.add(g);
    const e=document.createElement('span');e.className='ct3';e.textContent=txt;boite.append(e);et.push({e,p:A.clone().lerp(B,c),o,g,v:Math.abs(d.y)>.5})};
  const z=.1;
  cote('*',[0,11,z],[3.5,11,z],'3,50');cote('*',[11.5,12.5,z],[15,12.5,z],'3,50');cote('*',[9.6,0,z],[9.6,6,z],'6,00');
  cote('ext',[6.5,21.3,z],[6.5,28,z],'');et.pop().e.remove();G.cotes.remove(G.cotes.children.at(-1));
  cote('ext',[10.6,18,z],[10.6,28,z],'10,00');cote('ext',[3.5,21.6,z],[9.5,21.6,z],'6,00');cote('ext',[2.4,14,z],[2.4,18,z],'4,00');cote('ext',[9.9,18.1,0],[9.9,18.1,3.1],'H 3,10');
  cote('sur',[10.6,14,z],[10.6,28,z],'14,00');cote('sur',[12,14.2,0],[12,14.2,S],'H 6,50');cote('ex',[10.6,14,z],[10.6,28,z],'14,00');
  cote('gab',[12.4,7.2,0],[12.4,7.2,R.h],'max. 7,50',.86);

  const ctl=new OrbitControls(cam,ren.domElement);ctl.enablePan=false;ctl.minPolarAngle=.02;ctl.maxPolarAngle=1.45;ctl.minDistance=28;ctl.maxDistance=110;ctl.target.set(7.5,1.5,14);ren.domElement.style.touchAction='pan-y';
  let act=false;boite.addEventListener('pointerdown',()=>act=true);boite.addEventListener('pointerleave',()=>act=false);
  ren.domElement.addEventListener('wheel',e=>{if(!act&&!e.ctrlKey)e.stopImmediatePropagation()},{capture:true});
  const vues={iso:[33,38,51],dessus:[7.5,80,14.1],rue:[24,24,-40],jardin:[-12,31,57]};let mode='ext',dem=0,anim=0;
  const w=new T.Vector3();
  const rendu=()=>{dem=0;ren.render(sc,cam);const W=boite.clientWidth,H=ren.domElement.clientHeight;
    for(const q of et){const on=G.cotes.visible&&q.g.visible&&!(q.v&&ctl.getPolarAngle()<.4);q.e.style.display=on?'':'none';if(on){w.copy(q.p).project(cam);q.e.style.transform=`translate(-50%,-50%) translate(${(w.x+1)/2*W}px,${(1-w.y)/2*H}px)`}}};
  const dessine=()=>{if(!dem)dem=requestAnimationFrame(rendu)};
  const etat=()=>{G.ext.visible=mode==='ext';G.sur.visible=mode==='sur';G.toit.visible=mode!=='sur';for(const q of et)q.g.visible=q.o==='*'||q.o===mode||(q.o==='gab'&&G.gabarit.visible);dessine()};
  const taille=()=>{const W=boite.clientWidth,H=boite.clientHeight;if(!W||!H)return;ren.setSize(W,H);cam.aspect=W/H;cam.fov=W/H<1.1?38:28;cam.updateProjectionMatrix();dessine()};
  const ro=new ResizeObserver(taille);ro.observe(boite);ctl.addEventListener('change',dessine);
  const aller=(p,sec)=>{cancelAnimationFrame(anim);const a=cam.position.clone(),b=new T.Vector3(...p),t0=performance.now(),D=matchMedia('(prefers-reduced-motion:reduce)').matches?0:sec;
    const c=ctl.target,sa=new T.Spherical().setFromVector3(a.sub(c)),sb=new T.Spherical().setFromVector3(b.sub(c));let dt=sb.theta-sa.theta;dt-=Math.round(dt/(2*Math.PI))*2*Math.PI;
    const f=n=>{let k=D?Math.min(1,(n-t0)/D):1;k=k*k*(3-2*k);const s=new T.Spherical(sa.radius+(sb.radius-sa.radius)*k,Math.max(.021,sa.phi+(sb.phi-sa.phi)*k),sa.theta+dt*k);cam.position.setFromSpherical(s).add(c);ctl.update();dessine();if(k<1)anim=requestAnimationFrame(f)};f(t0)};
  ctl.addEventListener('start',()=>cancelAnimationFrame(anim));
  cam.position.set(...vues.iso);ctl.update();etat();taille();
  return {mode:m=>{mode=m;etat()},calque:(k,on)=>{G[k].visible=on;etat()},vue:k=>aller(vues[k],700),zoom:f=>{const d=cam.position.clone().sub(ctl.target);d.setLength(Math.min(110,Math.max(28,d.length()*f)));aller(d.add(ctl.target).toArray(),250)}};
}

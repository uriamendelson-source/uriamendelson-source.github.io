// במה חופשית בתלת-ממד: a stage with trusses, towers, fixtures and a video screen, drawn with three.js (local copy, see vendor/README.md).
// The page owns the music clock and the chase logic; this module only builds the rig and draws what the page computes.
// Units are meters. Stage front edge at z=0, audience toward +z, stage deck from z=0 to z=-depth.
import * as THREE from "three";
import { OrbitControls } from "./vendor/three-0.187.0/OrbitControls.js";

const DECK = 1;                                  // stage deck height
const HALF = {par:13, spot:6.5, beam:1.6};       // half beam angle in degrees, per fixture type
const BEAM_ALPHA = {par:.16, spot:.3, beam:.75}; // how strongly the beam shows in the air (fake haze)
const POOL_ALPHA = {par:.55, spot:.8, beam:.5};
const Z = new THREE.Vector3(0,0,1), Y = new THREE.Vector3(0,1,0), DOWN = new THREE.Vector3(0,-1,0);

export function createRig(container, api){
  const renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05040a);
  scene.fog = new THREE.FogExp2(0x05040a, .018);
  const camera = new THREE.PerspectiveCamera(50, 1, .1, 300);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.maxPolarAngle = Math.PI*.495; controls.minDistance = 3; controls.maxDistance = 90;
  scene.add(new THREE.AmbientLight(0x6a5f90, .55));
  const key = new THREE.DirectionalLight(0xffffff, .35); key.position.set(4,12,10); scene.add(key);

  // Hydra canvas as the screen picture. The page ticks Hydra right before we copy it, in the same frame.
  const screenTex = api.hydraCanvas ? new THREE.CanvasTexture(api.hydraCanvas) : null;
  if(screenTex) screenTex.colorSpace = THREE.SRGBColorSpace;

  const beamGeo = new THREE.ConeGeometry(1, 1, 22, 1, true); beamGeo.translate(0,-.5,0); // apex at origin, pointing down, length 1, radius 1
  const poolGeo = new THREE.CircleGeometry(1, 28); poolGeo.rotateX(-Math.PI/2);
  const bodyGeo = new THREE.CylinderGeometry(.16, .2, .38, 14);
  const bodyMat = new THREE.MeshStandardMaterial({color:0x1d1a26, roughness:.6, metalness:.4});
  const trussMat = new THREE.MeshBasicMaterial({color:0x8c86a3, wireframe:true});

  let world = null, fixtures = [], rig = null, dims = null, screen = null;

  function addTruss(len, pos, vertical){
    const segs = Math.max(2, Math.round(len*2));
    const g = vertical ? new THREE.BoxGeometry(.32, len, .32, 1, segs, 1) : new THREE.BoxGeometry(len, .32, .32, segs, 1, 1);
    const m = new THREE.Mesh(g, trussMat); m.position.copy(pos); world.add(m);
  }
  function addFixture(group, gi, idx, n, pos, baseDir, side){
    const body = new THREE.Mesh(bodyGeo, bodyMat); body.position.copy(pos); world.add(body);
    const mk = (geo, alpha)=> new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color:0xffffff, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide, fog:false}));
    const beam = mk(beamGeo); beam.position.copy(pos); world.add(beam);
    const pool = mk(poolGeo); world.add(pool);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(.11, 10, 8), new THREE.MeshBasicMaterial({color:0x222222})); lens.position.copy(pos).add(baseDir.clone().multiplyScalar(.2)); world.add(lens);
    fixtures.push({gi, idx, n, pos:pos.clone(), baseDir:baseDir.clone().normalize(), side, beam, pool, lens, i:0, c:new THREE.Color(1,1,1)});
  }

  // Build the whole rig from the saved settings. Called only when the structure changes, not for colors or chases.
  function build(r){
    rig = r;
    if(world){ scene.remove(world); world.traverse(o=>{ if(o.geometry && o.geometry!==beamGeo && o.geometry!==poolGeo && o.geometry!==bodyGeo) o.geometry.dispose(); if(o.material && o.material!==bodyMat && o.material!==trussMat) o.material.dispose(); }); }
    world = new THREE.Group(); scene.add(world); fixtures = [];
    const w=r.w, d=r.d, h=r.h, nT=r.trusses;
    dims = {w, d, h};
    // floors
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(160,160), new THREE.MeshStandardMaterial({color:0x0b0a10, roughness:1}));
    ground.rotation.x = -Math.PI/2; world.add(ground);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, DECK, d), new THREE.MeshStandardMaterial({color:0x17151f, roughness:.85}));
    deck.position.set(0, DECK/2, -d/2); world.add(deck);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(w, .04, .04), new THREE.MeshBasicMaterial({color:0x3a3352})); edge.position.set(0, DECK, 0); world.add(edge);
    // trusses over the stage, front to back, each on two ground-support legs
    for(let k=0;k<nT;k++){
      const z = -(k+.5)*d/nT, span = w+1.2;
      addTruss(span, new THREE.Vector3(0,h,z));
      addTruss(h, new THREE.Vector3(-span/2,h/2,z), true); addTruss(h, new THREE.Vector3(span/2,h/2,z), true);
      const g = r.groups[k], n = g.count;
      const target = new THREE.Vector3(0, DECK, -d*.35);
      for(let i=0;i<n;i++){
        const x = -w/2 + w*(i+.5)/n;
        const p = new THREE.Vector3(x, h-.42, z);
        const base = new THREE.Vector3(0, target.y-p.y, target.z-z).normalize();
        addFixture(g, k, i, n, p, base, 0);
      }
    }
    // towers at the sides, fixtures stacked and aimed across the stage (side light)
    if(r.towers>0){
      const g = r.groups[nT], per = g.count, th = Math.max(3, h-1);
      const xs = [-(w/2+1.3), w/2+1.3], zs = r.towers===4 ? [-d*.15, -d*.85] : [-d*.3];
      let idx=0; const n = xs.length*zs.length*per;
      xs.forEach(x=> zs.forEach(z=>{
        addTruss(th, new THREE.Vector3(x, th/2, z), true);
        for(let j=0;j<per;j++){
          const y = 2 + (th-2.4)*(per===1? .5 : j/(per-1));
          const p = new THREE.Vector3(x - Math.sign(x)*.35, y, z);
          const base = new THREE.Vector3(-Math.sign(x), -.25 - .12*j, .15);
          addFixture(g, nT, idx++, n, p, base, Math.sign(x));
        }
      }));
    }
    // video screen at the back
    screen = null;
    if(r.screen){
      const sw = Math.min(w*.62, 14), sh = Math.min(h*.5, sw*.5625);
      const mat = screenTex ? new THREE.MeshBasicMaterial({map:screenTex, fog:false}) : new THREE.MeshBasicMaterial({color:0x222233});
      screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), mat);
      screen.position.set(0, DECK + .6 + sh/2, -d + .15); world.add(screen);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(sw+.2, sh+.2, .1), new THREE.MeshStandardMaterial({color:0x0c0b12}));
      frame.position.copy(screen.position).add(new THREE.Vector3(0,0,-.08)); world.add(frame);
    }
    if(!camSet) setView("audience");
  }

  // Saved views. Positions depend on the stage size, so they are computed from dims.
  let camSet = false;
  function setView(v){
    if(!dims) return; const {w,d,h} = dims; camSet = true; lastView = v;
    const look = new THREE.Vector3(0, h*.42, -d/2);
    // distance that fits the whole width (towers included) on this screen. A portrait phone needs to stand farther back.
    const hfov = Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect);
    const fit = (w/2 + 2.2)/Math.tan(hfov);
    const P = {
      audience: [0, 1.7, fit - d/2],
      side: [fit*.85, h*.6, -d*.3],
      top: [0.01, fit*1.1 + h, -d/2 + .01],
      foh: [0, 3.2, fit*1.6],
    }[v] || [0, 1.7, fit - d/2];
    if(v==="top") look.set(0, 0, -d/2);
    camera.position.set(...P); controls.target.copy(look); controls.update();
  }

  function resize(){
    const r = container.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    renderer.domElement.style.width = "100%"; renderer.domElement.style.height = "100%";
    camera.aspect = r.width/Math.max(1,r.height); camera.updateProjectionMatrix();
    if(dims && lastView) setView(lastView); // keep the framing when the screen size changes
  }
  let lastView = "audience";
  const ro = new ResizeObserver(resize); ro.observe(container); resize();

  const tmp = new THREE.Vector3();
  // One frame: lights follow the heard beat (bp = beat position from the page's audio clock).
  function update(bp){
    if(!rig){ return; }
    const show = bp >= 0;
    const perGroup = {};
    fixtures.forEach(f=>{
      const g = rig.groups[f.gi]; if(!g) return;
      if(!perGroup[f.gi]) perGroup[f.gi] = show ? api.chaseAt(g, Math.floor(bp/g.speed), f.n) : new Array(f.n).fill(0);
      const v = perGroup[f.gi][f.idx];
      const strobe = show && api.strobeOn(g, bp);
      const tgt = strobe ? 1 : v ? 1 : 0;
      f.i = tgt > f.i ? tgt : f.i*.8;
      const col = strobe ? "#ffffff" : (v===2 && g.colorB!=="none" ? api.color(g.colorB) : v===1 ? api.color(g.color) : null);
      if(col) f.c.set(col);
      // aim: base direction, then pan left-right by the position effect (PAR does not move)
      const a = api.angleAt(g, f.idx, bp, f.n) * Math.PI/180;
      tmp.copy(f.baseDir);
      if(f.side) tmp.applyAxisAngle(Y, -a*f.side*.6); else tmp.applyAxisAngle(Z, a);
      tmp.normalize();
      // distance to the first surface: stage deck if it lands on it, otherwise the ground
      let dist = 40, hit = null;
      if(tmp.y < -1e-3){
        let t = (DECK - f.pos.y)/tmp.y, hx = f.pos.x + tmp.x*t, hz = f.pos.z + tmp.z*t;
        if(t>0 && Math.abs(hx) <= dims.w/2 && hz <= 0 && hz >= -dims.d){ dist = t; hit = [hx, DECK, hz]; }
        else { t = (0 - f.pos.y)/tmp.y; if(t>0){ dist = t; hit = [f.pos.x+tmp.x*t, 0, f.pos.z+tmp.z*t]; } }
      }
      dist = Math.min(dist, 40);
      const type = g.type || "par", half = Math.tan(HALF[type]*Math.PI/180);
      f.beam.quaternion.setFromUnitVectors(DOWN, tmp);
      f.beam.scale.set(dist*half, dist, dist*half);
      f.beam.material.color.copy(f.c); f.beam.material.opacity = f.i*BEAM_ALPHA[type]*(strobe? .8 : 1);
      if(hit){ f.pool.visible = true; f.pool.position.set(hit[0], hit[1]+.01, hit[2]); const r = Math.max(.15, dist*half*1.05); f.pool.scale.set(r,1,r);
        f.pool.material.color.copy(f.c); f.pool.material.opacity = f.i*POOL_ALPHA[type]; }
      else f.pool.visible = false;
      f.lens.material.color.copy(f.c).multiplyScalar(.15 + .85*f.i);
    });
    if(screen && screenTex) screenTex.needsUpdate = true;
    controls.update();
    renderer.render(scene, camera);
  }

  function dispose(){ ro.disconnect(); controls.dispose(); renderer.dispose(); renderer.domElement.remove(); }
  return {build, setView, update, resize, dispose};
}

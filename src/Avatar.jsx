import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export default function Avatar({ mood = 'idle', hologram = false }) {
  const host = useRef(null);
  const moodRef = useRef(mood);
  useEffect(() => { moodRef.current = mood; }, [mood]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0.15, 7.4);
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 2.2));
    const key = new THREE.PointLight(0x9cfaff, 4.2, 20); key.position.set(-3, 3, 5); scene.add(key);
    const rim = new THREE.PointLight(0x7b5cff, 3.5, 20); rim.position.set(3, 1, -2); scene.add(rim);
    const group = new THREE.Group(); scene.add(group);

    const mat = (color, emissive = color, intensity = 0.18, roughness = 0.55) =>
      new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: intensity, roughness, metalness: 0.08 });
    const skin = mat('#b97858', '#35150e', 0.12);
    const cloth = mat('#e9ffff', '#43dfff', 0.34);
    const hood = mat('#16bfe0', '#007caa', 0.55);
    const dark = mat('#10243b', '#061321', 0.1);
    const glow = new THREE.MeshBasicMaterial({ color: '#8df8ff' });
    const sphere = (parent, material, pos, scale, seg=32) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, seg, seg), material);
      m.position.set(...pos); m.scale.set(...scale); parent.add(m); return m;
    };
    const cylinder = (parent, material, rTop, rBottom, h, pos, rot=[0,0,0]) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop,rBottom,h,48),material);
      m.position.set(...pos); m.rotation.set(...rot); parent.add(m); return m;
    };

    // Bust and shoulders
    sphere(group, cloth, [0,-1.18,0], [1.12,0.72,0.58]);
    cylinder(group, cloth, 0.54, 0.95, 1.25, [0,-1.45,-0.03]);
    sphere(group, skin, [0,-0.25,0.02], [0.25,0.36,0.24]);
    // Face
    sphere(group, skin, [0,0.68,0.12], [0.72,0.92,0.62], 48);
    // Hijab cap and side drape
    sphere(group, hood, [0,1.14,-0.12], [0.78,0.75,0.64], 48);
    sphere(group, skin, [0,0.67,0.54], [0.57,0.77,0.18], 48);
    // Frame around face: curved torus arc
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.7,0.095,12,64,Math.PI*1.18), hood);
    arc.position.set(0,0.77,0.57); arc.rotation.z = Math.PI*0.91; group.add(arc);
    sphere(group, hood, [-0.57,0.15,0.0], [0.24,0.88,0.43]);
    sphere(group, hood, [0.57,0.15,0.0], [0.24,0.88,0.43]);
    // Eyes and brows
    sphere(group, dark, [-0.25,0.72,0.708], [0.065,0.09,0.035]);
    sphere(group, dark, [0.25,0.72,0.708], [0.065,0.09,0.035]);
    const browMat = mat('#3b2530');
    const brow1 = cylinder(group,browMat,0.025,0.025,0.22,[-0.25,0.9,0.7],[0,0,Math.PI/2]);
    const brow2 = cylinder(group,browMat,0.025,0.025,0.22,[0.25,0.9,0.7],[0,0,Math.PI/2]);
    // Smile
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.13,0.018,8,24,Math.PI), dark);
    smile.position.set(0,0.39,0.713); smile.rotation.z = Math.PI; group.add(smile);
    // Collar and luminous chest detail
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36,0.055,12,48,Math.PI), glow);
    collar.position.set(0,-0.73,0.43); collar.rotation.z = Math.PI; group.add(collar);
    sphere(group, glow, [0,-1.28,0.57], [0.055,0.055,0.035]);
    // Floating light particles
    const particles = [];
    for (let i=0;i<18;i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.018 + Math.random()*0.018,8,8), glow);
      p.position.set((Math.random()-.5)*3.1, (Math.random()-.5)*3.6, -0.2-Math.random()*0.8);
      scene.add(p); particles.push(p);
    }
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.45,0.012,8,100), new THREE.MeshBasicMaterial({color:0x16dff5,transparent:true,opacity:0.42}));
    halo.position.set(0,-0.25,-0.8); halo.rotation.x = Math.PI/2.6; group.add(halo);

    let frame, start = performance.now();
    const resize = () => {
      const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
      renderer.setSize(w,h); camera.aspect = w/h; camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize); observer.observe(el); resize();
    const animate = (now) => {
      frame = requestAnimationFrame(animate);
      const t = (now-start)/1000, state = moodRef.current;
      const energy = state === 'speaking' ? 1 : state === 'listening' ? 0.7 : state === 'thinking' ? 0.45 : 0.22;
      group.position.y = Math.sin(t*1.5)*0.055;
      group.rotation.y = Math.sin(t*0.55)*0.07 + (state==='thinking' ? 0.12 : 0);
      group.rotation.z = Math.sin(t*0.8)*0.018;
      group.scale.y = 1 + Math.sin(t*2.2)*0.008;
      halo.rotation.z = t*0.22;
      halo.material.opacity = 0.22 + energy*0.25 + Math.sin(t*2)*0.06;
      particles.forEach((p,i)=>{ p.position.y += Math.sin(t+i)*0.0007; p.material = glow; });
      // Subtle speaking pulse; the mouth detail is intentionally stylized.
      smile.scale.y = state === 'speaking' ? 1.5 + Math.abs(Math.sin(t*9))*0.8 : 1;
      renderer.render(scene,camera);
    };
    animate(performance.now());
    return () => { cancelAnimationFrame(frame); observer.disconnect(); renderer.dispose(); el.removeChild(renderer.domElement); };
  }, []);
  return <div className={`avatar-stage ${hologram ? 'avatar-holo' : ''}`} ref={host} aria-label="Animated 3D DELSA avatar" />;
}
import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export default function World({ onMove, players = [], myId }) {
  const mount = useRef(null);
  const latest = useRef({players, myId, onMove});
  useEffect(() => { latest.current = {players, myId, onMove}; }, [players, myId, onMove]);

  useEffect(() => {
    const el = mount.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#9bc8d9');
    scene.fog = new THREE.Fog('#9bc8d9', 35, 110);
    const camera = new THREE.PerspectiveCamera(60, el.clientWidth / el.clientHeight, .1, 200);
    camera.position.set(0, 13, 19);
    const renderer = new THREE.WebGLRenderer({antialias:true});
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x65715c, 2));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(12, 25, 8); sun.castShadow = true; scene.add(sun);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(110,110), new THREE.MeshStandardMaterial({color:'#a8b58b'}));
    ground.rotation.x = -Math.PI/2; ground.receiveShadow = true; scene.add(ground);
    const roadMat = new THREE.MeshStandardMaterial({color:'#343a40'});
    function road(x,z,w,d) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w,.12,d),roadMat);
      m.position.set(x,.06,z); m.receiveShadow=true; scene.add(m);
    }
    road(0,.1,110,9); road(-20,0,7,110); road(22,0,7,110);
    const lineMat = new THREE.MeshStandardMaterial({color:'#f5df91'});
    for(let i=-50;i<55;i+=5){
      const line = new THREE.Mesh(new THREE.BoxGeometry(.18,.03,2.4),lineMat);
      line.position.set(i,.14,.1); scene.add(line);
    }
    const colors=['#d99c71','#e6cda7','#9eafb9','#d5b7a1','#c1c7a1','#b8a2bd'];
    for(let i=0;i<34;i++){
      const x=(i%8)*12-43, z=Math.floor(i/8)*17-31;
      if(Math.abs(x)<7 || Math.abs(x+20)<5 || Math.abs(x-22)<5) continue;
      const h=5+(i*7%12), w=5+(i%3);
      const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,6),new THREE.MeshStandardMaterial({color:colors[i%colors.length]}));
      b.position.set(x,h/2,z); b.castShadow=true; b.receiveShadow=true; scene.add(b);
      const roof=new THREE.Mesh(new THREE.BoxGeometry(w+.2,.35,6.2),new THREE.MeshStandardMaterial({color:'#777b80'}));
      roof.position.set(x,h+.15,z); scene.add(roof);
      for(let y=1.5;y<h-1;y+=2.1) for(let xx=-w/2+1;xx<w/2;xx+=2){
        const win=new THREE.Mesh(new THREE.BoxGeometry(.65,.85,.08),new THREE.MeshStandardMaterial({color:'#9dd4e6',emissive:'#24485a'}));
        win.position.set(x+xx,y,z+3.04); scene.add(win);
      }
    }
    const avatarMat = new THREE.MeshStandardMaterial({color:'#e5a15a'});
    const avatar = new THREE.Mesh(new THREE.CapsuleGeometry(.48,.9,4,8),avatarMat);
    avatar.position.set(0,1,0); avatar.castShadow=true; scene.add(avatar);
    const otherMeshes = new Map();
    const keys={};
    const keydown=e=>{keys[e.key.toLowerCase()]=true;};
    const keyup=e=>{keys[e.key.toLowerCase()]=false;};
    window.addEventListener('keydown',keydown); window.addEventListener('keyup',keyup);
    let x=0,z=0, frame=0, drag=false,lastX=0;
    let cameraAngle=0;
    const down=e=>{drag=true;lastX=e.clientX;};
    const move=e=>{if(drag){cameraAngle+=(e.clientX-lastX)*.006;lastX=e.clientX;}};
    const up=()=>drag=false;
    renderer.domElement.addEventListener('pointerdown',down);
    window.addEventListener('pointermove',move); window.addEventListener('pointerup',up);
    const resize=()=>{camera.aspect=el.clientWidth/el.clientHeight;camera.updateProjectionMatrix();renderer.setSize(el.clientWidth,el.clientHeight);};
    window.addEventListener('resize',resize);
    let alive=true;
    function animate(){
      if(!alive)return;
      requestAnimationFrame(animate);
      const speed=.17;
      let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);
      let dz=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);
      if(dx||dz){const len=Math.hypot(dx,dz);dx/=len;dz/=len;x=THREE.MathUtils.clamp(x+dx*speed,-48,48);z=THREE.MathUtils.clamp(z+dz*speed,-48,48);}
      avatar.position.set(x,1,z);
      const desired=new THREE.Vector3(x+Math.sin(cameraAngle)*18,12,z+Math.cos(cameraAngle)*18);
      camera.position.lerp(desired,.08); camera.lookAt(x,0,z);
      if(frame++%8===0) latest.current.onMove?.(x,z);
      const current=latest.current;
      (current.players||[]).filter(p=>p.id!==current.myId).forEach(p=>{
        let mesh=otherMeshes.get(p.id);
        if(!mesh){mesh=new THREE.Mesh(new THREE.CapsuleGeometry(.45,.9,4,8),new THREE.MeshStandardMaterial({color:'#4d7cff'}));scene.add(mesh);otherMeshes.set(p.id,mesh);}
        mesh.position.set(p.x,1,p.z);
      });
      for(const [id,mesh] of otherMeshes) if(!(current.players||[]).some(p=>p.id===id&&p.id!==current.myId)){scene.remove(mesh);otherMeshes.delete(id);}
      renderer.render(scene,camera);
    }
    animate();
    return ()=>{alive=false;window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('resize',resize);window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);renderer.domElement.removeEventListener('pointerdown',down);renderer.dispose();el.removeChild(renderer.domElement);};
  },[]);
  return <div className="world" ref={mount}><div className="world-tip">WASD / arrows to move · Drag to orbit · Scroll to zoom (coming soon)</div></div>;
}

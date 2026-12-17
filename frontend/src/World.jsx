import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";

/**
 * India Life Simulator - mobile controls refresh.
 * Joystick is continuous while held; releasing it stops movement.
 * Drag the open world area to orbit the third-person camera.
 * Walk controls are camera-relative. In the car, the joystick steers
 * and the right-side pedals accelerate/brake.
 */
export default function World({ onMove, players = [], myId } = {}) {
  const mountRef = useRef(null);
  const latestRef = useRef({ onMove, players, myId });
  const joystickRef = useRef({ x: 0, y: 0, active: false });
  const [joystickVisual, setJoystickVisual] = useState({ x: 0, y: 0 });
  const [driving, setDriving] = useState(false);
  const drivingRef = useRef(false);
  const [pedals, setPedals] = useState({ gas: false, brake: false });
  const pedalsRef = useRef({ gas: false, brake: false });

  useEffect(() => {
    latestRef.current = { onMove, players, myId };
  }, [onMove, players, myId]);

  useEffect(() => {
    pedalsRef.current = pedals;
  }, [pedals]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#a8d2e4");
    scene.fog = new THREE.Fog("#a8d2e4", 55, 155);

    const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 260);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || 520);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x66745a, 2.0));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(22, 38, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({ color: "#a6b987", roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const roadMat = new THREE.MeshStandardMaterial({ color: "#343a40", roughness: 0.95 });
    const addRoad = (x, z, w, d) => {
      const road = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), roadMat);
      road.position.set(x, 0.06, z);
      road.receiveShadow = true;
      scene.add(road);
    };
    addRoad(0, 0, 160, 10);
    addRoad(-28, 0, 8, 160);
    addRoad(28, 0, 8, 160);

    const markingMat = new THREE.MeshStandardMaterial({ color: "#f5dfa2" });
    for (let x = -75; x <= 75; x += 8) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(3, 0.025, 0.16), markingMat);
      line.position.set(x, 0.14, 0);
      scene.add(line);
    }

    const buildingColors = ["#d8b18a", "#e1d0b0", "#b9c4c5", "#d2a49a", "#c7c99e", "#c1b0ce"];
    for (let i = 0; i < 48; i++) {
      const x0 = (i % 12) * 12.5 - 68;
      const z0 = Math.floor(i / 12) * 25 - 37;
      if (Math.abs(x0) < 9 || Math.abs(x0 + 28) < 7 || Math.abs(x0 - 28) < 7) continue;
      const w = 5.5 + (i % 3);
      const h = 6 + ((i * 7) % 15);
      const building = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, 6.5),
        new THREE.MeshStandardMaterial({ color: buildingColors[i % buildingColors.length], roughness: 0.9 })
      );
      building.position.set(x0, h / 2, z0);
      building.castShadow = true;
      building.receiveShadow = true;
      scene.add(building);
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.2, 0.3, 6.7),
        new THREE.MeshStandardMaterial({ color: "#777a79" })
      );
      roof.position.set(x0, h + 0.15, z0);
      scene.add(roof);
      const windowMat = new THREE.MeshStandardMaterial({ color: "#8dc9dc", emissive: "#183d4b" });
      for (let y = 1.6; y < h - 0.7; y += 2.3) {
        for (let wx = -w / 2 + 1; wx < w / 2 - 0.3; wx += 1.8) {
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.88, 0.08), windowMat);
          win.position.set(x0 + wx, y, z0 + 3.3);
          scene.add(win);
        }
      }
    }

    // Player avatar
    const player = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.38, 0.78, 4, 8),
      new THREE.MeshStandardMaterial({ color: "#e18b3d" })
    );
    body.position.y = 0.98;
    body.castShadow = true;
    player.add(body);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 16, 12),
      new THREE.MeshStandardMaterial({ color: "#c98d63" })
    );
    head.position.y = 1.72;
    player.add(head);
    scene.add(player);

    // Demo car
    const car = new THREE.Group();
    const carBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.72, 3.7),
      new THREE.MeshStandardMaterial({ color: "#d84b3e", metalness: 0.12, roughness: 0.58 })
    );
    carBody.position.y = 0.82;
    carBody.castShadow = true;
    car.add(carBody);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.78, 1.85),
      new THREE.MeshStandardMaterial({ color: "#9fc8d7", metalness: 0.08, roughness: 0.28 })
    );
    cabin.position.set(0, 1.48, -0.15);
    car.add(cabin);
    const wheels = [];
    const wheelMat = new THREE.MeshStandardMaterial({ color: "#202326" });
    for (const wx of [-1.05, 1.05]) for (const wz of [-1.2, 1.2]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.24, 18), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.43, wz);
      car.add(wheel);
      wheels.push(wheel);
    }
    const lightMat = new THREE.MeshStandardMaterial({ color: "#fff2bf", emissive: "#66552a" });
    for (const wx of [-0.72, 0.72]) {
      const light = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.08), lightMat);
      light.position.set(wx, 0.95, 1.88);
      car.add(light);
    }
    car.position.set(4, 0, 3);
    scene.add(car);

    const otherPlayers = new Map();
    const keyState = {};
    let x = 0, z = 0, heading = 0, carSpeed = 0;
    let cameraYaw = 0, cameraPitch = 0.30;
    let dragging = false, previousPointerX = 0, previousPointerY = 0;
    let animationId = 0, frame = 0;
    const clock = new THREE.Clock();

    function toggleVehicle() {
      if (!drivingRef.current) {
        if (Math.hypot(x - car.position.x, z - car.position.z) > 5) {
          x = car.position.x - 2.8;
          z = car.position.z;
        }
        drivingRef.current = true;
        setDriving(true);
        carSpeed = 0;
      } else {
        drivingRef.current = false;
        setDriving(false);
        x = car.position.x - Math.cos(car.rotation.y) * 2.3;
        z = car.position.z + Math.sin(car.rotation.y) * 2.3;
        player.visible = true;
        carSpeed = 0;
      }
    }

    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
      keyState[k] = true;
      if (k === "e" && !e.repeat) toggleVehicle();
    };
    const onKeyUp = (e) => { keyState[e.key.toLowerCase()] = false; };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const onPointerDown = (e) => {
      if (e.target.closest?.(".ils-control-layer")) return;
      dragging = true;
      previousPointerX = e.clientX;
      previousPointerY = e.clientY;
    };
    const onPointerMove = (e) => {
      if (!dragging) return;
      cameraYaw -= (e.clientX - previousPointerX) * 0.005;
      cameraPitch = THREE.MathUtils.clamp(cameraPitch + (e.clientY - previousPointerY) * 0.003, 0.12, 0.62);
      previousPointerX = e.clientX;
      previousPointerY = e.clientY;
    };
    const onPointerUp = () => { dragging = false; };
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    const resize = () => {
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", resize);

    const animate = () => {
      animationId = window.requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.04);
      const joy = joystickRef.current;
      const left = keyState.a || keyState.arrowleft;
      const right = keyState.d || keyState.arrowright;
      const forward = keyState.w || keyState.arrowup;
      const backward = keyState.s || keyState.arrowdown;
      const steer = THREE.MathUtils.clamp((right ? 1 : 0) - (left ? 1 : 0) + joy.x, -1, 1);
      const moveInput = THREE.MathUtils.clamp((forward ? 1 : 0) - (backward ? 1 : 0) - joy.y, -1, 1);
      const gas = pedalsRef.current.gas || (drivingRef.current && moveInput > 0);
      const brake = pedalsRef.current.brake || (drivingRef.current && moveInput < 0);

      if (drivingRef.current) {
        carSpeed += (gas ? 0.24 : 0) * dt;
        carSpeed -= (brake ? 0.34 : 0) * dt;
        carSpeed *= Math.pow(0.985, dt * 60);
        carSpeed = THREE.MathUtils.clamp(carSpeed, -0.12, 0.32);
        if (Math.abs(carSpeed) > 0.004) heading += steer * 1.45 * dt * (carSpeed >= 0 ? 1 : -1);
        car.rotation.y = heading;
        car.position.x += Math.sin(heading) * carSpeed * dt * 60;
        car.position.z += Math.cos(heading) * carSpeed * dt * 60;
        car.position.x = THREE.MathUtils.clamp(car.position.x, -75, 75);
        car.position.z = THREE.MathUtils.clamp(car.position.z, -75, 75);
        wheels.forEach((wheel) => { wheel.rotation.x += carSpeed * dt * 8; });
        x = car.position.x;
        z = car.position.z;
        player.visible = false;
      } else {
        const magnitude = Math.hypot(joy.x, joy.y);
        const keyboardX = (right ? 1 : 0) - (left ? 1 : 0);
        const keyboardY = (forward ? 1 : 0) - (backward ? 1 : 0);
        let inputX = magnitude > 0.04 ? joy.x : keyboardX;
        let inputY = magnitude > 0.04 ? -joy.y : keyboardY;
        const inputLength = Math.hypot(inputX, inputY);
        if (inputLength > 0.05) {
          inputX /= Math.max(1, inputLength);
          inputY /= Math.max(1, inputLength);
          // Convert joystick direction into the camera's horizontal frame.
          const worldX = inputX * Math.cos(cameraYaw) + inputY * Math.sin(cameraYaw);
          const worldZ = -inputX * Math.sin(cameraYaw) + inputY * Math.cos(cameraYaw);
          const speed = 5.2 * dt;
          x = THREE.MathUtils.clamp(x + worldX * speed, -75, 75);
          z = THREE.MathUtils.clamp(z + worldZ * speed, -75, 75);
          heading = Math.atan2(worldX, worldZ);
          player.rotation.y = heading;
        }
        player.position.set(x, 0, z);
      }

      const focus = drivingRef.current ? car.position : player.position;
      const distance = drivingRef.current ? 10.5 : 8.5;
      const height = drivingRef.current ? 5.1 : 4.2;
      const horizontal = Math.cos(cameraPitch) * distance;
      const desired = new THREE.Vector3(
        focus.x - Math.sin(cameraYaw) * horizontal,
        focus.y + height + Math.sin(cameraPitch) * 2,
        focus.z - Math.cos(cameraYaw) * horizontal
      );
      camera.position.lerp(desired, 1 - Math.exp(-7 * dt));
      camera.lookAt(focus.x, focus.y + (drivingRef.current ? 1.0 : 1.35), focus.z);

      const current = latestRef.current;
      (current.players || []).forEach((other) => {
        if (!other || other.id === current.myId) return;
        let mesh = otherPlayers.get(other.id);
        if (!mesh) {
          mesh = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.38, 0.78, 4, 8),
            new THREE.MeshStandardMaterial({ color: "#477cf5" })
          );
          scene.add(mesh);
          otherPlayers.set(other.id, mesh);
        }
        mesh.position.set(Number(other.x) || 0, 0.98, Number(other.z) || 0);
      });
      for (const [id, mesh] of otherPlayers.entries()) {
        if (!(current.players || []).some((other) => other && other.id === id && other.id !== current.myId)) {
          scene.remove(mesh);
          mesh.geometry.dispose();
          mesh.material.dispose();
          otherPlayers.delete(id);
        }
      }
      if (frame % 8 === 0 && typeof current.onMove === "function") current.onMove(x, z);
      frame++;
      renderer.render(scene, camera);
    };
    animate();

    mount.__toggleVehicle = toggleVehicle;
    return () => {
      window.cancelAnimationFrame(animationId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
      delete mount.__toggleVehicle;
    };
  }, []);

  const updateJoystick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const radius = rect.width * 0.34;
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const length = Math.hypot(dx, dy);
    const scale = length > radius ? radius / length : 1;
    const px = dx * scale;
    const py = dy * scale;
    joystickRef.current = { x: px / radius, y: py / radius, active: true };
    setJoystickVisual({ x: px, y: py });
  };
  const stopJoystick = () => {
    joystickRef.current = { x: 0, y: 0, active: false };
    setJoystickVisual({ x: 0, y: 0 });
  };

  return (
    <div ref={mountRef} className="ils-world" style={{
      position: "relative", width: "100%", height: "min(72vh, 760px)",
      minHeight: "430px", overflow: "hidden", borderRadius: 18,
      background: "#a8d2e4", touchAction: "none", isolation: "isolate"
    }}>
      <div style={{
        position: "absolute", zIndex: 3, top: 12, left: 12,
        padding: "8px 12px", borderRadius: 12, color: "#f8fafc",
        background: "#101923c9", fontSize: 11, letterSpacing: ".04em",
        pointerEvents: "none", backdropFilter: "blur(8px)"
      }}>
        {driving ? "DRIVING MODE" : "MUMBAI DISTRICT · LIVE WORLD"}
      </div>

      <div className="ils-control-layer" style={{
        position: "absolute", zIndex: 5, left: 18, bottom: 18,
        width: 142, height: 142, borderRadius: "50%",
        background: "radial-gradient(circle, #263642dd 0%, #15212dcc 72%)",
        border: "1px solid #ffffff55", boxShadow: "0 8px 24px #0005",
        touchAction: "none", userSelect: "none", WebkitUserSelect: "none"
      }}
        onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); updateJoystick(e); }}
        onPointerMove={(e) => { if (joystickRef.current.active) { e.preventDefault(); updateJoystick(e); } }}
        onPointerUp={(e) => { e.preventDefault(); stopJoystick(); }}
        onPointerCancel={stopJoystick}
        onLostPointerCapture={stopJoystick}
      >
        <div style={{
          position: "absolute", left: "50%", top: "50%", width: 62, height: 62,
          marginLeft: -31, marginTop: -31, borderRadius: "50%",
          background: "linear-gradient(145deg,#d9e4eb,#8397a4)",
          border: "2px solid #ffffffa8", boxShadow: "0 4px 12px #0007",
          transform: `translate(${joystickVisual.x}px, ${joystickVisual.y}px)`,
          pointerEvents: "none"
        }} />
      </div>

      {driving && (
        <div className="ils-control-layer" style={{
          position: "absolute", zIndex: 5, right: 16, bottom: 18,
          display: "flex", flexDirection: "column", gap: 10
        }}>
          <button type="button" onPointerDown={(e) => { e.preventDefault(); setPedals(p => ({ ...p, gas: true })); }}
            onPointerUp={() => setPedals(p => ({ ...p, gas: false }))}
            onPointerCancel={() => setPedals(p => ({ ...p, gas: false }))}
            onLostPointerCapture={() => setPedals(p => ({ ...p, gas: false }))}
            style={pedalStyle("#23865d")}>ACCELERATE</button>
          <button type="button" onPointerDown={(e) => { e.preventDefault(); setPedals(p => ({ ...p, brake: true })); }}
            onPointerUp={() => setPedals(p => ({ ...p, brake: false }))}
            onPointerCancel={() => setPedals(p => ({ ...p, brake: false }))}
            onLostPointerCapture={() => setPedals(p => ({ ...p, brake: false }))}
            style={pedalStyle("#a83e38")}>BRAKE</button>
        </div>
      )}

      <button type="button" className="ils-control-layer"
        onClick={() => mountRef.current?.__toggleVehicle?.()}
        style={{
          position: "absolute", zIndex: 6, right: 16, top: 58,
          border: "1px solid #ffffff70", borderRadius: 14,
          padding: "12px 16px", background: "#172631eF",
          color: "#fff", fontWeight: 750, fontSize: 13,
          boxShadow: "0 5px 16px #0004", touchAction: "manipulation"
        }}>
        {driving ? "Exit vehicle" : "Enter car"}
      </button>
      <div style={{
        position: "absolute", zIndex: 3, left: "50%", bottom: 20,
        transform: "translateX(-50%)", padding: "7px 11px",
        borderRadius: 10, background: "#101923b8", color: "#e5edf2",
        fontSize: 10, whiteSpace: "nowrap", pointerEvents: "none"
      }}>
        Drag open area to look around · Release joystick to stop
      </div>
    </div>
  );
}

function pedalStyle(background) {
  return {
    minWidth: 112, minHeight: 54, border: "1px solid #ffffff80",
    borderRadius: 14, background, color: "#fff", fontWeight: 800,
    fontSize: 12, letterSpacing: ".04em", boxShadow: "0 5px 14px #0005",
    touchAction: "none", userSelect: "none"
  };
}

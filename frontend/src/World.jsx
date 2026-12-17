import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";

/**
 * India Life Simulator - mobile-friendly 3D city prototype.
 * Walk: on-screen D-pad or WASD / arrow keys.
 * Enter/exit the demo car: E key or on-screen button.
 * Drive: same D-pad; forward/back accelerate/reverse, left/right steer.
 * Drag the scene to orbit the follow camera.
 */
export default function World({ onMove, players = [], myId } = {}) {
  const mountRef = useRef(null);
  const latestRef = useRef({ onMove, players, myId });
  const heldRef = useRef({});
  const [driving, setDriving] = useState(false);
  const drivingRef = useRef(false);

  useEffect(() => {
    latestRef.current = { onMove, players, myId };
  }, [onMove, players, myId]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return undefined;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#a8d2e4");
    scene.fog = new THREE.Fog("#a8d2e4", 45, 135);

    const camera = new THREE.PerspectiveCamera(
      60,
      Math.max(mount.clientWidth, 1) / Math.max(mount.clientHeight, 1),
      0.1,
      250
    );
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || 500);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x65745b, 2));
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(18, 32, 14);
    sun.castShadow = true;
    scene.add(sun);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      new THREE.MeshStandardMaterial({ color: "#9eaf7c" })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const roadMat = new THREE.MeshStandardMaterial({ color: "#34383c" });
    const addRoad = (x, z, w, d) => {
      const road = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), roadMat);
      road.position.set(x, 0.06, z);
      road.receiveShadow = true;
      scene.add(road);
    };
    addRoad(0, 0, 140, 10);
    addRoad(-25, 0, 8, 140);
    addRoad(25, 0, 8, 140);

    const markingMat = new THREE.MeshStandardMaterial({ color: "#f6df9b" });
    for (let x = -65; x <= 65; x += 7) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.025, 0.16), markingMat);
      line.position.set(x, 0.14, 0);
      scene.add(line);
    }

    const buildingColors = ["#d8b18a", "#e1d0b0", "#b9c4c5", "#d2a49a", "#c7c99e", "#c1b0ce"];
    for (let i = 0; i < 44; i++) {
      const x = (i % 11) * 12 - 60;
      const z = Math.floor(i / 11) * 22 - 33;
      if (Math.abs(x) < 8 || Math.abs(x + 25) < 6 || Math.abs(x - 25) < 6) continue;
      const w = 5 + (i % 3);
      const h = 5 + ((i * 7) % 13);
      const building = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, 6),
        new THREE.MeshStandardMaterial({ color: buildingColors[i % buildingColors.length] })
      );
      building.position.set(x, h / 2, z);
      building.castShadow = true;
      building.receiveShadow = true;
      scene.add(building);
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.2, 0.3, 6.2),
        new THREE.MeshStandardMaterial({ color: "#777a79" })
      );
      roof.position.set(x, h + 0.15, z);
      scene.add(roof);
      for (let y = 1.5; y < h - 0.7; y += 2.2) {
        for (let wx = -w / 2 + 1; wx < w / 2 - 0.3; wx += 1.8) {
          const win = new THREE.Mesh(
            new THREE.BoxGeometry(0.65, 0.85, 0.08),
            new THREE.MeshStandardMaterial({ color: "#8dc9dc", emissive: "#183d4b" })
          );
          win.position.set(x + wx, y, z + 3.05);
          scene.add(win);
        }
      }
    }

    // Player avatar
    const player = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.42, 0.8, 4, 8),
      new THREE.MeshStandardMaterial({ color: "#e18b3d" })
    );
    body.position.y = 1;
    body.castShadow = true;
    player.add(body);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 16, 12),
      new THREE.MeshStandardMaterial({ color: "#c98d63" })
    );
    head.position.y = 1.82;
    player.add(head);
    scene.add(player);

    // Drivable demo hatchback. It is a prototype vehicle, not yet tied to ownership.
    const car = new THREE.Group();
    const carBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.72, 3.7),
      new THREE.MeshStandardMaterial({ color: "#d84b3e", metalness: 0.15, roughness: 0.55 })
    );
    carBody.position.y = 0.82;
    carBody.castShadow = true;
    car.add(carBody);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.78, 1.85),
      new THREE.MeshStandardMaterial({ color: "#9fc8d7", metalness: 0.1, roughness: 0.25 })
    );
    cabin.position.set(0, 1.48, -0.15);
    car.add(cabin);
    const wheelMat = new THREE.MeshStandardMaterial({ color: "#202326" });
    const wheels = [];
    for (const x of [-1.05, 1.05]) {
      for (const z of [-1.2, 1.2]) {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.42, 0.24, 16),
          wheelMat
        );
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(x, 0.43, z);
        car.add(wheel);
        wheels.push(wheel);
      }
    }
    const lightMat = new THREE.MeshStandardMaterial({ color: "#fff2bf", emissive: "#66552a" });
    for (const x of [-0.72, 0.72]) {
      const light = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.08), lightMat);
      light.position.set(x, 0.95, 1.88);
      car.add(light);
    }
    car.position.set(4, 0, 3);
    scene.add(car);

    const otherPlayers = new Map();
    const keyState = {};
    const onKeyDown = (e) => {
      const key = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) e.preventDefault();
      keyState[key] = true;
      if (key === "e" && !e.repeat) toggleVehicle();
    };
    const onKeyUp = (e) => { keyState[e.key.toLowerCase()] = false; };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    let x = 0;
    let z = 0;
    let heading = 0;
    let carSpeed = 0;
    let cameraAngle = 0;
    let dragging = false;
    let previousPointerX = 0;
    let animationId = 0;
    let frame = 0;

    function toggleVehicle() {
      if (!drivingRef.current) {
        // Enter only when close to the demo car.
        const distance = Math.hypot(x - car.position.x, z - car.position.z);
        if (distance > 5) {
          x = car.position.x - 2.8;
          z = car.position.z;
          player.position.set(x, 0, z);
        }
        drivingRef.current = true;
        setDriving(true);
        carSpeed = 0;
      } else {
        drivingRef.current = false;
        setDriving(false);
        x = car.position.x - Math.cos(car.rotation.y) * 2.2;
        z = car.position.z + Math.sin(car.rotation.y) * 2.2;
        player.visible = true;
        carSpeed = 0;
      }
    }

    const onPointerDown = (e) => {
      if (e.target.closest && e.target.closest(".ils-controls")) return;
      dragging = true;
      previousPointerX = e.clientX;
    };
    const onPointerMove = (e) => {
      if (!dragging) return;
      cameraAngle += (e.clientX - previousPointerX) * 0.006;
      previousPointerX = e.clientX;
    };
    const onPointerUp = () => { dragging = false; };
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    const resize = () => {
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", resize);

    const animate = () => {
      animationId = window.requestAnimationFrame(animate);
      const held = heldRef.current;
      const right = keyState.d || keyState.arrowright || held.right;
      const left = keyState.a || keyState.arrowleft || held.left;
      const forward = keyState.w || keyState.arrowup || held.up;
      const backward = keyState.s || keyState.arrowdown || held.down;
      const turn = (right ? 1 : 0) - (left ? 1 : 0);
      const move = (forward ? 1 : 0) - (backward ? 1 : 0);

      if (drivingRef.current) {
        carSpeed += move * 0.012;
        carSpeed *= 0.985;
        carSpeed = THREE.MathUtils.clamp(carSpeed, -0.13, 0.28);
        if (Math.abs(carSpeed) > 0.002) {
          heading += turn * 0.025 * (carSpeed >= 0 ? 1 : -1);
        }
        car.rotation.y = heading;
        car.position.x += Math.sin(heading) * carSpeed;
        car.position.z += Math.cos(heading) * carSpeed;
        car.position.x = THREE.MathUtils.clamp(car.position.x, -65, 65);
        car.position.z = THREE.MathUtils.clamp(car.position.z, -65, 65);
        wheels.forEach((wheel) => { wheel.rotation.x += carSpeed * 2; });
        x = car.position.x;
        z = car.position.z;
        player.visible = false;
      } else {
        const dx = turn;
        const dz = -move;
        if (dx || dz) {
          const length = Math.hypot(dx, dz);
          const nx = dx / length;
          const nz = dz / length;
          x = THREE.MathUtils.clamp(x + nx * 0.16, -65, 65);
          z = THREE.MathUtils.clamp(z + nz * 0.16, -65, 65);
          heading = Math.atan2(nx, -nz);
          player.rotation.y = heading;
        }
        player.position.set(x, 0, z);
      }

      const focusX = drivingRef.current ? car.position.x : x;
      const focusZ = drivingRef.current ? car.position.z : z;
      const desired = new THREE.Vector3(
        focusX + Math.sin(cameraAngle) * (drivingRef.current ? 21 : 17),
        drivingRef.current ? 13 : 11,
        focusZ + Math.cos(cameraAngle) * (drivingRef.current ? 21 : 17)
      );
      camera.position.lerp(desired, 0.09);
      camera.lookAt(focusX, drivingRef.current ? 0.8 : 0.9, focusZ);

      const current = latestRef.current;
      (current.players || []).forEach((other) => {
        if (!other || other.id === current.myId) return;
        let mesh = otherPlayers.get(other.id);
        if (!mesh) {
          mesh = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.4, 0.8, 4, 8),
            new THREE.MeshStandardMaterial({ color: "#477cf5" })
          );
          scene.add(mesh);
          otherPlayers.set(other.id, mesh);
        }
        mesh.position.set(Number(other.x) || 0, 1, Number(other.z) || 0);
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
      frame += 1;
      renderer.render(scene, camera);
    };
    animate();

    // Expose vehicle toggle to the React button without global browser APIs.
    mount.__toggleVehicle = toggleVehicle;

    return () => {
      window.cancelAnimationFrame(animationId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
      delete mount.__toggleVehicle;
    };
  }, []);

  const setHeld = (direction, value) => (event) => {
    event.preventDefault();
    event.stopPropagation();
    heldRef.current[direction] = value;
  };

  const controls = [
    { direction: "up", symbol: "▲", col: 2, row: 1 },
    { direction: "left", symbol: "◀", col: 1, row: 2 },
    { direction: "down", symbol: "▼", col: 2, row: 2 },
    { direction: "right", symbol: "▶", col: 3, row: 2 }
  ];

  return (
    <div
      ref={mountRef}
      className="ils-world"
      style={{
        position: "relative",
        width: "100%",
        height: "min(75vh, 720px)",
        minHeight: "420px",
        overflow: "hidden",
        borderRadius: 14,
        background: "#a8d2e4",
        touchAction: "pan-y"
      }}
    >
      <div style={{
        position: "absolute", zIndex: 2, top: 12, left: 12,
        padding: "8px 11px", borderRadius: 9, color: "white",
        background: "#111827c9", fontSize: 12, pointerEvents: "none"
      }}>
        Walk or drive · Hold arrows · Drag to rotate camera
      </div>

      <div className="ils-controls" style={{
        position: "absolute", zIndex: 4, left: 14, bottom: 14,
        display: "grid", gridTemplateColumns: "repeat(3, 52px)",
        gridTemplateRows: "repeat(2, 52px)", gap: 6, touchAction: "none"
      }}>
        {controls.map(({ direction, symbol, col, row }) => (
          <button
            key={direction}
            type="button"
            aria-label={`Move ${direction}`}
            onPointerDown={setHeld(direction, true)}
            onPointerUp={setHeld(direction, false)}
            onPointerCancel={setHeld(direction, false)}
            onLostPointerCapture={setHeld(direction, false)}
            onContextMenu={(e) => e.preventDefault()}
            style={{
              gridColumn: col, gridRow: row, width: 52, height: 52,
              border: "1px solid #ffffff80", borderRadius: 13,
              background: "#111827dc", color: "#fff", fontSize: 21,
              fontWeight: 700, touchAction: "none", userSelect: "none"
            }}
          >{symbol}</button>
        ))}
      </div>

      <button
        type="button"
        className="ils-enter-car"
        onClick={() => mountRef.current?.__toggleVehicle?.()}
        style={{
          position: "absolute", zIndex: 5, right: 14, bottom: 22,
          border: "1px solid #ffffff80", borderRadius: 12,
          padding: "13px 15px", background: "#a7352eeF",
          color: "#fff", fontWeight: 800, fontSize: 13
        }}
      >
        {driving ? "Exit car (E)" : "Enter car (E)"}
      </button>

      <div style={{
        position: "absolute", zIndex: 2, right: 14, top: 12,
        padding: "7px 10px", borderRadius: 8,
        background: "#111827c9", color: "#fff", fontSize: 11,
        pointerEvents: "none"
      }}>
        {driving ? "DRIVING · Hold ▲ to accelerate" : "WALKING · Find the red car"}
      </div>
    </div>
  );
}

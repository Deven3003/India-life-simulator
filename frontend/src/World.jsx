import React, { useEffect, useRef } from "react";
import * as THREE from "three";

/**
 * iPhone-friendly India Life Simulator city.
 * Controls: on-screen D-pad, WASD / arrow keys, drag to rotate camera.
 * Optional props:
 *   onMove(x, z) - called periodically with player position
 *   players - [{ id, x, z }] for displaying other players
 *   myId - current player's id
 */
export default function World({ onMove, players = [], myId } = {}) {
  const mountRef = useRef(null);
  const latestRef = useRef({ onMove, players, myId });
  const heldRef = useRef({});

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

    scene.add(new THREE.HemisphereLight(0xffffff, 0x65745b, 2.0));
    const sunlight = new THREE.DirectionalLight(0xffffff, 2.0);
    sunlight.position.set(18, 32, 14);
    sunlight.castShadow = true;
    scene.add(sunlight);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      new THREE.MeshStandardMaterial({ color: "#9eaf7c" })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const roadMaterial = new THREE.MeshStandardMaterial({ color: "#34383c" });
    const makeRoad = (x, z, width, depth) => {
      const road = new THREE.Mesh(
        new THREE.BoxGeometry(width, 0.12, depth),
        roadMaterial
      );
      road.position.set(x, 0.06, z);
      road.receiveShadow = true;
      scene.add(road);
    };
    makeRoad(0, 0, 140, 10);
    makeRoad(-25, 0, 8, 140);
    makeRoad(25, 0, 8, 140);

    const markingMaterial = new THREE.MeshStandardMaterial({ color: "#f6df9b" });
    for (let x = -65; x <= 65; x += 7) {
      const marking = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 0.025, 0.16),
        markingMaterial
      );
      marking.position.set(x, 0.14, 0);
      scene.add(marking);
    }

    // Simple low-poly Indian neighbourhood: buildings, shopfront colours and trees.
    const buildingColors = [
      "#d8b18a", "#e1d0b0", "#b9c4c5", "#d2a49a",
      "#c7c99e", "#c1b0ce", "#d9c6a2"
    ];
    for (let i = 0; i < 44; i += 1) {
      const column = i % 11;
      const row = Math.floor(i / 11);
      const x = column * 12 - 60;
      const z = row * 22 - 33;
      if (Math.abs(x) < 8 || Math.abs(x + 25) < 6 || Math.abs(x - 25) < 6) continue;

      const width = 5 + (i % 3);
      const height = 5 + ((i * 7) % 13);
      const depth = 6;
      const building = new THREE.Mesh(
        new THREE.BoxGeometry(width, height, depth),
        new THREE.MeshStandardMaterial({ color: buildingColors[i % buildingColors.length] })
      );
      building.position.set(x, height / 2, z);
      building.castShadow = true;
      building.receiveShadow = true;
      scene.add(building);

      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.2, 0.3, depth + 0.2),
        new THREE.MeshStandardMaterial({ color: "#777a79" })
      );
      roof.position.set(x, height + 0.15, z);
      scene.add(roof);

      const windowMaterial = new THREE.MeshStandardMaterial({
        color: "#8dc9dc",
        emissive: "#183d4b"
      });
      for (let y = 1.5; y < height - 0.7; y += 2.2) {
        for (let wx = -width / 2 + 1; wx < width / 2 - 0.3; wx += 1.8) {
          const windowMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.65, 0.85, 0.08),
            windowMaterial
          );
          windowMesh.position.set(x + wx, y, z + depth / 2 + 0.05);
          scene.add(windowMesh);
        }
      }
    }

    const treeMaterial = new THREE.MeshStandardMaterial({ color: "#397b48" });
    const trunkMaterial = new THREE.MeshStandardMaterial({ color: "#765137" });
    for (let i = 0; i < 24; i += 1) {
      const x = (i % 8) * 15 - 52;
      const z = Math.floor(i / 8) * 28 - 28;
      if (Math.abs(z) < 7) continue;

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.3, 2, 7),
        trunkMaterial
      );
      trunk.position.set(x, 1, z);
      scene.add(trunk);

      const crown = new THREE.Mesh(
        new THREE.SphereGeometry(1.25, 8, 7),
        treeMaterial
      );
      crown.position.set(x, 2.7, z);
      crown.castShadow = true;
      scene.add(crown);
    }

    // Player avatar
    const player = new THREE.Group();
    const shirt = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.42, 0.8, 4, 8),
      new THREE.MeshStandardMaterial({ color: "#e18b3d" })
    );
    shirt.position.y = 1.0;
    shirt.castShadow = true;
    player.add(shirt);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 16, 12),
      new THREE.MeshStandardMaterial({ color: "#c98d63" })
    );
    head.position.y = 1.82;
    player.add(head);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.275, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: "#29221e" })
    );
    hair.position.y = 1.95;
    player.add(hair);
    scene.add(player);

    const otherPlayers = new Map();

    const keyState = {};
    const onKeyDown = (event) => {
      const key = event.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
        event.preventDefault();
      }
      keyState[key] = true;
    };
    const onKeyUp = (event) => {
      keyState[event.key.toLowerCase()] = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    let playerX = 0;
    let playerZ = 0;
    let cameraAngle = 0;
    let dragging = false;
    let previousPointerX = 0;
    let animationId = 0;
    let frameCount = 0;

    const onPointerDown = (event) => {
      if (event.target.closest && event.target.closest(".ils-controls")) return;
      dragging = true;
      previousPointerX = event.clientX;
    };
    const onPointerMove = (event) => {
      if (!dragging) return;
      cameraAngle += (event.clientX - previousPointerX) * 0.006;
      previousPointerX = event.clientX;
    };
    const onPointerUp = () => {
      dragging = false;
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    const onResize = () => {
      const width = mount.clientWidth || window.innerWidth;
      const height = mount.clientHeight || 500;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    window.addEventListener("resize", onResize);

    const animate = () => {
      animationId = window.requestAnimationFrame(animate);

      const held = heldRef.current;
      const right = keyState.d || keyState.arrowright || held.right;
      const left = keyState.a || keyState.arrowleft || held.left;
      const forward = keyState.w || keyState.arrowup || held.up;
      const backward = keyState.s || keyState.arrowdown || held.down;

      let dx = (right ? 1 : 0) - (left ? 1 : 0);
      let dz = (backward ? 1 : 0) - (forward ? 1 : 0);

      if (dx !== 0 || dz !== 0) {
        const length = Math.hypot(dx, dz);
        dx /= length;
        dz /= length;
        const step = 0.16;
        playerX = THREE.MathUtils.clamp(playerX + dx * step, -64, 64);
        playerZ = THREE.MathUtils.clamp(playerZ + dz * step, -64, 64);
        player.rotation.y = Math.atan2(dx, dz);
      }

      player.position.set(playerX, 0, playerZ);

      const cameraTarget = new THREE.Vector3(
        playerX + Math.sin(cameraAngle) * 17,
        11,
        playerZ + Math.cos(cameraAngle) * 17
      );
      camera.position.lerp(cameraTarget, 0.09);
      camera.lookAt(playerX, 0.9, playerZ);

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
        const stillPresent = (current.players || []).some(
          (other) => other && other.id === id && other.id !== current.myId
        );
        if (!stillPresent) {
          scene.remove(mesh);
          mesh.geometry.dispose();
          mesh.material.dispose();
          otherPlayers.delete(id);
        }
      }

      if (frameCount % 8 === 0 && typeof current.onMove === "function") {
        current.onMove(playerX, playerZ);
      }
      frameCount += 1;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(animationId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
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
        borderRadius: "14px",
        background: "#a8d2e4",
        touchAction: "pan-y"
      }}
    >
      <div
        style={{
          position: "absolute",
          zIndex: 2,
          top: 12,
          left: 12,
          padding: "8px 11px",
          borderRadius: 9,
          color: "white",
          background: "#111827c9",
          fontSize: 12,
          pointerEvents: "none"
        }}
      >
        Hold arrows to walk · Drag the scene to rotate camera
      </div>

      <div
        className="ils-controls"
        aria-label="Player movement controls"
        style={{
          position: "absolute",
          zIndex: 4,
          left: 14,
          bottom: 14,
          display: "grid",
          gridTemplateColumns: "repeat(3, 52px)",
          gridTemplateRows: "repeat(2, 52px)",
          gap: 6,
          touchAction: "none"
        }}
      >
        {controls.map(({ direction, symbol, col, row }) => (
          <button
            key={direction}
            type="button"
            aria-label={`Move ${direction}`}
            onPointerDown={setHeld(direction, true)}
            onPointerUp={setHeld(direction, false)}
            onPointerCancel={setHeld(direction, false)}
            onLostPointerCapture={setHeld(direction, false)}
            onContextMenu={(event) => event.preventDefault()}
            style={{
              gridColumn: col,
              gridRow: row,
              width: 52,
              height: 52,
              border: "1px solid #ffffff80",
              borderRadius: 13,
              background: "#111827dc",
              color: "#ffffff",
              fontSize: 21,
              fontWeight: 700,
              touchAction: "none",
              userSelect: "none",
              WebkitUserSelect: "none"
            }}
          >
            {symbol}
          </button>
        ))}
      </div>
    </div>
  );
}

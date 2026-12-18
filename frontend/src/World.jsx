import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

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
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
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

    const asphaltCanvas = document.createElement("canvas");
    asphaltCanvas.width = 256; asphaltCanvas.height = 256;
    const asphaltCtx = asphaltCanvas.getContext("2d");
    asphaltCtx.fillStyle = "#34383d"; asphaltCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9500; i++) {
      const shade = 35 + Math.floor(Math.random() * 35);
      asphaltCtx.fillStyle = `rgba(${shade},${shade},${shade},${0.12 + Math.random() * 0.2})`;
      const size = Math.random() * 1.6 + 0.35;
      asphaltCtx.fillRect(Math.random() * 256, Math.random() * 256, size, size);
    }
    const asphaltTexture = new THREE.CanvasTexture(asphaltCanvas);
    asphaltTexture.wrapS = asphaltTexture.wrapT = THREE.RepeatWrapping;
    asphaltTexture.repeat.set(9, 2);
    asphaltTexture.colorSpace = THREE.SRGBColorSpace;
    const roadMat = new THREE.MeshStandardMaterial({ map: asphaltTexture, color: "#bfc3c7", roughness: 0.96 });
    const addRoad = (x, z, w, d) => {
      const road = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, d), roadMat);
      road.position.set(x, 0.06, z);
      road.receiveShadow = true;
      scene.add(road);
    };
    addRoad(0, 0, 160, 11);
    addRoad(-28, 0, 9, 160);
    addRoad(28, 0, 9, 160);

    // Raised sidewalks and kerbs on both sides of the main avenue.
    const sidewalkMat = new THREE.MeshStandardMaterial({ color: "#c5c1b4", roughness: 0.92 });
    const curbMat = new THREE.MeshStandardMaterial({ color: "#e4dfd2", roughness: 0.85 });
    for (const side of [-1, 1]) {
      const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(160, 0.22, 2.6), sidewalkMat);
      sidewalk.position.set(0, 0.11, side * 7.0); sidewalk.receiveShadow = true; scene.add(sidewalk);
      const curb = new THREE.Mesh(new THREE.BoxGeometry(160, 0.28, 0.22), curbMat);
      curb.position.set(0, 0.19, side * 5.55); scene.add(curb);
      for (const crossX of [-28, 28]) {
        const sideWalkCross = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 160), sidewalkMat);
        sideWalkCross.position.set(crossX + side * 6.0, 0.11, 0); scene.add(sideWalkCross);
      }
    }

    // Dashed centre line, lane separators and pedestrian crossings.
    const markingMat = new THREE.MeshStandardMaterial({ color: "#f5dfa2", roughness: 0.7 });
    const whiteMarkMat = new THREE.MeshStandardMaterial({ color: "#e9eceb", roughness: 0.8 });
    for (let x = -76; x <= 76; x += 8) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.035, 0.16), markingMat);
      line.position.set(x, 0.145, 0); scene.add(line);
    }
    for (const roadX of [-28, 28]) {
      for (let z = -76; z <= 76; z += 8) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 3.4), markingMat);
        line.position.set(roadX, 0.145, z); scene.add(line);
      }
    }
    for (let stripe = -4; stripe <= 4; stripe++) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 2.2), whiteMarkMat);
      cross.position.set(stripe * 0.82, 0.16, 4.0); scene.add(cross);
    }

    const solidObstacles = [];
    // Actual textured CC0 city building model, instanced around the road grid.
    const cityBuildingURL = "https://cdn.mint.gg/owned-artifacts/45dece1a5ddba598c2d931ff6c5715c9efe5457bd4642381aed5af4e02e15aed";
    const cityBuildingPlacements = [
      [-49, -18], [-12, -18], [12, -18], [49, -18],
      [-49, 18], [-12, 18], [12, 18], [49, 18],
      [-49, 39], [-12, 39], [12, 39], [49, 39]
    ];
    const buildingFallbackGroup = new THREE.Group();
    const buildingColors = ["#d8b18a", "#e1d0b0", "#b9c4c5", "#d2a49a", "#c7c99e", "#c1b0ce"];
    cityBuildingPlacements.forEach(([x0, z0], i) => {
      const w = 9.5;
      const h = 14.5;
      const building = new THREE.Mesh(new THREE.BoxGeometry(w, h, 9), new THREE.MeshStandardMaterial({ color: buildingColors[i % buildingColors.length], roughness: 0.9 }));
      building.position.set(x0, h / 2, z0); building.castShadow = true; building.receiveShadow = true;
      buildingFallbackGroup.add(building);
    });
    scene.add(buildingFallbackGroup);
    cityBuildingPlacements.forEach(([bx, bz]) => solidObstacles.push({ x: bx, z: bz, hx: 5.4, hz: 5.0, type: "building" }));
    const environmentLoader = new GLTFLoader();
    environmentLoader.load(cityBuildingURL, (gltf) => {
      const source = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(source);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const scale = 14.5 / Math.max(size.y, 0.001);
      cityBuildingPlacements.forEach(([bx, bz]) => {
        const instance = source.clone(true);
        instance.scale.setScalar(scale);
        instance.position.set(bx - center.x * scale, -bounds.min.y * scale, bz - center.z * scale);
        instance.traverse((node) => { if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; } });
        scene.add(instance);
      });
      buildingFallbackGroup.visible = false;
    }, undefined, () => { /* Keep procedural fallback if the public asset host is unavailable. */ });

    // Lightweight authored palm model replaces the old faceted ball-canopy trees.
    const treeFallbackGroup = new THREE.Group();
    const treePlacements = [
      [-65, -9], [-45, -9], [-8, -9], [8, -9], [45, -9], [65, -9],
      [-65, 9], [-45, 9], [-8, 9], [8, 9], [45, 9], [65, 9],
      [-35, -55], [-21, -55], [21, -55], [35, -55],
      [-35, 55], [-21, 55], [21, 55], [35, 55]
    ];
    treePlacements.forEach(([tx, tz]) => solidObstacles.push({ x: tx, z: tz, hx: 0.9, hz: 0.9, type: "tree" }));
    for (const [tx, tz] of treePlacements) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.0, 8), new THREE.MeshStandardMaterial({ color: "#79563b" }));
      trunk.position.set(tx, 1.5, tz); treeFallbackGroup.add(trunk);
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 1), new THREE.MeshStandardMaterial({ color: "#477d55" }));
      crown.position.set(tx, 3.4, tz); treeFallbackGroup.add(crown);
    }
    scene.add(treeFallbackGroup);
    environmentLoader.load("https://mint.gg/examples/library-imports/low-poly-tall-palm-tree.glb", (gltf) => {
      const source = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(source);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const scale = 7.0 / Math.max(size.y, 0.001);
      treePlacements.forEach(([tx, tz], index) => {
        const palm = source.clone(true);
        palm.scale.setScalar(scale);
        palm.position.set(tx - center.x * scale, -bounds.min.y * scale, tz - center.z * scale);
        palm.rotation.y = (index % 4) * Math.PI / 2;
        palm.traverse((node) => { if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; } });
        scene.add(palm);
      });
      treeFallbackGroup.visible = false;
    }, undefined, () => { /* Keep procedural fallback if the public asset host is unavailable. */ });

    const lampMat = new THREE.MeshStandardMaterial({ color: "#303b42", metalness: 0.55, roughness: 0.4 });
    for (let zLamp = -60; zLamp <= 60; zLamp += 20) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 5.2, 10), lampMat);
      pole.position.set(6.2, 2.6, zLamp); scene.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.08), lampMat);
      arm.position.set(6.65, 5.1, zLamp); scene.add(arm);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), new THREE.MeshStandardMaterial({ color: "#fff0bd", emissive: "#8b713d", emissiveIntensity: 0.4 }));
      bulb.position.set(7.15, 5.0, zLamp); scene.add(bulb);
    }

    // Detailed stylized human avatar (layered clothing, face, hair and articulated limbs)
    const player = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: "#b97850", roughness: 0.78 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: "#176b75", roughness: 0.82 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: "#26364a", roughness: 0.9 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: "#20242a", roughness: 0.9 });
    const hairMat = new THREE.MeshStandardMaterial({ color: "#17191d", roughness: 1 });
    const makeCapsule = (radius, length, material, position, parent, scale) => {
      const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 5, 10), material);
      mesh.position.set(...position);
      if (scale) mesh.scale.set(...scale);
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const torso = makeCapsule(0.29, 0.55, shirtMat, [0, 1.08, 0], player, [1.08, 1, 0.78]);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.12, 0.18, 12), skinMat);
    neck.position.y = 1.53; player.add(neck);
    const headGroup = new THREE.Group(); headGroup.position.set(0, 1.78, 0.02); player.add(headGroup);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.235, 24, 18), skinMat);
    head.scale.set(0.9, 1.12, 0.92); head.castShadow = true; headGroup.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    hair.position.y = 0.075; hair.scale.set(1.02, 0.95, 1); headGroup.add(hair);
    const eyeMat = new THREE.MeshStandardMaterial({ color: "#17191d" });
    for (const ex of [-0.085, 0.085]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), eyeMat);
      eye.position.set(ex, 0.015, 0.205); headGroup.add(eye);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), skinMat);
    nose.position.set(0, -0.045, 0.22); headGroup.add(nose);
    const armPivots = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.set(side * 0.32, 1.34, 0); player.add(pivot);
      makeCapsule(0.105, 0.42, shirtMat, [0, -0.22, 0], pivot, [1, 1, 1]);
      const elbow = new THREE.Group(); elbow.position.y = -0.43; pivot.add(elbow);
      makeCapsule(0.085, 0.38, skinMat, [0, -0.2, 0], elbow);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), skinMat);
      hand.position.y = -0.43; elbow.add(hand);
      armPivots.push(pivot);
    }
    const legPivots = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group(); pivot.position.set(side * 0.145, 0.73, 0); player.add(pivot);
      makeCapsule(0.13, 0.42, pantsMat, [0, -0.24, 0], pivot);
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), shoeMat);
      shoe.scale.set(0.9, 0.55, 1.45); shoe.position.set(0, -0.52, 0.07); pivot.add(shoe);
      legPivots.push(pivot);
    }
    scene.add(player);

    // Load production-ready GLB assets when supplied in frontend/public/assets/models.
    // The procedural avatar remains as a fallback until those licensed assets are added.
    const gltfLoader = new GLTFLoader();
    let loadedPlayerModel = null;
    let characterMixer = null;
    let idleAction = null;
    let walkAction = null;
    let activeCharacterAction = null;
    gltfLoader.load("https://tevy.dev/models/casual-walker/v1/lod0.glb", (gltf) => {
      loadedPlayerModel = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(loadedPlayerModel);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      // Model is authored at real-world scale; normalize height to 1.78m.
      loadedPlayerModel.scale.setScalar(1.78 / Math.max(size.y, 0.001));
      loadedPlayerModel.position.set(-center.x * loadedPlayerModel.scale.x, -bounds.min.y * loadedPlayerModel.scale.y, -center.z * loadedPlayerModel.scale.z);
      loadedPlayerModel.traverse((node) => {
        if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; }
      });
      player.children.forEach((child) => { child.visible = false; });
      player.add(loadedPlayerModel);
      if (gltf.animations?.length) {
        characterMixer = new THREE.AnimationMixer(loadedPlayerModel);
        const idleClip = gltf.animations.find(a => /idle|stand/i.test(a.name)) || gltf.animations[0];
        const walkClip = gltf.animations.find(a => /walk/i.test(a.name)) || idleClip;
        idleAction = characterMixer.clipAction(idleClip);
        walkAction = characterMixer.clipAction(walkClip);
        activeCharacterAction = idleAction;
        idleAction.play();
      }
    }, undefined, () => { /* Keep the built-in fallback if the external asset host is unavailable. */ });

    // Demo car
    const car = new THREE.Group();
    const carBody = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.MeshStandardMaterial({ color: "#b92f2b", metalness: 0.22, roughness: 0.38 })
    );
    carBody.position.y = 0.78;
    carBody.scale.set(1.12, 0.43, 1.95);
    carBody.castShadow = true;
    car.add(carBody);
    const cabin = new THREE.Mesh(
      new THREE.SphereGeometry(1, 20, 14),
      new THREE.MeshStandardMaterial({ color: "#6fa9bd", metalness: 0.18, roughness: 0.22 })
    );
    cabin.position.set(0, 1.32, -0.12);
    cabin.scale.set(0.78, 0.48, 0.92);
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
    let loadedCarModel = null;
    gltfLoader.load("https://cdn.mint.gg/owned-artifacts/a57a53c4de87116ab6b7ec2f44487389aab9e4ca0216954785c25fc9a18b7333", (gltf) => {
      loadedCarModel = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(loadedCarModel);
      const size = bounds.getSize(new THREE.Vector3());
      const scale = 4.05 / Math.max(size.z, size.x, 0.001);
      loadedCarModel.scale.setScalar(scale);
      const scaledBounds = new THREE.Box3().setFromObject(loadedCarModel);
      const center = scaledBounds.getCenter(new THREE.Vector3());
      loadedCarModel.position.set(-center.x, -scaledBounds.min.y, -center.z);
      loadedCarModel.traverse((node) => {
        if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; }
      });
      car.children.forEach((child) => { child.visible = false; });
      car.add(loadedCarModel);
    }, undefined, () => { /* Keep the built-in fallback if the external asset host is unavailable. */ });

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

    const collidesAt = (nextX, nextZ, radius) => {
      if (nextX < -77 + radius || nextX > 77 - radius || nextZ < -77 + radius || nextZ > 77 - radius) return true;
      for (const obstacle of solidObstacles) {
        const closestX = THREE.MathUtils.clamp(nextX, obstacle.x - obstacle.hx, obstacle.x + obstacle.hx);
        const closestZ = THREE.MathUtils.clamp(nextZ, obstacle.z - obstacle.hz, obstacle.z + obstacle.hz);
        const dx = nextX - closestX;
        const dz = nextZ - closestZ;
        if (dx * dx + dz * dz < radius * radius) return true;
      }
      return false;
    };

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
        const nextCarX = car.position.x + Math.sin(heading) * carSpeed * dt * 60;
        const nextCarZ = car.position.z + Math.cos(heading) * carSpeed * dt * 60;
        if (!collidesAt(nextCarX, nextCarZ, 2.05)) {
          car.position.x = nextCarX;
          car.position.z = nextCarZ;
        } else {
          carSpeed = 0;
        }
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
          if (walkAction && activeCharacterAction !== walkAction) {
            walkAction.reset().play();
            if (activeCharacterAction) walkAction.crossFadeFrom(activeCharacterAction, 0.22, true);
            activeCharacterAction = walkAction;
          }
          inputX /= Math.max(1, inputLength);
          inputY /= Math.max(1, inputLength);
          // Convert joystick direction into the camera's horizontal frame.
          const worldX = inputX * Math.cos(cameraYaw) + inputY * Math.sin(cameraYaw);
          const worldZ = -inputX * Math.sin(cameraYaw) + inputY * Math.cos(cameraYaw);
          const speed = 5.2 * dt;
          const nextX = x + worldX * speed;
          const nextZ = z + worldZ * speed;
          if (!collidesAt(nextX, z, 0.48)) x = nextX;
          if (!collidesAt(x, nextZ, 0.48)) z = nextZ;
          heading = Math.atan2(worldX, worldZ);
          player.rotation.y = heading;
          const stride = Math.sin(performance.now() * 0.012) * Math.min(0.62, inputLength);
          legPivots[0].rotation.x = stride;
          legPivots[1].rotation.x = -stride;
          armPivots[0].rotation.x = -stride * 0.72;
          armPivots[1].rotation.x = stride * 0.72;
        } else {
          if (idleAction && activeCharacterAction !== idleAction) {
            idleAction.reset().play();
            if (activeCharacterAction) idleAction.crossFadeFrom(activeCharacterAction, 0.22, true);
            activeCharacterAction = idleAction;
          }
          legPivots.forEach(pivot => pivot.rotation.x *= 0.78);
          armPivots.forEach(pivot => pivot.rotation.x *= 0.78);
        }
        if (characterMixer) characterMixer.update(dt);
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
        position: "absolute", zIndex: 3, left: "50%", bottom: 14,
        transform: "translateX(-50%)", padding: "7px 11px",
        borderRadius: 10, background: "#101923b8", color: "#e5edf2",
        fontSize: 10, whiteSpace: "nowrap", pointerEvents: "none",
        maxWidth: "calc(100% - 190px)", overflow: "hidden", textOverflow: "ellipsis"
      }}>
        Drag to look · Release joystick to stop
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

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { applyMove } from '../algorithms/cubeMoves';
import {
  ANIMATION_DURATION_MS,
  AnimationSpeed,
  COLOR_META,
  CubeColor,
  CubeState,
  FaceId,
  MoveNotation,
} from '../utils/constants';
import { invertMove } from '../utils/helpers';

export interface QueuedMove {
  id: number;
  move: MoveNotation;
  reverse?: boolean;
}

interface Cube3DProps {
  cubeState: (CubeColor | null)[];
  queuedMove?: QueuedMove | null;
  onMoveAnimationEnd?: (moveId: number) => void;
  onStickerClick?: (faceletIndex: number) => void;
  cameraViewPreset?: { id: number; face: FaceId | 'iso' } | null;
  cameraPresetDurationMs?: number;
  animationSpeed?: AnimationSpeed;
  autoRotate?: boolean;
  highlightFace?: FaceId | null;
  theme?: 'dark' | 'light';
  className?: string;
}

interface CubieRecord {
  group: THREE.Group;
  ix: number;
  iy: number;
  iz: number;
  stickers: Partial<Record<FaceId, THREE.Mesh>>;
}

function getFaceletIndexForCubie(face: FaceId, ix: number, iy: number, iz: number): number {
  switch (face) {
    case 'U':
      return (iz + 1) * 3 + (ix + 1); // 0..8
    case 'R':
      return 9 + (1 - iy) * 3 + (1 - iz); // 9..17
    case 'F':
      return 18 + (1 - iy) * 3 + (ix + 1); // 18..26
    case 'D':
      return 27 + (1 - iz) * 3 + (ix + 1); // 27..35
    case 'L':
      return 36 + (1 - iy) * 3 + (iz + 1); // 36..44
    case 'B':
      return 45 + (1 - iy) * 3 + (1 - ix); // 45..53
  }
}

function createRoundedStickerGeometry(size: number, radius: number, depth: number): THREE.ExtrudeGeometry {
  const half = size / 2;
  const r = Math.min(radius, half * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-half + r, -half);
  shape.lineTo(half - r, -half);
  shape.quadraticCurveTo(half, -half, half, -half + r);
  shape.lineTo(half, half - r);
  shape.quadraticCurveTo(half, half, half - r, half);
  shape.lineTo(-half + r, half);
  shape.quadraticCurveTo(-half, half, -half, half - r);
  shape.lineTo(-half, -half + r);
  shape.quadraticCurveTo(-half, -half, -half + r, -half);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.center();
  return geo;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 124);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getMoveAxisAndAngle(move: MoveNotation, reverse = false): {
  axis: 'x' | 'y' | 'z';
  layerCoord: number;
  angle: number;
} {
  const face = move[0] as FaceId;
  const suffix = move.slice(1);
  let baseAngle = -Math.PI / 2;
  let axis: 'x' | 'y' | 'z' = 'y';
  let layerCoord = 1;

  switch (face) {
    case 'U':
      axis = 'y';
      layerCoord = 1;
      baseAngle = -Math.PI / 2;
      break;
    case 'D':
      axis = 'y';
      layerCoord = -1;
      baseAngle = Math.PI / 2;
      break;
    case 'R':
      axis = 'x';
      layerCoord = 1;
      baseAngle = -Math.PI / 2;
      break;
    case 'L':
      axis = 'x';
      layerCoord = -1;
      baseAngle = Math.PI / 2;
      break;
    case 'F':
      axis = 'z';
      layerCoord = 1;
      baseAngle = -Math.PI / 2;
      break;
    case 'B':
      axis = 'z';
      layerCoord = -1;
      baseAngle = Math.PI / 2;
      break;
  }

  let angle = baseAngle;
  if (suffix === "'") angle = -baseAngle;
  else if (suffix === '2') angle = baseAngle * 2;
  if (reverse) angle = -angle;

  return { axis, layerCoord, angle };
}

export function Cube3D({
  cubeState,
  queuedMove,
  onMoveAnimationEnd,
  onStickerClick,
  cameraViewPreset,
  cameraPresetDurationMs = 750,
  animationSpeed = 'normal',
  autoRotate = false,
  highlightFace = null,
  theme = 'dark',
  className = '',
}: Cube3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cubeStateRef = useRef<(CubeColor | null)[]>(cubeState);
  const animSpeedRef = useRef<AnimationSpeed>(animationSpeed);
  const cameraPresetDurationRef = useRef<number>(cameraPresetDurationMs);
  const autoRotateRef = useRef<boolean>(autoRotate);
  const highlightFaceRef = useRef<FaceId | null>(highlightFace);
  const onMoveEndRef = useRef(onMoveAnimationEnd);
  const onStickerClickRef = useRef(onStickerClick);
  const lastQueuedMoveIdRef = useRef<number | null>(queuedMove?.id ?? null);

  cubeStateRef.current = cubeState;
  animSpeedRef.current = animationSpeed;
  cameraPresetDurationRef.current = cameraPresetDurationMs;
  autoRotateRef.current = autoRotate;
  highlightFaceRef.current = highlightFace;
  onMoveEndRef.current = onMoveAnimationEnd;
  onStickerClickRef.current = onStickerClick;

  const sceneApiRef = useRef<{
    setDirectState: (state: (CubeColor | null)[]) => void;
    triggerMove: (qm: QueuedMove) => void;
    updateAutoRotate: (enabled: boolean) => void;
    updateTheme: (t: 'dark' | 'light') => void;
    updateHighlight: (face: FaceId | null) => void;
    setCameraPreset: (face: FaceId | 'iso') => void;
    resetView: () => void;
  } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 360;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(4.5, 3.6, 5.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(canvas);

    // Studio environment reflection
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // 3-point lighting rig
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    keyLight.position.set(6, 9, 7);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.camera.left = -3.5;
    keyLight.shadow.camera.right = 3.5;
    keyLight.shadow.camera.top = 3.5;
    keyLight.shadow.camera.bottom = -3.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x818cf8, 0.85);
    rimLight.position.set(-6, -3, -6);
    scene.add(rimLight);

    // Contact shadow plane directly beneath the cube
    const shadowTex = createContactShadowTexture();
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: theme === 'dark' ? 0.55 : 0.35,
    });
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -2.15;
    scene.add(shadowPlane);

    // Controls
    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 4.4;
    controls.maxDistance = 12;
    controls.autoRotate = !isSoftwareGl && autoRotateRef.current;
    controls.autoRotateSpeed = 1.6;
    controls.target.set(0, 0, 0);

    // Build Composite 3D Rubik's Cube
    const cubeRoot = new THREE.Group();
    scene.add(cubeRoot);

    const pivotGroup = new THREE.Group();
    cubeRoot.add(pivotGroup);

    // Core mechanism sphere & axles
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x090b10,
      roughness: 0.7,
      metalness: 0.2,
    });
    const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.92, 20, 20), coreMat);
    cubeRoot.add(coreMesh);

    const cubieSpacing = 0.995;
    const bodyGeo = new RoundedBoxGeometry(0.955, 0.955, 0.955, 3, 0.085);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x111318,
      roughness: 0.56,
      metalness: 0.06,
    });

    const stickerGeo = createRoundedStickerGeometry(0.79, 0.09, 0.024);

    const blankStickerMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.65,
      metalness: 0.05,
    });

    // Pool of sticker materials per CubeColor for crisp clearcoat sheen
    const stickerMaterials: Record<CubeColor, THREE.MeshPhysicalMaterial> = {
      W: new THREE.MeshPhysicalMaterial({ color: COLOR_META.W.threeHex, roughness: 0.16, metalness: 0.02, clearcoat: 0.85, clearcoatRoughness: 0.08 }),
      Y: new THREE.MeshPhysicalMaterial({ color: COLOR_META.Y.threeHex, roughness: 0.16, metalness: 0.02, clearcoat: 0.85, clearcoatRoughness: 0.08 }),
      G: new THREE.MeshPhysicalMaterial({ color: COLOR_META.G.threeHex, roughness: 0.16, metalness: 0.02, clearcoat: 0.85, clearcoatRoughness: 0.08 }),
      B: new THREE.MeshPhysicalMaterial({ color: COLOR_META.B.threeHex, roughness: 0.16, metalness: 0.02, clearcoat: 0.85, clearcoatRoughness: 0.08 }),
      R: new THREE.MeshPhysicalMaterial({ color: COLOR_META.R.threeHex, roughness: 0.16, metalness: 0.02, clearcoat: 0.85, clearcoatRoughness: 0.08 }),
      O: new THREE.MeshPhysicalMaterial({ color: COLOR_META.O.threeHex, roughness: 0.16, metalness: 0.02, clearcoat: 0.85, clearcoatRoughness: 0.08 }),
    };

    const cubies: CubieRecord[] = [];
    const stickerMeshes: THREE.Mesh[] = [];
    const stickerOffset = 0.482;

    for (let ix = -1; ix <= 1; ix++) {
      for (let iy = -1; iy <= 1; iy++) {
        for (let iz = -1; iz <= 1; iz++) {
          if (ix === 0 && iy === 0 && iz === 0) continue;

          const group = new THREE.Group();
          group.position.set(ix * cubieSpacing, iy * cubieSpacing, iz * cubieSpacing);

          const body = new THREE.Mesh(bodyGeo, bodyMat);
          body.castShadow = !isSoftwareGl;
          body.receiveShadow = !isSoftwareGl;
          group.add(body);

          const stickers: Partial<Record<FaceId, THREE.Mesh>> = {};

          const addSticker = (face: FaceId, pos: [number, number, number], rot: [number, number, number]) => {
            const mesh = new THREE.Mesh(stickerGeo, stickerMaterials.W);
            mesh.position.set(pos[0], pos[1], pos[2]);
            mesh.rotation.set(rot[0], rot[1], rot[2]);
            mesh.userData.faceletIndex = getFaceletIndexForCubie(face, ix, iy, iz);
            group.add(mesh);
            stickers[face] = mesh;
            stickerMeshes.push(mesh);
          };

          if (iy === 1) addSticker('U', [0, stickerOffset, 0], [-Math.PI / 2, 0, 0]);
          if (iy === -1) addSticker('D', [0, -stickerOffset, 0], [Math.PI / 2, 0, 0]);
          if (ix === 1) addSticker('R', [stickerOffset, 0, 0], [0, Math.PI / 2, 0]);
          if (ix === -1) addSticker('L', [-stickerOffset, 0, 0], [0, -Math.PI / 2, 0]);
          if (iz === 1) addSticker('F', [0, 0, stickerOffset], [0, 0, 0]);
          if (iz === -1) addSticker('B', [0, 0, -stickerOffset], [0, Math.PI, 0]);

          cubeRoot.add(group);
          cubies.push({ group, ix, iy, iz, stickers });
        }
      }
    }

    // Highlight ring for active step face
    const highlightGeo = new THREE.RingGeometry(1.52, 1.62, 48);
    const highlightMat = new THREE.MeshBasicMaterial({
      color: 0x6366f1,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    });
    const highlightRing = new THREE.Mesh(highlightGeo, highlightMat);
    highlightRing.visible = false;
    cubeRoot.add(highlightRing);

    let visualState: (CubeColor | null)[] = [...cubeStateRef.current];

    const paintFromState = (state: (CubeColor | null)[]) => {
      visualState = [...state];
      for (const c of cubies) {
        c.group.position.set(c.ix * cubieSpacing, c.iy * cubieSpacing, c.iz * cubieSpacing);
        c.group.rotation.set(0, 0, 0);
        (['U', 'R', 'F', 'D', 'L', 'B'] as FaceId[]).forEach((face) => {
          const stickerMesh = c.stickers[face];
          if (!stickerMesh) return;
          const idx = getFaceletIndexForCubie(face, c.ix, c.iy, c.iz);
          const color = state[idx];
          stickerMesh.material = color ? stickerMaterials[color] : blankStickerMat;
        });
      }
    };

    const updateHighlight = (face: FaceId | null) => {
      if (!face) {
        highlightRing.visible = false;
        return;
      }
      highlightRing.visible = true;
      const dist = 1.52;
      highlightRing.rotation.set(0, 0, 0);
      switch (face) {
        case 'U':
          highlightRing.position.set(0, dist, 0);
          highlightRing.rotation.x = Math.PI / 2;
          break;
        case 'D':
          highlightRing.position.set(0, -dist, 0);
          highlightRing.rotation.x = Math.PI / 2;
          break;
        case 'R':
          highlightRing.position.set(dist, 0, 0);
          highlightRing.rotation.y = Math.PI / 2;
          break;
        case 'L':
          highlightRing.position.set(-dist, 0, 0);
          highlightRing.rotation.y = Math.PI / 2;
          break;
        case 'F':
          highlightRing.position.set(0, 0, dist);
          break;
        case 'B':
          highlightRing.position.set(0, 0, -dist);
          break;
      }
    };

    paintFromState(cubeStateRef.current);
    updateHighlight(highlightFaceRef.current);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Active animation & camera transition state
    let activeAnim: {
      id: number;
      move: MoveNotation;
      axis: 'x' | 'y' | 'z';
      targetAngle: number;
      startTime: number;
      duration: number;
      sliceCubies: CubieRecord[];
    } | null = null;

    let cameraOrbitAnim: {
      startDir: THREE.Vector3;
      rotQuat: THREE.Quaternion;
      startRadius: number;
      endRadius: number;
      endPos: THREE.Vector3;
      startTime: number;
      duration: number;
    } | null = null;
    const identityQuat = new THREE.Quaternion();
    const tempQuat = new THREE.Quaternion();
    const tempVec = new THREE.Vector3();

    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let contextLost = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const finalizeActiveAnim = () => {
      if (!activeAnim) return;
      const finishedId = activeAnim.id;
      const appliedMove = activeAnim.move;
      for (const c of activeAnim.sliceCubies) {
        pivotGroup.remove(c.group);
        cubeRoot.add(c.group);
      }
      pivotGroup.rotation.set(0, 0, 0);
      activeAnim = null;
      const filled = visualState.map((c) => c ?? 'W') as CubeState;
      const nextVisual = applyMove(filled, appliedMove);
      paintFromState(nextVisual);
      onMoveEndRef.current?.(finishedId);
    };

    const requestRender = () => {
      if (disposed || contextLost) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed || contextLost) {
          renderBusy = false;
          return;
        }
        renderDirty = false;
        const now = performance.now();

        let needsMoreFrames = false;

        if (activeAnim) {
          const elapsed = now - activeAnim.startTime;
          const t = Math.min(1, elapsed / activeAnim.duration);
          const eased = 1 - Math.pow(1 - t, 3);
          pivotGroup.rotation[activeAnim.axis] = activeAnim.targetAngle * eased;
          if (t >= 1) {
            finalizeActiveAnim();
          } else {
            needsMoreFrames = true;
          }
        }

        if (cameraOrbitAnim) {
          const elapsed = now - cameraOrbitAnim.startTime;
          const t = Math.min(1, elapsed / cameraOrbitAnim.duration);
          // Smooth ease-in-out cubic so camera starts gently, glides around, and settles softly
          const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
          if (t >= 1) {
            camera.position.copy(cameraOrbitAnim.endPos);
            cameraOrbitAnim = null;
          } else {
            tempQuat.copy(identityQuat).slerp(cameraOrbitAnim.rotQuat, eased);
            tempVec.copy(cameraOrbitAnim.startDir).applyQuaternion(tempQuat);
            const radius = THREE.MathUtils.lerp(
              cameraOrbitAnim.startRadius,
              cameraOrbitAnim.endRadius,
              eased
            );
            camera.position.copy(tempVec.multiplyScalar(radius));
            needsMoreFrames = true;
          }
        }

        if (controls.autoRotate && !isSoftwareGl) {
          needsMoreFrames = true;
        }
        const changed = controls.update();
        if (changed && !isSoftwareGl && controls.enableDamping) {
          needsMoreFrames = true;
        }

        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMoreFrames) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const triggerMove = (qm: QueuedMove) => {
      if (activeAnim) {
        finalizeActiveAnim();
      }
      const { axis, layerCoord, angle } = getMoveAxisAndAngle(qm.move, qm.reverse);
      const effectiveMove = qm.reverse ? invertMove(qm.move) : qm.move;
      const sliceCubies = cubies.filter((c) => {
        if (axis === 'x') return c.ix === layerCoord;
        if (axis === 'y') return c.iy === layerCoord;
        return c.iz === layerCoord;
      });
      pivotGroup.rotation.set(0, 0, 0);
      for (const c of sliceCubies) {
        cubeRoot.remove(c.group);
        pivotGroup.add(c.group);
      }
      activeAnim = {
        id: qm.id,
        move: effectiveMove,
        axis,
        targetAngle: angle,
        startTime: performance.now(),
        duration: ANIMATION_DURATION_MS[animSpeedRef.current],
        sliceCubies,
      };
      requestRender();
    };

    const PRESET_POSITIONS: Record<FaceId | 'iso', [number, number, number]> = {
      iso: [4.5, 3.6, 5.2],
      F: [1.8, 1.5, 6.7],
      R: [6.7, 1.5, 1.8],
      B: [-1.8, 1.5, -6.7],
      L: [-6.7, 1.5, 1.8],
      U: [1.3, 6.8, 2.2],
      D: [1.3, -6.8, 2.2],
    };

    sceneApiRef.current = {
      setDirectState: (st) => {
        if (activeAnim) {
          for (const c of activeAnim.sliceCubies) {
            pivotGroup.remove(c.group);
            cubeRoot.add(c.group);
          }
          pivotGroup.rotation.set(0, 0, 0);
          activeAnim = null;
        }
        paintFromState(st);
        requestRender();
      },
      triggerMove,
      updateAutoRotate: (enabled) => {
        controls.autoRotate = !isSoftwareGl && enabled;
        requestRender();
      },
      updateTheme: (t) => {
        shadowPlaneMat.opacity = t === 'dark' ? 0.55 : 0.35;
        requestRender();
      },
      updateHighlight: (face) => {
        updateHighlight(face);
        requestRender();
      },
      setCameraPreset: (face) => {
        const coords = PRESET_POSITIONS[face];
        const endPos = new THREE.Vector3(coords[0], coords[1], coords[2]);
        const startPos = camera.position.clone();
        const startRadius = startPos.length() || 7;
        const endRadius = endPos.length() || 7;
        const startDir = startPos.clone().normalize();
        const endDir = endPos.clone().normalize();

        if (startDir.distanceTo(endDir) < 0.01 && Math.abs(startRadius - endRadius) < 0.02) {
          cameraOrbitAnim = null;
          camera.position.copy(endPos);
          requestRender();
          return;
        }

        const rotQuat = new THREE.Quaternion();
        if (startDir.dot(endDir) < -0.999) {
          rotQuat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
        } else {
          rotQuat.setFromUnitVectors(startDir, endDir);
        }

        cameraOrbitAnim = {
          startDir,
          rotQuat,
          startRadius,
          endRadius,
          endPos,
          startTime: performance.now(),
          duration: Math.max(250, cameraPresetDurationRef.current),
        };
        requestRender();
      },
      resetView: () => {
        cameraOrbitAnim = null;
        camera.position.set(4.5, 3.6, 5.2);
        controls.target.set(0, 0, 0);
        controls.update();
        requestRender();
      },
    };

    const onControlStart = () => {
      cameraOrbitAnim = null;
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', requestRender);

    // Raycaster for direct 3D sticker painting
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let lastHoverCheck = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!onStickerClickRef.current || activeAnim) return;
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 7) return; // Dragged to orbit, not a tap

      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(stickerMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.faceletIndex;
        if (typeof idx === 'number') {
          onStickerClickRef.current(idx);
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!onStickerClickRef.current) {
        if (canvas.style.cursor !== 'grab') canvas.style.cursor = 'grab';
        return;
      }
      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;

      const rect = canvas.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(stickerMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.faceletIndex;
        canvas.style.cursor = typeof idx === 'number' && idx % 9 !== 4 ? 'pointer' : 'grab';
      } else {
        canvas.style.cursor = 'grab';
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointermove', onPointerMove);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
      requestRender();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
          requestRender();
        }
      }
    });
    resizeObserver.observe(container);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      bodyGeo.dispose();
      bodyMat.dispose();
      stickerGeo.dispose();
      blankStickerMat.dispose();
      Object.values(stickerMaterials).forEach((m) => m.dispose());
      coreMesh.geometry.dispose();
      coreMat.dispose();
      highlightGeo.dispose();
      highlightMat.dispose();
      shadowPlane.geometry.dispose();
      shadowPlaneMat.dispose();
      shadowTex.dispose();
      envTex.dispose();
      renderer.dispose();
      sceneApiRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (queuedMove && queuedMove.id !== lastQueuedMoveIdRef.current) {
      lastQueuedMoveIdRef.current = queuedMove.id;
      sceneApiRef.current?.triggerMove(queuedMove);
    } else {
      sceneApiRef.current?.setDirectState(cubeState);
    }
  }, [cubeState, queuedMove]);

  useEffect(() => {
    sceneApiRef.current?.updateAutoRotate(autoRotate);
  }, [autoRotate]);

  useEffect(() => {
    sceneApiRef.current?.updateTheme(theme);
  }, [theme]);

  useEffect(() => {
    sceneApiRef.current?.updateHighlight(highlightFace);
  }, [highlightFace]);

  useEffect(() => {
    if (cameraViewPreset) {
      sceneApiRef.current?.setCameraPreset(cameraViewPreset.face);
    }
  }, [cameraViewPreset]);

  return (
    <div className={`relative w-full h-full select-none ${className}`}>
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}

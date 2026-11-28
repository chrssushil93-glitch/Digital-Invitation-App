"use client";
import { useEffect, useRef, useState } from "react";
import { preload } from "react-dom";

type Phase = "loading" | "closed" | "opening" | "revealed" | "done" | "skip";

/** The carved pooja door and its little room, exported from source-assets/models/PoojaDoor.blend. */
const MODEL_URL = "/models/pooja-door/PoojaDoor.glb";

// Timing, in seconds after the tap.
const SWING = 2; // the leaves open over the Blender file's 60 frames at 30 fps
const PUSH_AT = 1.1; // the camera starts moving in while the leaves are still swinging
const PUSH = 2.2;
const REVEAL_AT = 0.6; // share of the camera move after which the invitation fades in
const OPEN = (80 * Math.PI) / 180; // each leaf swings 80° inward, as in the file

// The file's front camera (Cam_Front_9x16): a 50 mm lens with the 36 mm sensor across the long side.
const FOV = 39.6;
const FROM = { pos: [0, 1.22, 4.55], look: [0, 1.22, 0] };
const TO = { pos: [0.03, 1.05, -0.2], look: [0.05, 0.92, -1.5] }; // over the threshold, towards the diya
const KEEP_HALF_WIDTH = 0.92; // metres either side of the door kept in view on screens narrower than 9:16

// Light strengths inside the room (three.js physical units), set by eye against the file's Cycles renders.
const ROOM = 1;
const DIYA = 1.4;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => t * t * (3 - 2 * t); // Blender's default ease between two keyframes
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mix = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * k) as [number, number, number];

/**
 * Shows the carved pooja door. A tap (or a short wait) swings both leaves inward, warm light and the
 * diya appear in the room behind, the camera moves through the doorway, and the invitation is revealed.
 * Without WebGL, or when the visitor prefers reduced motion, the invitation is shown straight away.
 */
export default function DoorReveal({
  children,
  hint,
  replayLabel,
  autoOpenMs = 3500,
}: {
  children: React.ReactNode;
  hint: string;
  replayLabel?: string;
  autoOpenMs?: number;
}) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [runKey, setRunKey] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const openRef = useRef<() => void>(() => {});
  // Start downloading the model with the page, before the 3D code has loaded.
  preload(MODEL_URL, { as: "fetch", crossOrigin: "anonymous" });

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("skip");
      return;
    }
    setPhase("loading");
    let disposed = false;
    let teardown = () => {};
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => {
      timers.push(window.setTimeout(fn, ms));
    };
    const download = fetch(MODEL_URL).then((r) => {
      if (!r.ok) throw new Error(`door model: HTTP ${r.status}`);
      return r.arrayBuffer();
    });
    download.catch(() => {}); // reported below; this only stops an "unhandled rejection" if we leave early

    (async () => {
      try {
        const THREE = await import("three");
        const [{ GLTFLoader }, { RoomEnvironment }, { MeshoptDecoder }] = await Promise.all([
          import("three/examples/jsm/loaders/GLTFLoader.js"),
          import("three/examples/jsm/environments/RoomEnvironment.js"),
          import("three/examples/jsm/libs/meshopt_decoder.module.js"),
        ]);
        const canvas = canvasRef.current;
        const stage = stageRef.current;
        if (disposed || !canvas || !stage) return;

        const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        // Neutral keeps the warm colours of the wood and the room's glow (AgX washed the room out to cream).
        renderer.toneMapping = THREE.NeutralToneMapping;
        renderer.toneMappingExposure = 0.68;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x0b0705);
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
        scene.environment = envTarget.texture; // reflections in the brass and the marble
        scene.environmentIntensity = 0.2;

        // Lights after the file's render set: a soft warm key from the upper left, a weak fill from the
        // right, a light grazing the carvings from above, and inside the room a warm ceiling light and the diya.
        // Only the key casts shadows: the wall keeps it out of the room, so the room glows with its own warm light.
        const sky = new THREE.HemisphereLight(0xf0f0ff, 0x5a4a3c, 0.3);
        const key = new THREE.DirectionalLight(0xfff3e3, 2.3);
        key.position.set(-1.6, 3.1, 3);
        key.target.position.set(0, 1.1, 0);
        key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
        Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 2.6, bottom: -2.6, near: 0.5, far: 12 });
        key.shadow.bias = -0.0005;
        key.shadow.normalBias = 0.02;
        key.shadow.radius = 4;
        const fill = new THREE.DirectionalLight(0xffecd6, 0.35);
        fill.position.set(2.2, 1.4, 2.8);
        fill.target.position.set(0, 1.1, 0);
        const graze = new THREE.SpotLight(0xffd7a3, 5, 0, 0.5, 1, 2);
        graze.position.set(0, 3, 0.9);
        graze.target.position.set(0, 0.9, 0.35);
        const room = new THREE.PointLight(0xff7a2e, 0, 3.3, 2);
        room.position.set(0, 2.55, -1.4);
        const diya = new THREE.PointLight(0xff8a2e, 0, 2.3, 2);
        diya.position.set(0.05, 0.96, -1.5);
        scene.add(sky, key, key.target, fill, fill.target, graze, graze.target, room, diya);

        // The diya's flame: a small additive glow that flickers.
        const flameCanvas = document.createElement("canvas");
        flameCanvas.width = flameCanvas.height = 128;
        const fctx = flameCanvas.getContext("2d");
        if (fctx) {
          const grd = fctx.createRadialGradient(64, 64, 2, 64, 64, 64);
          grd.addColorStop(0, "rgba(255,250,228,1)");
          grd.addColorStop(0.25, "rgba(255,204,112,0.9)");
          grd.addColorStop(0.6, "rgba(255,132,40,0.25)");
          grd.addColorStop(1, "rgba(255,110,30,0)");
          fctx.fillStyle = grd;
          fctx.fillRect(0, 0, 128, 128);
        }
        const flameTex = new THREE.CanvasTexture(flameCanvas);
        flameTex.colorSpace = THREE.SRGBColorSpace;
        const glow = (opacity: number) =>
          new THREE.SpriteMaterial({
            map: flameTex,
            transparent: true,
            opacity,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            toneMapped: false,
          });
        const flame = new THREE.Sprite(glow(1));
        flame.position.set(0.05, 0.935, -1.5);
        const halo = new THREE.Sprite(glow(0.28));
        halo.position.copy(flame.position);
        halo.scale.setScalar(0.34);
        scene.add(flame, halo);

        const camera = new THREE.PerspectiveCamera(FOV, 9 / 16, 0.05, 40);
        const look = new THREE.Vector3();
        const place = (k: number) => {
          camera.position.set(...mix(FROM.pos, TO.pos, k));
          look.set(...mix(FROM.look, TO.look, k));
          camera.lookAt(look);
        };
        place(0);
        const fit = () => {
          const w = Math.max(1, stage.clientWidth);
          const h = Math.max(1, stage.clientHeight);
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          const need = (2 * Math.atan(KEEP_HALF_WIDTH / (FROM.pos[2] * camera.aspect)) * 180) / Math.PI;
          camera.fov = Math.max(FOV, need);
          camera.updateProjectionMatrix();
        };
        fit();
        const ro = new ResizeObserver(fit);
        ro.observe(stage);

        let torn = false;
        teardown = () => {
          if (torn) return;
          torn = true;
          renderer.setAnimationLoop(null);
          ro.disconnect();
          scene.traverse((o) => {
            const m = o as import("three").Mesh;
            if (m.geometry) m.geometry.dispose();
            const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
            mats.forEach((mat) => {
              Object.values(mat).forEach((v) => {
                if (v instanceof THREE.Texture) v.dispose();
              });
              mat.dispose();
            });
          });
          envTarget.dispose();
          pmrem.dispose();
          renderer.dispose();
          renderer.forceContextLoss();
        };

        const loader = new GLTFLoader();
        loader.setMeshoptDecoder(MeshoptDecoder);
        const data = await Promise.race([
          download,
          new Promise<never>((_, reject) => later(() => reject(new Error("door model timed out")), 15000)),
        ]);
        const gltf = await loader.parseAsync(data, "/models/pooja-door/");
        if (disposed) {
          teardown();
          return;
        }
        gltf.scene.traverse((o) => {
          o.castShadow = true;
          o.receiveShadow = true;
        });
        scene.add(gltf.scene);
        // Door_Left and Door_Right have their origin on the hinge, so turning them about Y swings them.
        const leaves = [
          { node: gltf.scene.getObjectByName("Door_Left"), dir: 1 },
          { node: gltf.scene.getObjectByName("Door_Right"), dir: -1 },
        ].flatMap(({ node, dir }) => (node ? [{ node, dir, base: node.rotation.y }] : []));

        const clock = new THREE.Clock();
        let openedAt = -1;
        let revealed = false;
        const open = () => {
          window.dispatchEvent(new Event("nm-open"));
          if (openedAt >= 0 || disposed) return;
          openedAt = clock.getElapsedTime();
          setPhase("opening");
        };
        openRef.current = open;

        renderer.setAnimationLoop(() => {
          const now = clock.getElapsedTime();
          const t = openedAt < 0 ? 0 : now - openedAt;
          const swing = smooth(clamp01(t / SWING));
          for (const l of leaves) l.node.rotation.y = l.base + l.dir * OPEN * swing;

          const lit = clamp01(t / (SWING * 0.7)); // the room brightens as the leaves part
          const flicker = 1 + 0.07 * Math.sin(now * 12.7) + 0.05 * Math.sin(now * 7.9 + 1.3) + 0.03 * Math.sin(now * 21.3 + 0.4);
          room.intensity = ROOM * (0.2 + 0.8 * lit);
          diya.intensity = DIYA * flicker * (0.5 + 0.5 * lit);
          flame.scale.set(0.04, 0.075 * flicker, 1);

          const push = inOut(clamp01((t - PUSH_AT) / PUSH));
          place(push);
          if (!revealed && openedAt >= 0 && push >= REVEAL_AT) {
            revealed = true;
            setPhase("revealed");
            later(() => {
              setPhase("done");
              teardown();
            }, 1200);
          }
          renderer.render(scene, camera);
        });

        setPhase("closed");
        later(open, autoOpenMs);
      } catch {
        if (!disposed) setPhase("skip");
      }
    })();

    return () => {
      disposed = true;
      timers.forEach((t) => window.clearTimeout(t));
      teardown();
    };
  }, [runKey, autoOpenMs]);

  return (
    <>
      <div className="doorwrap" data-phase={phase}>
        <div
          className="doorstage"
          ref={stageRef}
          role="button"
          tabIndex={phase === "closed" ? 0 : -1}
          aria-label={hint}
          onClick={() => openRef.current()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openRef.current();
            }
          }}
        >
          <canvas key={runKey} ref={canvasRef} aria-hidden="true" />
          {phase === "closed" && <span className="doorhint">{hint}</span>}
          {phase === "loading" && <span className="doorspin" aria-hidden="true" />}
        </div>
        <div className="doorcard">{children}</div>
      </div>
      {phase === "done" && replayLabel && (
        <button
          className="btn ghost small"
          type="button"
          style={{ margin: "1rem auto 0", display: "flex" }}
          onClick={() => setRunKey((k) => k + 1)}
        >
          {replayLabel}
        </button>
      )}
      <noscript>
        <style>{`.doorcard{display:block!important}.doorstage{display:none!important}`}</style>
      </noscript>
    </>
  );
}

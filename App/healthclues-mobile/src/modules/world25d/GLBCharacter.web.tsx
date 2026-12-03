import React, { useEffect, useRef, useState } from 'react';
import { Asset } from 'expo-asset';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// Load rigged Hooded Rogue character
const model = require('../../../assets/world25d/hooded-rogue-rigged.glb');

type Props = {
  moving: boolean;
  facingAngle?: number; // Target rotation angle (radians around Y axis)
  fallback: React.ReactNode;
};

export function GLBCharacter({ moving, facingAngle = 0, fallback }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const movingRef = useRef(moving);
  const facingAngleRef = useRef(facingAngle);
  const [ready, setReady] = useState(false);

  movingRef.current = moving;
  facingAngleRef.current = facingAngle;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(96, 120, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();

    // Soles of boots at Y = 0 map to the bottom line of canvas
    const camera = new THREE.OrthographicCamera(-0.36, 0.36, 0.45, -0.45, 0.01, 20);
    camera.position.set(0, 0.45, 5);
    camera.lookAt(0, 0.45, 0);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x444455, 2.8));
    const key = new THREE.DirectionalLight(0xfff6ea, 3.4);
    key.position.set(2, 4, 3);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x76f2e6, 1.8);
    rim.position.set(-2, 2, -2);
    scene.add(rim);

    let frame = 0;
    let disposed = false;
    let contextLost = false;
    let mixer: THREE.AnimationMixer | undefined;
    let idleAction: THREE.AnimationAction | undefined;
    let walkAction: THREE.AnimationAction | undefined;
    let currentMoving = false;

    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      cancelAnimationFrame(frame);
      setReady(false);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    const modelUri = typeof model === 'number' ? Asset.fromModule(model).uri : model.uri ?? model;
    new GLTFLoader().load(
      modelUri,
      (gltf) => {
        if (disposed || contextLost) return;
        const bounds = new THREE.Box3().setFromObject(gltf.scene);
        const size = bounds.getSize(new THREE.Vector3());
        if (bounds.isEmpty() || size.y <= 0) return;

        const center = bounds.getCenter(new THREE.Vector3());
        const pivot = new THREE.Group();
        const offset = new THREE.Group();
        // Pin soles of boots firmly to Y = 0
        offset.position.set(-center.x, -bounds.min.y, -center.z);
        offset.add(gltf.scene);
        pivot.add(offset);
        // Scale to 0.76 world units height
        pivot.scale.setScalar(0.76 / size.y);
        pivot.rotation.y = facingAngleRef.current;
        scene.add(pivot);

        const animation = new THREE.AnimationMixer(gltf.scene);
        mixer = animation;

        // Standing Idle Clip: lower arms naturally alongside flanks
        const walkClip =
          THREE.AnimationClip.findByName(gltf.animations, 'walk') ||
          THREE.AnimationClip.findByName(gltf.animations, 'run') ||
          gltf.animations[0];

        if (walkClip) {
          const qLeft = [-0.540, 0.291, -0.493, 0.617];
          const qRight = [-0.528, -0.319, 0.492, 0.615];
          const times = [0, 2];
          const idleTracks: THREE.KeyframeTrack[] = [];

          for (const tr of walkClip.tracks) {
            if (tr.name === 'LeftArm.quaternion') {
              idleTracks.push(new THREE.QuaternionKeyframeTrack(tr.name, times, [...qLeft, ...qLeft]));
            } else if (tr.name === 'RightArm.quaternion') {
              idleTracks.push(new THREE.QuaternionKeyframeTrack(tr.name, times, [...qRight, ...qRight]));
            } else if (tr.name.endsWith('.quaternion')) {
              const nodeName = tr.name.split('.')[0];
              const node = gltf.scene.getObjectByName(nodeName);
              if (node) {
                const q = [node.quaternion.x, node.quaternion.y, node.quaternion.z, node.quaternion.w];
                idleTracks.push(new THREE.QuaternionKeyframeTrack(tr.name, times, [...q, ...q]));
              }
            } else if (tr.name.endsWith('.position')) {
              const nodeName = tr.name.split('.')[0];
              const node = gltf.scene.getObjectByName(nodeName);
              if (node) {
                const p = [node.position.x, node.position.y, node.position.z];
                idleTracks.push(new THREE.VectorKeyframeTrack(tr.name, times, [...p, ...p]));
              }
            }
          }

          const completeIdleClip = new THREE.AnimationClip('complete_idle', 2, idleTracks);
          idleAction = animation.clipAction(completeIdleClip);
          idleAction.setLoop(THREE.LoopRepeat, Infinity);
          idleAction.play();

          walkAction = animation.clipAction(walkClip);
          walkAction.setLoop(THREE.LoopRepeat, Infinity);
          walkAction.timeScale = 1.25;
        }

        currentMoving = false;
        const clock = new THREE.Clock();

        const render = () => {
          if (disposed || contextLost) return;
          const delta = clock.getDelta();
          const isMoving = movingRef.current;

          if (isMoving !== currentMoving) {
            currentMoving = isMoving;
            if (isMoving) {
              if (walkAction) {
                walkAction.reset().fadeIn(0.2).play();
              }
              idleAction?.fadeOut(0.2);
            } else {
              if (idleAction) {
                idleAction.reset().fadeIn(0.25).play();
              }
              walkAction?.fadeOut(0.25);
            }
          }

          if (mixer) {
            mixer.update(delta);
          }

          const targetAngle = facingAngleRef.current;
          let diff = (targetAngle - pivot.rotation.y) % (Math.PI * 2);
          if (diff < -Math.PI) diff += Math.PI * 2;
          if (diff > Math.PI) diff -= Math.PI * 2;
          pivot.rotation.y += diff * 0.15;

          renderer.render(scene, camera);
          frame = requestAnimationFrame(render);
        };

        try {
          render();
          setReady(true);
        } catch {
          setReady(false);
        }
      },
      undefined,
      () => {
        if (!disposed) setReady(false);
      }
    );

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      mixer?.stopAllAction();
      renderer.dispose();
      scene.clear();
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        data-testid="character-glb"
        aria-hidden="true"
        style={{
          display: ready ? 'block' : 'none',
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
        }}
      />
      {!ready && fallback}
    </>
  );
}

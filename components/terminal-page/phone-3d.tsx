'use client'

import { Environment, Lightformer, RoundedBox } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import * as THREE from 'three'
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js'

import { Phone } from './phone'

/**
 * Procedural 3D phone for the terminal hero — no model file, no Blender.
 *
 * Body and screen are one object: the chassis is real geometry, and the live
 * React UI is a CSS3DObject parented to the phone group, so it rotates with
 * the body. three's CSS3DRenderer projects that layer with the very camera
 * the body is rendered with, which is what keeps the screen locked onto the
 * glass — there is no second projection to keep in sync.
 *
 * The world is measured in CSS pixels (1 unit = 1 px) because the mockup is
 * authored 310 px wide. At that scale the DOM layer is 1:1, so its text is
 * rasterised at final resolution instead of being scaled down and back up.
 */

const DEG = Math.PI / 180

/** The mockup is authored 310 px wide — that is the screen area, 1:1. */
const DOM_W = 310
const DOM_ASPECT = 2868 / 1320
const DOM_H = DOM_W * DOM_ASPECT

const SCREEN_W = DOM_W
const SCREEN_H = DOM_H
const BEZEL = 7
const BODY_W = SCREEN_W + BEZEL * 2
const BODY_H = SCREEN_H + BEZEL * 2

/**
 * The chassis is deliberately thin: the side rails are what you see when the
 * phone turns, and a deep body turned them into wide slabs. A shallow rail
 * reads as a machined edge instead of a coloured panel.
 */
const BODY_D = BODY_W * 0.07
/** Outer corner radius — the glass corner (46 px) plus the bezel. */
const BODY_RADIUS = 53

/** Long lens (30°) keeps the product shot flat, like the CSS mockup. */
const CAMERA_FOV = 30
const CAMERA_Z = BODY_H / (0.96 * 2 * Math.tan((CAMERA_FOV / 2) * DEG))
/** The glass sits just in front of the ceramic shield. */
const SCREEN_Z = BODY_D / 2 + 1.1

const PITCH_LIMIT = 12
const YAW_LIMIT = 32
const DRAG_PITCH = 0.1
const DRAG_YAW = 0.16
const SWAY = 2.5

type Angle = { pitch: number; yaw: number }

/** Side buttons mirror the CSS mockup positions (21% / 31% / 29% from top). */
const BUTTONS = [
  { x: -1, y: BODY_H * (0.5 - 0.21), h: BODY_W * 0.1 },
  { x: -1, y: BODY_H * (0.5 - 0.31), h: BODY_W * 0.14 },
  { x: 1, y: BODY_H * (0.5 - 0.29), h: BODY_W * 0.17 },
]

const LENSES = [
  [-0.062, 0.062],
  [0.062, 0.062],
  [0, -0.068],
]

function roundedRect(width: number, height: number, radius: number) {
  const w = width / 2
  const h = height / 2
  const r = Math.min(radius, w, h)
  const shape = new THREE.Shape()
  shape.moveTo(-w + r, -h)
  shape.lineTo(w - r, -h)
  shape.quadraticCurveTo(w, -h, w, -h + r)
  shape.lineTo(w, h - r)
  shape.quadraticCurveTo(w, h, w - r, h)
  shape.lineTo(-w + r, h)
  shape.quadraticCurveTo(-w, h, -w, h - r)
  shape.lineTo(-w, -h + r)
  shape.quadraticCurveTo(-w, -h, -w + r, -h)
  return shape
}

/**
 * A slab with rounded corners in XY and a small chamfer in Z — the profile of
 * a real phone. drei's RoundedBox cannot do this: its radius is bounded by
 * half the depth, so a 53 px corner radius would need a 106 px-thick body.
 */
function slab(width: number, height: number, radius: number, depth: number, bevel: number) {
  const geometry = new THREE.ExtrudeGeometry(roundedRect(width, height, radius), {
    depth: Math.max(depth - bevel * 2, 0.001),
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 24,
  })
  geometry.center()
  geometry.computeVertexNormals()
  return geometry
}

function CameraModule() {
  const bump = useMemo(
    () => slab(BODY_W * 0.36, BODY_W * 0.36, BODY_W * 0.1, BODY_W * 0.02, BODY_W * 0.006),
    [],
  )

  return (
    <group
      position={[
        -BODY_W * 0.22,
        BODY_H / 2 - BODY_W * 0.3,
        -BODY_D / 2 - BODY_W * 0.01,
      ]}
    >
      <mesh geometry={bump}>
        <meshPhysicalMaterial color="#2f3542" metalness={0.9} roughness={0.3} clearcoat={0.35} />
      </mesh>
      {LENSES.map(([dx, dy]) => (
        <group key={`${dx}:${dy}`} position={[dx * BODY_W, dy * BODY_W, -BODY_W * 0.018]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[BODY_W * 0.056, BODY_W * 0.056, BODY_W * 0.016, 32]} />
            <meshPhysicalMaterial
              color="#05070c"
              metalness={0.2}
              roughness={0.04}
              clearcoat={1}
              clearcoatRoughness={0.02}
            />
          </mesh>
          <mesh>
            <torusGeometry args={[BODY_W * 0.062, BODY_W * 0.007, 8, 32]} />
            <meshStandardMaterial color="#7c8698" metalness={1} roughness={0.22} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/**
 * The body and the screen live in one scene graph and are projected by one
 * camera.
 *
 * The screen is a CSS3DObject parented to the phone group, so it inherits the
 * rotation for free; CSS3DRenderer then projects it with the same camera,
 * focal length and plane depth as the chassis. There is nothing to keep in
 * sync — moving the model moves the UI.
 */
function PhoneModel({
  readAngle,
  cssRenderer,
  screenObject,
}: {
  readAngle: (elapsed: number) => Angle
  cssRenderer: CSS3DRenderer
  screenObject: CSS3DObject
}) {
  const group = useRef<THREE.Group>(null)
  const { scene, camera, size } = useThree()

  const body = useMemo(
    () => slab(BODY_W, BODY_H, BODY_RADIUS, BODY_D, BODY_W * 0.007),
    [],
  )
  const shield = useMemo(
    () => slab(BODY_W - 2.3, BODY_H - 2.3, BODY_RADIUS - 1.3, BODY_W * 0.008, BODY_W * 0.002),
    [],
  )

  useEffect(() => {
    cssRenderer.setSize(size.width, size.height)
  }, [cssRenderer, size])

  useFrame((state) => {
    const angle = readAngle(state.clock.elapsedTime)
    if (group.current) group.current.rotation.set(angle.pitch * DEG, angle.yaw * DEG, 0)

    // Project the DOM layer from the same scene and camera as the body.
    // CSS3DRenderer refreshes the world matrices itself, so the screen picks
    // up the rotation set just above.
    cssRenderer.render(scene, camera)
  })

  return (
    <group ref={group}>
      {/* the live screen, parented to the body so it rotates with it */}
      <primitive object={screenObject} />

      {/* titanium frame */}
      <mesh geometry={body}>
        <meshPhysicalMaterial
          color="#9aa6bb"
          metalness={0.5}
          roughness={0.34}
          envMapIntensity={1.1}
          clearcoat={0.35}
          clearcoatRoughness={0.2}
        />
      </mesh>

      {/* ceramic shield in front of the frame */}
      <mesh geometry={shield} position={[0, 0, BODY_D / 2 - 1.2]}>
        <meshPhysicalMaterial
          color="#080b14"
          metalness={0}
          roughness={0.13}
          clearcoat={1}
          clearcoatRoughness={0.03}
          envMapIntensity={1.1}
        />
      </mesh>

      <CameraModule />

      {BUTTONS.map((button) => (
        <RoundedBox
          key={`${button.x}:${button.y}`}
          args={[BODY_W * 0.013, button.h, BODY_W * 0.018]}
          radius={1.6}
          smoothness={3}
          position={[button.x * (BODY_W / 2 + 0.6), button.y, 0]}
        >
          <meshStandardMaterial color="#a8b3c6" metalness={0.55} roughness={0.32} />
        </RoundedBox>
      ))}
    </group>
  )
}

function Stage(props: {
  readAngle: (elapsed: number) => Angle
  cssRenderer: CSS3DRenderer
  screenObject: CSS3DObject
}) {
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight
        position={[-2.4 * BODY_W, 3 * BODY_W, 3 * BODY_W]}
        intensity={2.4}
      />
      <directionalLight
        position={[3 * BODY_W, 1.2 * BODY_W, 1 * BODY_W]}
        intensity={0.7}
        color="#55d6e8"
      />
      <pointLight
        position={[-1.4 * BODY_W, -1.6 * BODY_W, -0.6 * BODY_W]}
        intensity={1.2}
        color="#4388ff"
        distance={6 * BODY_W}
      />

      {/*
        The rails are polished metal, so whatever sits in the environment is
        what they show. Big flat panels become big flat slabs of colour on the
        side walls — that is what the blue stripes were. Thin strips read as
        specular highlights along an edge, and a dim wide fill keeps the metal
        from dropping to pure black where nothing is reflected. Metal has no
        diffuse term, so the environment is the only lever here: scene lights
        alone cannot lift a shadowed rail.
      */}
      <Environment resolution={256} frames={1} far={6000}>
        <Lightformer
          form="rect"
          intensity={2.2}
          position={[-3 * BODY_W, 2.6 * BODY_W, 2 * BODY_W]}
          scale={[4 * BODY_W, 4 * BODY_W, 1]}
          rotation-y={Math.PI / 5}
        />
        <Lightformer
          form="rect"
          intensity={1}
          color="#75809b"
          position={[0, 0, -6 * BODY_W]}
          scale={[16 * BODY_W, 16 * BODY_W, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.5}
          color="#4d5a74"
          position={[5 * BODY_W, -1 * BODY_W, -4 * BODY_W]}
          scale={[12 * BODY_W, 12 * BODY_W, 1]}
          rotation-y={-Math.PI / 3}
        />
        <Lightformer
          form="rect"
          intensity={0.45}
          color="#3f4a61"
          position={[-5 * BODY_W, -1 * BODY_W, -4 * BODY_W]}
          scale={[12 * BODY_W, 12 * BODY_W, 1]}
          rotation-y={Math.PI / 3}
        />
        <Lightformer
          form="rect"
          intensity={4.2}
          color="#e6efff"
          position={[-4.5 * BODY_W, 0, 0.5 * BODY_W]}
          scale={[0.5 * BODY_W, 9 * BODY_W, 1]}
          rotation-y={Math.PI / 2}
        />
        <Lightformer
          form="rect"
          intensity={3.4}
          color="#a9d9ee"
          position={[4.5 * BODY_W, 0, 0.5 * BODY_W]}
          scale={[0.45 * BODY_W, 9 * BODY_W, 1]}
          rotation-y={-Math.PI / 2}
        />
        <Lightformer
          form="circle"
          intensity={1.4}
          color="#55d6e8"
          position={[0, 3.4 * BODY_W, -1.5 * BODY_W]}
          scale={2 * BODY_W}
        />
        <Lightformer
          form="rect"
          intensity={0.6}
          position={[0, -3.4 * BODY_W, 1.5 * BODY_W]}
          scale={[9 * BODY_W, 1.4 * BODY_W, 1]}
          rotation-x={Math.PI / 3}
        />
      </Environment>

      <PhoneModel {...props} />
    </>
  )
}

export function PhoneStage3D() {
  const target = useRef<Angle>({ pitch: -4, yaw: -16 })
  const current = useRef<Angle>({ pitch: -4, yaw: -16 })
  const reduced = useRef(false)
  const lastFrame = useRef(0)
  const drag = useRef<{ id: number; x: number; y: number; pitch: number; yaw: number } | null>(
    null,
  )
  const cssHost = useRef<HTMLDivElement>(null)

  const cssRenderer = useState(() => {
    const renderer = new CSS3DRenderer()
    const element = renderer.domElement
    element.style.position = 'absolute'
    element.style.top = '0'
    element.style.left = '0'
    element.style.pointerEvents = 'none'
    return renderer
  })[0]

  /** The DOM node the live UI is rendered into; three moves it into the scene. */
  const screenEl = useState(() => {
    const el = document.createElement('div')
    el.style.width = `${DOM_W}px`
    el.style.height = `${DOM_H}px`
    return el
  })[0]

  const screenObject = useState(() => {
    const object = new CSS3DObject(screenEl)
    object.position.set(0, 0, SCREEN_Z)
    object.element.style.pointerEvents = 'none'
    return object
  })[0]

  useEffect(() => {
    const element = cssRenderer.domElement
    cssHost.current?.appendChild(element)
    return () => {
      if (element.parentNode) element.parentNode.removeChild(element)
    }
  }, [cssRenderer])

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => {
      reduced.current = media.matches
    }
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  /**
   * Eases the drag target and returns the current angle. Runs inside the
   * render loop, so the body and the screen share one frame.
   */
  const readAngle = useCallback((elapsed: number): Angle => {
    const dt = Math.min(Math.max(elapsed - lastFrame.current, 0), 0.05)
    lastFrame.current = elapsed
    const ease = 1 - Math.exp(-8 * dt)
    current.current.pitch += (target.current.pitch - current.current.pitch) * ease
    current.current.yaw += (target.current.yaw - current.current.yaw) * ease

    const sway = reduced.current ? 0 : Math.sin(elapsed * 0.35) * SWAY
    return { pitch: current.current.pitch, yaw: current.current.yaw + sway }
  }, [])

  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      pitch: target.current.pitch,
      yaw: target.current.yaw,
    }
  }

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    target.current.yaw = Math.max(
      -YAW_LIMIT,
      Math.min(YAW_LIMIT, d.yaw + (event.clientX - d.x) * DRAG_YAW),
    )
    target.current.pitch = Math.max(
      -PITCH_LIMIT,
      Math.min(PITCH_LIMIT, d.pitch - (event.clientY - d.y) * DRAG_PITCH),
    )
  }

  const onUp = () => {
    drag.current = null
  }

  return (
    <div
      role="img"
      aria-label="PFT terminal preview on an iPhone 18 Pro Max — drag to rotate"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      className="phone-stage relative mx-auto aspect-[1320/2868] w-full max-w-[340px] select-none touch-none"
    >
      <div className="absolute inset-0">
        <Canvas
          aria-hidden="true"
          dpr={[1, 1.6]}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          camera={{
            position: [0, 0, CAMERA_Z],
            fov: CAMERA_FOV,
            near: 100,
            far: 6000,
          }}
          style={{ pointerEvents: 'none' }}
        >
          <Stage
            readAngle={readAngle}
            cssRenderer={cssRenderer}
            screenObject={screenObject}
          />
        </Canvas>
      </div>

      {/* the live screen, projected by the same camera as the body */}
      <div ref={cssHost} className="pointer-events-none absolute top-0 left-0" />
      {createPortal(
        <Phone variant="quotes" chartId="hero-phone-chart" screenOnly />,
        screenEl,
      )}
    </div>
  )
}

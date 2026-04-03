import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { CameraControls, Sparkles, Stars } from '@react-three/drei'
import type { ThreeEvent } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef, useCallback, useState } from 'react'
import * as THREE from 'three'
import { CanvasTexture, SRGBColorSpace } from 'three'
import type { Group, Mesh, Texture } from 'three'
import { ParticleGalaxy } from '../galaxy/ParticleGalaxy'
import { INITIAL_CAMERA, useUniverse, type PlanetId } from '../UniverseContext'
import { WormholeExperience } from './WormholeEntry'
import { PlanetWorldExperience } from '../world/PlanetWorldExperience'

function makeCanvasTexture(
  paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  size = 1024,
) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size / 2
  const ctx = canvas.getContext('2d')
  if (!ctx) return undefined
  paint(ctx, canvas.width, canvas.height)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

function addBlob(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha = 1,
  stretchX = 1,
  stretchY = 1,
  angle = 0,
) {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(x, y, r * stretchX, r * stretchY, angle, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function makeCloudTexture(size = 512) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = Math.floor(size / 2)
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const g = ctx.createRadialGradient(
    canvas.width * 0.5,
    canvas.height * 0.5,
    0,
    canvas.width * 0.5,
    canvas.height * 0.5,
    canvas.width * 0.55,
  )
  g.addColorStop(0, 'rgba(255,255,255,0.95)')
  g.addColorStop(0.2, 'rgba(200,225,255,0.55)')
  g.addColorStop(0.6, 'rgba(90,140,220,0.18)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.globalCompositeOperation = 'screen'
  for (let i = 0; i < 26; i += 1) {
    const y = (i / 26) * canvas.height
    const amp = 10 + (i % 6) * 6
    ctx.beginPath()
    for (let x = 0; x <= canvas.width; x += 10) {
      const n = Math.sin((x / canvas.width) * Math.PI * 2 * (1 + i * 0.035) + i * 1.7) * amp
      const yy = y + n * 0.12
      if (x === 0) ctx.moveTo(x, yy)
      else ctx.lineTo(x, yy)
    }
    ctx.strokeStyle = `rgba(220,240,255,${0.05 + (i % 8 === 0 ? 0.06 : 0.02)})`
    ctx.lineWidth = 4
    ctx.stroke()
  }

  ctx.filter = 'blur(7px)'
  ctx.globalAlpha = 0.55
  ctx.drawImage(canvas, 0, 0)
  ctx.filter = 'none'
  ctx.globalAlpha = 1

  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(2, 2)
  tex.offset.set(0, 0)
  return tex
}

function seeded(seed: number, index: number) {
  const value = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453
  return value - Math.floor(value)
}

type PlanetVisualProps = {
  id: PlanetId
  color?: string
  glowColor: string
  size: number
  speed: number
  phase: number
  map?: Texture
  bumpMap?: Texture
  roughness?: number
  metalness?: number
  bumpScale?: number
  dimmed?: boolean
}

function PlanetMesh({
  id,
  color = '#ffffff',
  glowColor,
  size,
  speed,
  phase,
  map,
  bumpMap,
  roughness = 0.7,
  metalness = 0.04,
  bumpScale = 0.06,
  dimmed = false,
}: PlanetVisualProps) {
  const coreRef = useRef<Mesh>(null)
  const glowRef = useRef<Mesh>(null)
  const groupRef = useRef<THREE.Group>(null)
  const cloudTexture = useMemo(() => (id === 'earth' ? makeCloudTexture() : null), [id])
  const cloudMatRef = useRef<THREE.MeshBasicMaterial | null>(null)
  const cloudOpacityRef = useRef(0)
  const { hoveredId, selectedId, setHoveredId, isCinematic, isSecretUnlocked } = useUniverse()
  const hovered = hoveredId === id
  const selected = selectedId === id
  const secretLocked = id === 'secret' && !isSecretUnlocked
  const cinematicOther = isCinematic && selectedId !== null && selectedId !== id
  const cinematicSelected = isCinematic && selected

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() * speed * 0.65 + phase
    // Keep bob extremely subtle so planets stay in the galaxy ring.
    const lift = Math.sin(t) * 0.016

    if (coreRef.current) {
      coreRef.current.position.y = lift
      coreRef.current.rotation.y += 0.00055
    }
    if (glowRef.current) {
      glowRef.current.position.y = lift
      const pulse = 1 + Math.sin(t * 0.9) * 0.04
      glowRef.current.scale.setScalar((hovered || selected ? 1.08 : 1) * pulse * 1.18)
    }

    if (groupRef.current) {
      const targetScale = cinematicSelected ? 3.25 : cinematicOther ? 0.5 : 1
      // Smooth scale so it feels like zooming into the planet.
      const s = groupRef.current.scale.x
      const next = THREE.MathUtils.lerp(s, targetScale, 1 - Math.pow(0.0001, clock.getDelta()))
      groupRef.current.scale.setScalar(next)
    }

    // Earth cloud layer: form + flow only during the cinematic portal zoom.
    if (id === 'earth' && cloudTexture && cloudMatRef.current) {
      const targetOpacity = cinematicSelected ? 0.9 : 0
      cloudOpacityRef.current = THREE.MathUtils.lerp(cloudOpacityRef.current, targetOpacity, 1 - Math.pow(0.001, clock.getDelta()))
      cloudMatRef.current.opacity = cloudOpacityRef.current

      // Flow illusion by scrolling the texture.
      const p = cloudOpacityRef.current
      cloudTexture.offset.x += clock.getDelta() * 0.02 * (0.25 + p)
      cloudTexture.offset.y -= clock.getDelta() * 0.01 * (0.25 + p)
    }
  })

  // Brighter, more "magical" planets: lower roughness a bit + boost emissive rim.
  const finalRoughness = Math.max(0.05, Math.min(1, roughness * 0.74))
  const finalMetalness = Math.max(0, Math.min(1, metalness * 1.75))
  const emissiveBoost = dimmed ? 0.05 : hovered ? 0.32 : selected ? 0.42 : 0.16
  const rimOpacity = (dimmed ? 0.07 : hovered ? 0.2 : selected ? 0.24 : 0.12) * (cinematicOther ? 0.12 : 1)
  const coreOpacity = cinematicOther ? 0.045 : secretLocked ? 0.35 : 1

  return (
    <group ref={groupRef}>
      <mesh ref={glowRef}>
        <sphereGeometry args={[size * 1.22, 32, 32]} />
        <meshBasicMaterial
          color={glowColor}
          transparent
          opacity={rimOpacity}
          depthWrite={false}
          toneMapped={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      {id === 'earth' && cloudTexture && (
        <mesh>
          <sphereGeometry args={[size * 1.06, 64, 64]} />
          <meshBasicMaterial
            ref={cloudMatRef}
            map={cloudTexture}
            transparent
            opacity={0}
            toneMapped={false}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            color="#d8f2ff"
          />
        </mesh>
      )}
      <mesh
        ref={coreRef}
        onPointerOver={(e) => {
          e.stopPropagation()
          if (secretLocked) return
          setHoveredId(id)
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={(e) => {
          e.stopPropagation()
          setHoveredId(null)
          document.body.style.cursor = 'auto'
        }}
      >
        <sphereGeometry args={[size, 64, 64]} />
        <meshStandardMaterial
          color={color}
          map={map}
          bumpMap={bumpMap ?? map}
          roughness={finalRoughness}
          metalness={finalMetalness}
          bumpScale={bumpScale * 1.1}
          emissive={glowColor}
          emissiveIntensity={emissiveBoost}
          toneMapped={false}
          transparent
          opacity={coreOpacity}
        />
      </mesh>
    </group>
  )
}

function MemorySatellites({ ringRadius }: { ringRadius: number }) {
  const { memories, activeMemoryId, openMemory, controlsRef, setIsCinematic } = useUniverse()
  const g = useRef<Group>(null)
  const starRefs = useRef<Map<string, Mesh>>(new Map())
  const [hoveredStarId, setHoveredStarId] = useState<string | null>(null)

  const layout = useMemo(() => {
    // Deterministic star placement from index so it feels stable between reloads.
    const starMemories = memories.filter((m) => m.isSpecial)
    const list = starMemories.length ? starMemories : memories.slice(0, Math.min(3, memories.length))
    return list.map((m, i) => {
      const s = seeded(9.1, i * 13)
      const a = (i / Math.max(1, list.length)) * Math.PI * 2 + s * 0.2
      const jitter = 0.08 + s * 0.06
      const x = Math.cos(a) * ringRadius * (1.02 + jitter)
      const z = Math.sin(a) * ringRadius * (1.02 + jitter)
      const y = (s - 0.5) * 0.15
      const sc = 0.03 + s * 0.03
      return { memory: m, i, x, y, z, sc }
    })
  }, [memories, ringRadius])

  useFrame(({ clock }, delta) => {
    if (g.current) g.current.rotation.y = clock.getElapsedTime() * 0.04

    const lerpK = 1 - Math.pow(0.001, delta) // stable time-based smoothing
    for (const item of layout) {
      const mesh = starRefs.current.get(item.memory.id)
      if (!mesh) continue
      const active = activeMemoryId === item.memory.id
      const hovered = hoveredStarId === item.memory.id
      const targetScale = active ? 2.1 : hovered ? 1.45 : 1.0
      const next = THREE.MathUtils.lerp(mesh.scale.x, targetScale, lerpK)
      mesh.scale.setScalar(next)
      const mat = mesh.material as THREE.MeshBasicMaterial
      mat.opacity = active || hovered ? 0.98 : 0.62 + item.sc * 6
    }
  })

  return (
    <group ref={g}>
      {layout.map((item) => (
        <mesh
          key={item.memory.id}
          ref={(el) => {
            if (el) starRefs.current.set(item.memory.id, el)
          }}
          position={[item.x, item.y, item.z]}
          onPointerOver={(e) => {
            e.stopPropagation()
            document.body.style.cursor = 'pointer'
            setHoveredStarId(item.memory.id)
          }}
          onPointerOut={(e) => {
            e.stopPropagation()
            document.body.style.cursor = 'auto'
            setHoveredStarId(null)
          }}
          onClick={async (e) => {
            e.stopPropagation()
            const ctrl = controlsRef.current
            if (!ctrl) return

            const starPos = new THREE.Vector3()
            e.object.getWorldPosition(starPos)

            const offset = new THREE.Vector3(1.35, 0.45, 2.1).normalize().multiplyScalar(2.65)
            const end = starPos.clone().add(offset)

            setIsCinematic(true)
            openMemory(item.memory.id)
            await ctrl.setLookAt(end.x, end.y, end.z, starPos.x, starPos.y, starPos.z, true)
            window.setTimeout(() => setIsCinematic(false), 650)
          }}
        >
          <sphereGeometry args={[item.sc * 1.35, 14, 14]} />
          <meshBasicMaterial
            color={item.memory.isSpecial ? '#fff1c7' : '#fff5e6'}
            transparent
            opacity={0.75}
            toneMapped={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  )
}

type OrbitProps = PlanetVisualProps & {
  orbitRadius: number
  orbitTilt: number
  orbitSpeed: number
  orbitOffset: number
  onSelectPlanet: (id: PlanetId, world: THREE.Vector3) => void
}

function OrbitingPlanetBody(props: OrbitProps) {
  const groupRef = useRef<Group>(null)
  const { isSecretUnlocked } = useUniverse()

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() * props.orbitSpeed * 0.85 + props.orbitOffset
    if (groupRef.current) {
      const x = Math.cos(t) * props.orbitRadius
      const z = Math.sin(t) * props.orbitRadius
      // Keep orbits almost planar to avoid up/down drifting.
      const y = Math.sin(props.orbitTilt) * z * 0.04
      groupRef.current.position.set(x, y, z)
    }
  })

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (props.id === 'secret' && !isSecretUnlocked) return
    const w = new THREE.Vector3()
    groupRef.current?.getWorldPosition(w)
    props.onSelectPlanet(props.id, w)
  }

  return (
    <group ref={groupRef} onClick={handleClick}>
      <PlanetMesh
        id={props.id}
        color={props.color}
        glowColor={props.glowColor}
        size={props.size}
        speed={props.speed}
        phase={props.phase}
        map={props.map}
        bumpMap={props.bumpMap}
        roughness={props.roughness}
        metalness={props.metalness}
        bumpScale={props.bumpScale}
        dimmed={props.dimmed}
      />
      {props.id === 'memory' && <MemorySatellites ringRadius={props.size * 1.35} />}
    </group>
  )
}

function Sun() {
  const sunRef = useRef<Mesh>(null)
  const coronaRef = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (sunRef.current) sunRef.current.rotation.y = t * 0.035
    if (coronaRef.current) coronaRef.current.rotation.y = t * 0.018
  })
  return (
    <group>
      <mesh>
        <sphereGeometry args={[0.2, 24, 24]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      <mesh ref={sunRef}>
        <sphereGeometry args={[0.88, 64, 64]} />
        <meshStandardMaterial
          color="#fff2e6"
          emissive="#fffaf4"
          emissiveIntensity={4.2}
          roughness={0.32}
          metalness={0}
        />
      </mesh>
      <mesh ref={coronaRef}>
        <sphereGeometry args={[1.28, 32, 32]} />
        <meshBasicMaterial
          color="#ffe0c4"
          transparent
          opacity={0.14}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[1.78, 24, 24]} />
        <meshBasicMaterial
          color="#c8e8ff"
          transparent
          opacity={0.035}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <pointLight position={[0, 0, 0]} intensity={70} color="#fff8f2" distance={160} decay={2} />
    </group>
  )
}

function PlanetaryOrbits({ configs }: { configs: OrbitProps[] }) {
  return (
    <>
      {configs.map((p) => (
        <group key={p.id}>
          <OrbitingPlanetBody {...p} />
        </group>
      ))}
    </>
  )
}

function IdleCameraDrift() {
  const { selectedId, controlsRef } = useUniverse()
  const tRef = useRef(0)
  useFrame((_, delta) => {
    if (selectedId) return
    const c = controlsRef.current
    if (!c) return
    tRef.current += delta * 0.12
    const a = Math.sin(tRef.current) * 0.00032
    const b = Math.cos(tRef.current * 0.73) * 0.00025
    c.rotate(a, b, false)
  })
  return null
}

function UniverseCameraHandshake() {
  const { controlsRef } = useUniverse()
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera

  useLayoutEffect(() => {
    let cancelled = false
    let tries = 0

    camera.fov = 45
    camera.near = 0.1
    camera.far = 220
    camera.position.set(
      INITIAL_CAMERA.position[0],
      INITIAL_CAMERA.position[1],
      INITIAL_CAMERA.position[2],
    )
    camera.updateProjectionMatrix()

    const syncControls = () => {
      if (cancelled) return
      const ctrl = controlsRef.current
      if (ctrl) {
        void ctrl.setLookAt(
          INITIAL_CAMERA.position[0],
          INITIAL_CAMERA.position[1],
          INITIAL_CAMERA.position[2],
          INITIAL_CAMERA.target[0],
          INITIAL_CAMERA.target[1],
          INITIAL_CAMERA.target[2],
          false,
        )
        return
      }
      tries += 1
      if (tries < 12) requestAnimationFrame(syncControls)
    }

    syncControls()
    return () => {
      cancelled = true
    }
  }, [camera, controlsRef])

  return null
}

export function SceneContent() {
  const { controlsRef, setIsCinematic, setSelectedId, isSecretUnlocked, selectedId, isCinematic } = useUniverse()

  const handleSelectPlanet = useCallback(
    async (id: PlanetId, world: THREE.Vector3) => {
      setSelectedId(id)
      const ctrl = controlsRef.current
      if (!ctrl) return
      setIsCinematic(true)
      const scalar = id === 'earth' ? 2.35 : id === 'memory' ? 3.1 : 4.4
      const offset = new THREE.Vector3(1.35, 0.45, 2.1).normalize().multiplyScalar(scalar)
      const end = world.clone().add(offset)
      await ctrl.setLookAt(end.x, end.y, end.z, world.x, world.y, world.z, true)
      // Keep the cinematic "portal" feeling a moment longer before the world swap.
      const delay = id === 'earth' ? 780 : 420
      window.setTimeout(() => setIsCinematic(false), delay)
    },
    [controlsRef, setIsCinematic, setSelectedId],
  )

  const earthMap = useMemo(
    () =>
      makeCanvasTexture((ctx, w, h) => {
        const ocean = ctx.createLinearGradient(0, 0, 0, h)
        ocean.addColorStop(0, '#6e8edc')
        ocean.addColorStop(0.45, '#4f71c8')
        ocean.addColorStop(1, '#2f4e93')
        ctx.fillStyle = ocean
        ctx.fillRect(0, 0, w, h)
        for (let i = 0; i < 64; i += 1) {
          const rx = seeded(1.3, i * 7 + 1)
          const ry = seeded(2.1, i * 7 + 2)
          const rr = seeded(3.7, i * 7 + 3)
          const sx = 0.84 + seeded(4.4, i * 7 + 4) * 0.4
          const sy = 0.78 + seeded(5.8, i * 7 + 5) * 0.36
          const ra = seeded(6.2, i * 7 + 6) * Math.PI
          addBlob(ctx, rx * w, ry * h, 30 + rr * 90, i % 2 === 0 ? '#7ab277' : '#8fbf7f', 0.8, sx, sy, ra)
        }
        for (let i = 0; i < 1100; i += 1) {
          const x = seeded(11.2, i * 3 + 1) * w
          const y = seeded(8.4, i * 3 + 2) * h
          const alpha = seeded(13.1, i * 3 + 3) * 0.12
          ctx.fillStyle = `rgba(245, 250, 255, ${alpha})`
          ctx.fillRect(x, y, 1.4, 1.4)
        }
        for (let i = 0; i < 170; i += 1) {
          const x = seeded(1.8, i * 4 + 1) * w
          const y = seeded(2.6, i * 4 + 2) * h
          const len = 10 + seeded(3.4, i * 4 + 3) * 44
          const alpha = 0.03 + seeded(4.2, i * 4 + 4) * 0.06
          ctx.strokeStyle = `rgba(255,255,255,${alpha})`
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.moveTo(x, y)
          ctx.lineTo(x + len, y + 0.5)
          ctx.stroke()
        }
      }),
    [],
  )

  const heartMap = useMemo(
    () =>
      makeCanvasTexture((ctx, w, h) => {
        const base = ctx.createLinearGradient(0, 0, w, h)
        base.addColorStop(0, '#d8a0ff')
        base.addColorStop(0.5, '#b275f2')
        base.addColorStop(1, '#8a57cb')
        ctx.fillStyle = base
        ctx.fillRect(0, 0, w, h)
        for (let i = 0; i < 130; i += 1) {
          const rx = seeded(7.3, i * 7 + 1)
          const ry = seeded(9.1, i * 7 + 2)
          const rr = seeded(3.2, i * 7 + 3)
          const sx = 0.9 + seeded(2.5, i * 7 + 4) * 0.35
          const sy = 0.85 + seeded(4.1, i * 7 + 5) * 0.28
          const ra = seeded(5.6, i * 7 + 6) * Math.PI
          addBlob(ctx, rx * w, ry * h, 10 + rr * 36, i % 3 === 0 ? '#efd8ff' : '#a76de1', 0.25, sx, sy, ra)
        }
      }),
    [],
  )

  const memoryMap = useMemo(
    () =>
      makeCanvasTexture((ctx, w, h) => {
        const base = ctx.createLinearGradient(0, 0, w, h)
        base.addColorStop(0, '#f2deae')
        base.addColorStop(0.55, '#c9af78')
        base.addColorStop(1, '#9e8554')
        ctx.fillStyle = base
        ctx.fillRect(0, 0, w, h)
        for (let i = 0; i < 170; i += 1) {
          const alpha = 0.18 + seeded(8.6, i * 5 + 1) * 0.35
          const width = 1 + seeded(6.7, i * 5 + 2) * 2
          const x = seeded(4.3, i * 5 + 3) * w
          const y = seeded(9.9, i * 5 + 4) * h
          const radius = 2 + seeded(3.1, i * 5 + 5) * 28
          ctx.strokeStyle = `rgba(115, 88, 44, ${alpha})`
          ctx.lineWidth = width
          ctx.beginPath()
          ctx.arc(x, y, radius, 0, Math.PI * 2)
          ctx.stroke()
        }
        for (let i = 0; i < 80; i += 1) {
          const x = seeded(2.2, i * 3 + 1) * w
          const y = seeded(5.5, i * 3 + 2) * h
          const d = 0.6 + seeded(7.7, i * 3 + 3) * 2.6
          ctx.fillStyle = `rgba(82,61,31,${0.25 + seeded(3.3, i) * 0.4})`
          ctx.beginPath()
          ctx.arc(x, y, d, 0, Math.PI * 2)
          ctx.fill()
        }
      }),
    [],
  )

  const entertainmentMap = useMemo(
    () =>
      makeCanvasTexture((ctx, w, h) => {
        const base = ctx.createLinearGradient(0, 0, 0, h)
        base.addColorStop(0, '#b9a9ff')
        base.addColorStop(0.45, '#9183df')
        base.addColorStop(1, '#6a5ab8')
        ctx.fillStyle = base
        ctx.fillRect(0, 0, w, h)
        for (let i = 0; i < 28; i += 1) {
          const y = (i / 28) * h
          ctx.fillStyle = `rgba(225, 218, 255, ${i % 2 === 0 ? 0.08 : 0.03})`
          ctx.fillRect(0, y, w, h / 18)
        }
      }),
    [],
  )

  const secretMap = useMemo(
    () =>
      makeCanvasTexture((ctx, w, h) => {
        const base = ctx.createRadialGradient(w * 0.45, h * 0.5, 0, w * 0.5, h * 0.5, w * 0.55)
        base.addColorStop(0, '#2a1f3d')
        base.addColorStop(1, '#120a1a')
        ctx.fillStyle = base
        ctx.fillRect(0, 0, w, h)
        for (let i = 0; i < 40; i += 1) {
          const x = seeded(4.1, i * 2) * w
          const y = seeded(6.2, i * 2 + 1) * h
          ctx.fillStyle = `rgba(200, 180, 255, ${0.03 + seeded(2.2, i) * 0.08})`
          ctx.fillRect(x, y, 2, 2)
        }
      }),
    [],
  )

  const orbitConfigs: OrbitProps[] = useMemo(
    () => [
      {
        id: 'earth',
        map: earthMap,
        color: '#c8d8ff',
        glowColor: '#8ab4ff',
        size: 0.95,
        orbitRadius: 4.2,
        orbitTilt: 0.09,
        orbitSpeed: 0.045,
        orbitOffset: 0.47,
        speed: 0.38,
        phase: 0.31,
        roughness: 0.88,
        metalness: 0.015,
        bumpScale: 0.08,
        onSelectPlanet: handleSelectPlanet,
      },
      {
        id: 'heart',
        map: heartMap,
        color: '#f5e0ff',
        glowColor: '#d896ff',
        size: 0.42,
        orbitRadius: 2.45,
        orbitTilt: -0.12,
        orbitSpeed: 0.06,
        orbitOffset: 2.05,
        speed: 0.42,
        phase: 1.62,
        roughness: 0.58,
        metalness: 0.06,
        bumpScale: 0.045,
        onSelectPlanet: handleSelectPlanet,
      },
      {
        id: 'memory',
        map: memoryMap,
        color: '#fff6e8',
        glowColor: '#ffdca8',
        size: 0.5,
        orbitRadius: 3.25,
        orbitTilt: 0.18,
        orbitSpeed: 0.05,
        orbitOffset: 3.62,
        speed: 0.4,
        phase: 2.85,
        roughness: 0.92,
        metalness: 0.012,
        bumpScale: 0.12,
        onSelectPlanet: handleSelectPlanet,
      },
      {
        id: 'entertainment',
        map: entertainmentMap,
        color: '#ece6ff',
        glowColor: '#b8a6ff',
        size: 0.46,
        orbitRadius: 5.0,
        orbitTilt: -0.14,
        orbitSpeed: 0.04,
        orbitOffset: 5.0,
        speed: 0.36,
        phase: 4.05,
        roughness: 0.5,
        metalness: 0.08,
        bumpScale: 0.035,
        onSelectPlanet: handleSelectPlanet,
      },
      {
        id: 'secret',
        map: secretMap,
        color: '#c4b8d8',
        glowColor: '#9b86c9',
        size: 0.36,
        orbitRadius: 6.1,
        orbitTilt: 0.08,
        orbitSpeed: 0.03,
        orbitOffset: 1.2,
        speed: 0.33,
        phase: 5.4,
        roughness: 0.75,
        metalness: 0.12,
        bumpScale: 0.04,
        dimmed: !isSecretUnlocked,
        onSelectPlanet: handleSelectPlanet,
      },
    ],
    [earthMap, heartMap, memoryMap, entertainmentMap, secretMap, handleSelectPlanet, isSecretUnlocked],
  )

  const earthMist = selectedId === 'earth' && isCinematic

  return (
    <>
      <color attach="background" args={[earthMist ? '#051b2c' : '#040116']} />
      <fog attach="fog" args={[earthMist ? '#b9ecff' : '#040116', earthMist ? 6 : 24, earthMist ? 42 : 110]} />
      <ambientLight intensity={earthMist ? 0.38 : 0.28} />
      <pointLight position={[0.5, -0.3, 4]} intensity={2} color="#c2bcff" />
      <pointLight position={[3, -2, 0]} intensity={1.25} color="#8fb7ff" />
      <pointLight position={[-3, 2, 0]} intensity={1.45} color="#dcb4ff" />

      <ParticleGalaxy />
      <Stars radius={105} depth={80} count={2600} factor={3.2} saturation={0.34} fade speed={0.18} />
      <Stars radius={55} depth={22} count={720} factor={7.0} saturation={0.42} fade speed={0.28} />
      <Sparkles count={280} size={2.6} speed={0.12} scale={[16, 10, 12]} color="#f0e8ff" opacity={0.86} />

      <Sun />

      <CameraControls
        ref={controlsRef}
        makeDefault
        minDistance={2.8}
        maxDistance={32}
        smoothTime={0.65}
        draggingSmoothTime={0.08}
        maxPolarAngle={Math.PI - 0.08}
        minPolarAngle={0.12}
        dollySpeed={2.75}
      />
      <UniverseCameraHandshake />
      <IdleCameraDrift />

      <PlanetaryOrbits configs={orbitConfigs} />
    </>
  )
}

/** Twinkle overlay for canvas parent — see index.css */
export function TwinkleStarsPass() {
  const ref = useRef<THREE.Points>(null)
  const geo = useMemo(() => {
    const n = 400
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const r = 42 + seeded(3.3, i * 2) * 38
      const th = seeded(4.1, i * 3) * Math.PI * 2
      const ph = Math.acos(2 * seeded(5.2, i * 4) - 1)
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th)
      pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th)
      pos[i * 3 + 2] = r * Math.cos(ph)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [])

  useFrame(({ clock }) => {
    const m = ref.current?.material as THREE.PointsMaterial | undefined
    if (m) m.opacity = 0.35 + Math.sin(clock.getElapsedTime() * 0.7) * 0.06
  })

  return (
    <points ref={ref} geometry={geo} renderOrder={-2}>
      <pointsMaterial size={0.04} color="#dde4ff" transparent opacity={0.4} sizeAttenuation depthWrite={false} />
    </points>
  )
}

function UniverseCanvasInner() {
  const { hasEnteredUniverse, setHasEnteredUniverse, selectedId, isCinematic } = useUniverse()

  return (
    <>
      {!hasEnteredUniverse && (
        <WormholeExperience onComplete={() => setHasEnteredUniverse(true)} />
      )}
      {hasEnteredUniverse && (selectedId === null || isCinematic) && (
        <>
          <SceneContent />
          <TwinkleStarsPass />
        </>
      )}
      {hasEnteredUniverse && selectedId !== null && !isCinematic && <PlanetWorldExperience planet={selectedId} />}
    </>
  )
}

export function UniverseCanvas() {
  return (
    <Canvas
      camera={{
        position: [0, 0, 3.58],
        fov: 58,
        near: 0.01,
        far: 120,
      }}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      dpr={[1, 2]}
    >
      <UniverseCanvasInner />
    </Canvas>
  )
}

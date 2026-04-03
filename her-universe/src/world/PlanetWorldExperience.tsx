import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Html, Stars, Text } from '@react-three/drei'
import * as THREE from 'three'
import { useUniverse, type PlanetId, type MemoryItem } from '../UniverseContext'

type PlanetWorldExperienceProps = {
  planet: PlanetId
}

function makeSoftAlphaTexture(size = 256) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const cx = size / 2
  const cy = size / 2
  const r = size / 2
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.62, 'rgba(255,255,255,0.95)')
  g.addColorStop(0.78, 'rgba(255,255,255,0.35)')
  g.addColorStop(1, 'rgba(255,255,255,0)')

  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makePlaceholderImageTexture(text: string, size = 512) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.clearRect(0, 0, size, size)
  const g = ctx.createLinearGradient(0, 0, size, size)
  g.addColorStop(0, 'rgba(70, 90, 255, 0.95)')
  g.addColorStop(0.55, 'rgba(160, 90, 255, 0.6)')
  g.addColorStop(1, 'rgba(0, 0, 0, 0.2)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)

  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.font = '700 34px Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text.slice(0, 28), size / 2, size / 2)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function WorldEnvironment({
  background,
  fogNear,
  fogFar,
  children,
  starCount,
}: {
  background: string
  fogNear: number
  fogFar: number
  children: React.ReactNode
  starCount: number
}) {
  return (
    <>
      <color attach="background" args={[background]} />
      <fog attach="fog" args={[background, fogNear, fogFar]} />
      <Stars radius={90} depth={70} count={starCount} factor={2.6} saturation={0.25} fade speed={0.18} />
      {children}
    </>
  )
}

function makeSkyTexture(size = 1024) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // Premium pink-purple gradient sky (clean cinematic depth)
  const g = ctx.createLinearGradient(0, 0, 0, size)
  g.addColorStop(0, '#130625')
  g.addColorStop(0.28, '#2c0d49')
  g.addColorStop(0.62, '#6a2a84')
  g.addColorStop(1, '#4b1f64')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)

  // Soft clouds (subtle variation, avoid white wash)
  ctx.globalCompositeOperation = 'screen'
  ctx.filter = 'blur(18px)'
  for (let i = 0; i < 22; i += 1) {
    const x = (Math.sin(i * 12.77) * 0.5 + 0.5) * size
    const y = (Math.cos(i * 8.13) * 0.5 + 0.5) * size
    const r = 120 + (i % 6) * 52
    const alpha = 0.045 + (i % 5) * 0.012
    const cg = ctx.createRadialGradient(x, y, 0, x, y, r)
    cg.addColorStop(0, `rgba(255, 196, 245, ${alpha})`)
    cg.addColorStop(0.58, `rgba(171, 151, 255, ${alpha * 0.7})`)
    cg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = cg
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.filter = 'none'
  ctx.globalCompositeOperation = 'source-over'

  // Gentle horizon glow for cinematic grounding.
  const hg = ctx.createRadialGradient(size * 0.5, size * 0.9, size * 0.06, size * 0.5, size * 0.9, size * 0.7)
  hg.addColorStop(0, 'rgba(255, 210, 255, 0.24)')
  hg.addColorStop(0.48, 'rgba(187, 147, 255, 0.14)')
  hg.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = hg
  ctx.fillRect(0, 0, size, size)

  // Subtle vignette for depth
  const vg = ctx.createRadialGradient(size * 0.5, size * 0.55, size * 0.1, size * 0.5, size * 0.55, size * 0.75)
  vg.addColorStop(0, 'rgba(0,0,0,0)')
  vg.addColorStop(1, 'rgba(0,0,0,0.32)')
  ctx.fillStyle = vg
  ctx.fillRect(0, 0, size, size)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.ClampToEdgeWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.needsUpdate = true
  return tex
}

function makeRoundedRectGeometry(w: number, h: number, r: number) {
  const shape = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  const rr = Math.min(r, w / 2, h / 2)
  shape.moveTo(x + rr, y)
  shape.lineTo(x + w - rr, y)
  shape.quadraticCurveTo(x + w, y, x + w, y + rr)
  shape.lineTo(x + w, y + h - rr)
  shape.quadraticCurveTo(x + w, y + h, x + w - rr, y + h)
  shape.lineTo(x + rr, y + h)
  shape.quadraticCurveTo(x, y + h, x, y + h - rr)
  shape.lineTo(x, y + rr)
  shape.quadraticCurveTo(x, y, x + rr, y)
  return new THREE.ShapeGeometry(shape, 10)
}

function TaskCard({
  position,
  text,
  done,
  onToggle,
  onDelete,
}: {
  position: [number, number, number]
  text: string
  done: boolean
  onToggle: () => void
  onDelete: () => void
}) {
  const groupRef = useRef<THREE.Group>(null)
  const matRef = useRef<THREE.MeshPhysicalMaterial>(null)
  const [deleteHovered, setDeleteHovered] = useState(false)
  const [hovered, setHovered] = useState(false)
  const bornRef = useRef(performance.now())

  const geo = useMemo(() => makeRoundedRectGeometry(1.35, 0.64, 0.16), [])
  const borderGeo = useMemo(() => makeRoundedRectGeometry(1.39, 0.68, 0.17), [])

  useFrame((state, delta) => {
    if (!groupRef.current) return
    const t = (performance.now() - bornRef.current) / 1000
    const appear = Math.min(1, t / 0.6)
    const ease = appear < 0.5 ? 4 * appear * appear * appear : 1 - Math.pow(-2 * appear + 2, 3) / 2

    // very subtle micro-float to avoid random floating feel
    const ft = state.clock.getElapsedTime()
    groupRef.current.position.y = position[1] + Math.sin(ft * 0.44 + position[0] * 1.7) * 0.004

    const targetScale = done ? 0.98 : hovered ? 1.03 : 1.0
    const base = 0.92 + ease * 0.08
    const s = groupRef.current.scale.x
    const next = THREE.MathUtils.lerp(s, targetScale * base, 1 - Math.pow(0.001, delta))
    groupRef.current.scale.setScalar(next)

    if (matRef.current) {
      const glow = done ? 0.09 : hovered ? 0.24 : 0.16
      matRef.current.emissiveIntensity = THREE.MathUtils.lerp(matRef.current.emissiveIntensity, glow, 1 - Math.pow(0.001, delta))
      matRef.current.opacity = THREE.MathUtils.lerp(matRef.current.opacity, done ? 0.44 : 0.66, 1 - Math.pow(0.001, delta))
      matRef.current.roughness = THREE.MathUtils.lerp(matRef.current.roughness, done ? 0.52 : 0.28, 1 - Math.pow(0.001, delta))
      matRef.current.transmission = THREE.MathUtils.lerp(matRef.current.transmission, done ? 0.58 : 0.82, 1 - Math.pow(0.001, delta))
      matRef.current.color.lerp(new THREE.Color(done ? '#b4a7e6' : '#e5d8ff'), 1 - Math.pow(0.001, delta))
    }
  })

  return (
    <group ref={groupRef} position={position}>
      {/* soft shadow to separate from background */}
      <mesh geometry={borderGeo} position={[0.02, -0.02, -0.01]} rotation={[0, 0, 0]}>
        <meshBasicMaterial
          color="#000000"
          transparent
          opacity={0.2}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      {/* border glow */}
      <mesh geometry={borderGeo} position={[0, 0, 0.005]}>
        <meshBasicMaterial
          color={done ? '#7c6dd6' : hovered ? '#d0b4ff' : '#b58cff'}
          transparent
          opacity={done ? 0.12 : hovered ? 0.28 : 0.2}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
          fog={false}
        />
      </mesh>
      <mesh
        geometry={geo}
        onPointerOver={(e) => {
          e.stopPropagation()
          document.body.style.cursor = 'pointer'
          setHovered(true)
        }}
        onPointerOut={(e) => {
          e.stopPropagation()
          document.body.style.cursor = 'auto'
          setHovered(false)
        }}
        onClick={(e) => {
          e.stopPropagation()
          onToggle()
        }}
      >
        <meshPhysicalMaterial
          ref={matRef}
          transparent
          opacity={0.0}
          transmission={0.85}
          thickness={0.5}
          ior={1.35}
          roughness={0.28}
          metalness={0}
          clearcoat={0.35}
          clearcoatRoughness={0.22}
          color={done ? '#c8bef1' : '#e3d8ff'}
          emissive="#b58cff"
          emissiveIntensity={0.18}
          depthWrite={false}
          fog={false}
        />
      </mesh>
      <Text
        position={[-0.58, 0.12, 0.02]}
        fontSize={0.085}
        color={done ? 'rgba(232,226,248,0.82)' : 'rgba(246,243,255,0.96)'}
        anchorX="left"
        anchorY="middle"
        maxWidth={1.08}
      >
        {text}
      </Text>
      <Text
        position={[0.58, 0.22, 0.03]}
        fontSize={0.06}
        color={deleteHovered ? 'rgba(255,240,248,0.98)' : 'rgba(235,228,255,0.78)'}
        anchorX="center"
        anchorY="middle"
        onClick={(e) => {
          e.stopPropagation()
          onDelete()
        }}
      >
        ✕
      </Text>
      <mesh
        visible={false}
        position={[0.58, 0.22, 0.03]}
        onPointerOver={(e) => {
          e.stopPropagation()
          document.body.style.cursor = 'pointer'
          setDeleteHovered(true)
        }}
        onPointerOut={(e) => {
          e.stopPropagation()
          document.body.style.cursor = 'auto'
          setDeleteHovered(false)
        }}
        onClick={(e) => {
          e.stopPropagation()
          onDelete()
        }}
      >
        <planeGeometry args={[0.24, 0.24]} />
      </mesh>
    </group>
  )
}

function HeartWorld() {
  const { setSelectedId } = useUniverse()
  const { camera } = useThree()
  useEffect(() => {
    camera.position.set(0, 0.9, 3.3)
    camera.lookAt(0, 0.2, 0)
  }, [camera])

  return (
    <WorldEnvironment background="#140727" fogNear={48} fogFar={180} starCount={620}>
      <Text position={[0, 1.1, -0.9]} fontSize={0.18} color="#f6f4ff" anchorX="center" anchorY="middle">
        Heart World
      </Text>
      <Text position={[0, 0.68, -0.9]} fontSize={0.1} color="#ffe7fb" anchorX="center" anchorY="middle">
        A space for connection and emotion
      </Text>
      <group position={[1.9, 1.35, -2.25]} onClick={() => setSelectedId(null)}>
        <mesh visible={false}>
          <boxGeometry args={[0.6, 0.25, 0.2]} />
        </mesh>
      </group>
    </WorldEnvironment>
  )
}

function MemoryImageView({
  memory,
  anchorPos,
  active,
  onClose,
}: {
  memory: MemoryItem
  anchorPos: THREE.Vector3
  active: boolean
  onClose: () => void
}) {
  const alphaMap = useMemo(() => makeSoftAlphaTexture(256), [])

  const texture = useMemo(() => {
    if (memory.imageDataUrl) {
      const t = new THREE.TextureLoader().load(memory.imageDataUrl)
      t.colorSpace = THREE.SRGBColorSpace
      return t
    }
    return makePlaceholderImageTexture('Memory')
  }, [memory.imageDataUrl])

  const groupRef = useRef<THREE.Group>(null)
  const [opacity, setOpacity] = useState(active ? 1 : 0)
  const opacityRef = useRef(0)

  useEffect(() => {
    opacityRef.current = active ? 1 : 0
    setOpacity(active ? 1 : 0)
  }, [active])

  useFrame((_, delta) => {
    if (!active) {
      opacityRef.current = THREE.MathUtils.lerp(opacityRef.current, 0, 1 - Math.pow(0.001, delta))
    } else {
      opacityRef.current = THREE.MathUtils.lerp(opacityRef.current, 1, 1 - Math.pow(0.001, delta))
    }
    setOpacity(opacityRef.current)

    if (groupRef.current) {
      groupRef.current.scale.setScalar(THREE.MathUtils.lerp(groupRef.current.scale.x, active ? 1 : 0.96, 1 - Math.pow(0.001, delta)))
    }
  })

  const msg = memory.message.length > 120 ? `${memory.message.slice(0, 120)}…` : memory.message

  return (
    <group ref={groupRef} position={[anchorPos.x, anchorPos.y, anchorPos.z]} onClick={(e) => e.stopPropagation()}>
      <mesh onClick={onClose}>
        <planeGeometry args={[1.35, 0.86]} />
        <meshBasicMaterial
          map={texture ?? undefined}
          alphaMap={alphaMap ?? undefined}
          transparent
          depthWrite={false}
          toneMapped={false}
          opacity={0.88 * opacity}
          alphaTest={0.01}
          blending={THREE.NormalBlending}
          color="#ffffff"
        />
      </mesh>
      {/* Minimal soft text (3D) */}
      <Text
        position={[0, 0.56, 0.02]}
        fontSize={0.09}
        color="#f6f4ff"
        anchorX="center"
        anchorY="middle"
        fillOpacity={0.95 * opacity}
      >
        {memory.date}
      </Text>
      <Text
        position={[0, 0.38, 0.02]}
        fontSize={0.055}
        color="#f6f4ff"
        anchorX="center"
        anchorY="middle"
        maxWidth={1.25}
        fillOpacity={0.86 * opacity}
      >
        {msg}
      </Text>

      <Text position={[0, -0.38, 0.02]} fontSize={0.045} color="#cfc7ff" anchorX="center" anchorY="middle" fillOpacity={0.55 * opacity}>
        Click image to return
      </Text>
    </group>
  )
}

function MemoryWorld() {
  const { memories, activeMemoryId, openMemory, closeMemoryView, setSelectedId } = useUniverse()
  const starMemories = useMemo(() => memories.filter((m) => m.isSpecial), [memories])
  const tunnelMemories = useMemo(() => memories.filter((m) => !m.isSpecial), [memories])

  const [system, setSystem] = useState<'stars' | 'tunnel'>('stars')

  const activeMemory = useMemo(() => {
    if (!activeMemoryId) return null
    return memories.find((m) => m.id === activeMemoryId) ?? null
  }, [activeMemoryId, memories])

  const memoryOpen = activeMemory !== null

  const { camera } = useThree()
  const camTargetPosRef = useRef<THREE.Vector3>(camera.position.clone())
  const camTargetLookRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 0.2, -1))

  const anchorPos = useMemo(() => {
    if (!activeMemoryId) return new THREE.Vector3(0, 0.2, -1.95)
    if (system === 'stars') {
      const items = starMemories.length ? starMemories : tunnelMemories.slice(0, 3)
      const idx = items.findIndex((m) => m.id === activeMemoryId)
      if (idx < 0) return new THREE.Vector3(0, 0.2, -1.95)
      const a = (idx / Math.max(1, items.length)) * Math.PI * 2
      const r = 1.25
      return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * 0.35 + 0.1, Math.sin(a) * r * 0.55)
    }
    const idx = tunnelMemories.findIndex((m) => m.id === activeMemoryId)
    if (idx < 0) return new THREE.Vector3(0, 0.2, -1.95)
    const z = -2.0 - idx * 0.95
    const x = Math.sin(idx * 0.75) * 0.65
    const y = Math.cos(idx * 0.46) * 0.1 + 0.12
    return new THREE.Vector3(x, y, z)
  }, [activeMemoryId, system, starMemories, tunnelMemories])

  useEffect(() => {
    if (memoryOpen) {
      camTargetLookRef.current = anchorPos.clone()
      camTargetPosRef.current = anchorPos.clone().add(new THREE.Vector3(0, 0.65, 2.2))
    } else {
      camTargetPosRef.current = new THREE.Vector3(0, 0.3, 3.2)
      camTargetLookRef.current = new THREE.Vector3(0, 0.1, 0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memoryOpen, anchorPos])

  useFrame((_, delta) => {
    camera.position.lerp(camTargetPosRef.current, 1 - Math.pow(0.001, delta))
    camera.lookAt(camTargetLookRef.current)
  })

  const [hoverStarId, setHoverStarId] = useState<string | null>(null)

  const starLayout = useMemo(() => {
    const items = starMemories.length ? starMemories : tunnelMemories.slice(0, 3)
    return items.map((m, i) => {
      const a = (i / Math.max(1, items.length)) * Math.PI * 2
      const r = 1.25
      return {
        memory: m,
        pos: new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * 0.35 + 0.1, Math.sin(a) * r * 0.55),
      }
    })
  }, [starMemories, tunnelMemories])

  const exit = () => {
    closeMemoryView()
    setSelectedId(null)
  }

  return (
    <WorldEnvironment background="#02040f" fogNear={memoryOpen ? 10 : 18} fogFar={memoryOpen ? 95 : 150} starCount={memoryOpen ? 900 : 1600}>
      <ambientLight intensity={0.35} />
      <directionalLight intensity={0.18} position={[1.6, 2.2, 1.2]} />

      {/* Portal switch (no popup; in-world ring) */}
      <PortalRing system={system} onSwitch={setSystem} />

      {/* Stars system */}
      {system === 'stars' &&
        starLayout.map((s) => (
          <MemoryStar
            key={s.memory.id}
            position={s.pos}
            memory={s.memory}
            active={activeMemoryId === s.memory.id}
            hovered={hoverStarId === s.memory.id}
            onHover={(v) => setHoverStarId(v ? s.memory.id : null)}
            onClick={() => openMemory(s.memory.id)}
          />
        ))}

      {/* Tunnel system */}
      {system === 'tunnel' && (
        <MemoryTunnel
          memories={tunnelMemories}
          activeMemoryId={activeMemoryId}
          onClickMemory={(id) => openMemory(id)}
        />
      )}

      {/* Memory image view (soft-edged plane, blurred atmosphere in the world itself) */}
      {activeMemory ? (
        <MemoryImageView
          memory={activeMemory}
          anchorPos={anchorPos}
          active={memoryOpen}
          onClose={() => {
            closeMemoryView()
            // keep system; background returns gradually because the world remains mounted
          }}
        />
      ) : null}

      {/* Subtle return hint */}
      <Text position={[0, -0.45, -1.6]} fontSize={0.06} color="#d9d0ff" anchorX="center" anchorY="middle" fillOpacity={0.75}>
        Click the image to return • Exit in your gesture (top-right)
      </Text>

      {/* Exit hitbox (in-world, invisible) */}
      <group position={[1.9, 1.35, -2.25]} onClick={exit}>
        <mesh visible={false}>
          <boxGeometry args={[0.6, 0.25, 0.2]} />
        </mesh>
      </group>
    </WorldEnvironment>
  )
}

function MemoryStar({
  position,
  memory,
  active,
  hovered,
  onHover,
  onClick,
}: {
  position: THREE.Vector3
  memory: MemoryItem
  active: boolean
  hovered: boolean
  onHover: (v: boolean) => void
  onClick: () => void
}) {
  const ref = useRef<THREE.Mesh>(null)

  useFrame((_, delta) => {
    if (!ref.current) return
    const target = active ? 1.8 : hovered ? 1.35 : 1.0
    const s = ref.current.scale.x
    const next = THREE.MathUtils.lerp(s, target, 1 - Math.pow(0.001, delta))
    ref.current.scale.setScalar(next)
  })

  useFrame((state) => {
    if (!ref.current) return
    const t = state.clock.getElapsedTime()
    ref.current.position.y = position.y + Math.sin(t * 0.8 + memory.id.length) * 0.02
    ref.current.rotation.y = t * 0.25
  })

  return (
    <mesh
      ref={ref}
      position={[position.x, position.y, position.z]}
      onPointerOver={() => onHover(true)}
      onPointerOut={() => onHover(false)}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
    >
      <sphereGeometry args={[active ? 0.11 : 0.09, 16, 16]} />
      <meshBasicMaterial
        toneMapped={false}
        color={active ? '#fff1c7' : '#fff5e6'}
        transparent
        opacity={hovered || active ? 0.98 : 0.7}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  )
}

function MemoryTunnel({
  memories,
  activeMemoryId,
  onClickMemory,
}: {
  memories: MemoryItem[]
  activeMemoryId: string | null
  onClickMemory: (id: string) => void
}) {
  const alphaMap = useMemo(() => makeSoftAlphaTexture(256), [])
  const textures = useMemo(() => {
    return memories.map((m) => {
      if (m.imageDataUrl) {
        const t = new THREE.TextureLoader().load(m.imageDataUrl)
        t.colorSpace = THREE.SRGBColorSpace
        return t
      }
      return makePlaceholderImageTexture('Memory')
    })
  }, [memories])

  const objectsRef = useRef<THREE.Mesh[]>([])
  useFrame((state, delta) => {
    // very subtle drift to feel alive
    const drift = (Math.sin(state.clock.getElapsedTime() * 0.22) * delta) / 20
    for (let i = 0; i < memories.length; i += 1) {
      const m = objectsRef.current[i]
      if (m) m.rotation.y += drift
    }
  })

  return (
    <group>
      {memories.map((m, i) => {
        const z = -2.0 - i * 0.95
        const x = Math.sin(i * 0.75) * 0.65
        const y = Math.cos(i * 0.46) * 0.1 + 0.12
        const active = activeMemoryId === m.id
        return (
          <group
            key={m.id}
            position={[x, y, z]}
            onClick={(e) => {
              e.stopPropagation()
              onClickMemory(m.id)
            }}
          >
            <mesh
              ref={(el) => {
                if (!el) return
                objectsRef.current[i] = el
              }}
              scale={[active ? 1.14 : 1, active ? 1.14 : 1, 1]}
            >
              <planeGeometry args={[0.65, 0.42]} />
              <meshBasicMaterial
                map={textures[i] ?? undefined}
                alphaMap={alphaMap ?? undefined}
                transparent
                depthWrite={false}
                toneMapped={false}
                opacity={active ? 0.95 : 0.75}
                alphaTest={0.01}
              />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

function PortalRing({ system, onSwitch }: { system: 'stars' | 'tunnel'; onSwitch: (v: 'stars' | 'tunnel') => void }) {
  const ringRef = useRef<THREE.Mesh>(null)
  useFrame((state, delta) => {
    if (!ringRef.current) return
    ringRef.current.rotation.y += delta * 0.6
    ringRef.current.position.y = 0.35 + Math.sin(state.clock.getElapsedTime() * 0.8) * 0.03
  })

  return (
    <group position={[-1.8, 0.55, -1.2]}>
      <mesh
        ref={ringRef}
        onClick={(e) => {
          e.stopPropagation()
          onSwitch(system === 'stars' ? 'tunnel' : 'stars')
        }}
      >
        <torusKnotGeometry args={[0.14, 0.055, 90, 8]} />
        <meshStandardMaterial
          color={system === 'stars' ? '#cbb7ff' : '#7ae6ff'}
          emissive={system === 'stars' ? '#7b62ff' : '#00d2ff'}
          emissiveIntensity={system === 'stars' ? 0.9 : 1.1}
          roughness={0.35}
          metalness={0.05}
        />
      </mesh>
      <Text position={[0, -0.22, 0.05]} fontSize={0.06} color="#f1ecff" anchorX="center" anchorY="middle" fillOpacity={0.9}>
        {system === 'stars' ? 'Memory Tunnel' : 'Memory Stars'}
      </Text>
    </group>
  )
}

function EarthToStudyWorld() {
  const { setSelectedId } = useUniverse()
  const { camera } = useThree()
  useEffect(() => {
    camera.position.set(0, 0.9, 3.3)
    camera.lookAt(0, 0.2, 0)
  }, [camera])
  return (
    <WorldEnvironment background="#04000f" fogNear={18} fogFar={150} starCount={900}>
      <ambientLight intensity={0.35} />
      <Text position={[0, 1.05, -0.9]} fontSize={0.18} color="#ffe7fb" anchorX="center" anchorY="middle">
        Earth To Study World
      </Text>
      <Text position={[0, 0.68, -0.9]} fontSize={0.1} color="#ffd0f3" anchorX="center" anchorY="middle">
        If you feel sad… I am here.
      </Text>
      <group position={[1.9, 1.35, -2.25]} onClick={() => setSelectedId(null)}>
        <mesh visible={false}>
          <boxGeometry args={[0.6, 0.25, 0.2]} />
        </mesh>
      </group>
    </WorldEnvironment>
  )
}

function EntertainmentWorld() {
  const { setSelectedId } = useUniverse()
  const { camera } = useThree()
  useEffect(() => {
    camera.position.set(0, 0.9, 3.3)
    camera.lookAt(0, 0.2, 0)
  }, [camera])
  return (
    <WorldEnvironment background="#040018" fogNear={18} fogFar={150} starCount={1100}>
      <ambientLight intensity={0.35} />
      <Text position={[0, 1.1, -0.9]} fontSize={0.18} color="#efeaff" anchorX="center" anchorY="middle">
        Fun Space
      </Text>
      <Text position={[0, 0.68, -0.9]} fontSize={0.1} color="#b8a6ff" anchorX="center" anchorY="middle">
        Float gently. Choose something cozy.
      </Text>
      <group position={[1.9, 1.35, -2.25]} onClick={() => setSelectedId(null)}>
        <mesh visible={false}>
          <boxGeometry args={[0.6, 0.25, 0.2]} />
        </mesh>
      </group>
    </WorldEnvironment>
  )
}

function SecretWorld() {
  const { setSelectedId, isSecretUnlocked } = useUniverse()
  const { camera } = useThree()
  useEffect(() => {
    camera.position.set(0, 0.9, 3.3)
    camera.lookAt(0, 0.2, 0)
  }, [camera])

  return (
    <WorldEnvironment background="#020008" fogNear={14} fogFar={160} starCount={650}>
      <ambientLight intensity={0.28} />
      <Text position={[0, 1.1, -0.9]} fontSize={0.18} color="#f6f4ff" anchorX="center" anchorY="middle">
        Final Surprise
      </Text>
      {isSecretUnlocked ? (
        <Text position={[0, 0.68, -0.9]} fontSize={0.1} color="#ffe7fb" anchorX="center" anchorY="middle">
          This universe was built for you.
        </Text>
      ) : (
        <Text position={[0, 0.68, -0.9]} fontSize={0.1} color="#cfc7ff" anchorX="center" anchorY="middle">
          Locked… waiting softly.
        </Text>
      )}
      <group position={[1.9, 1.35, -2.25]} onClick={() => setSelectedId(null)}>
        <mesh visible={false}>
          <boxGeometry args={[0.6, 0.25, 0.2]} />
        </mesh>
      </group>
    </WorldEnvironment>
  )
}

export function PlanetWorldExperience({ planet }: PlanetWorldExperienceProps) {
  const { setSelectedId, closeMemoryView } = useUniverse()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Escape') return
      closeMemoryView()
      setSelectedId(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [closeMemoryView, setSelectedId])

  if (planet === 'earth') return <EarthToStudyWorld />
  if (planet === 'memory') return <MemoryWorld />
  if (planet === 'heart') return <HeartWorld />
  if (planet === 'entertainment') return <EntertainmentWorld />
  return <SecretWorld />
}


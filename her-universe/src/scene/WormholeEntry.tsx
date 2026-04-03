import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from 'three'
import { useUniverse } from '../UniverseContext'
import galaxy3Url from '../assets/images/galaxy3.jpg'

type WormholeExperienceProps = {
  onComplete: () => void
}

function easeInOutPower(t: number, power: number) {
  if (t <= 0) return 0
  if (t >= 1) return 1
  const p = power
  if (t < 0.5) return 0.5 * Math.pow(t * 2, p)
  return 1 - 0.5 * Math.pow(2 - t * 2, p)
}

export function WormholeExperience({ onComplete }: WormholeExperienceProps) {
  const { camera } = useThree()
  const { setIsWormholeWarping } = useUniverse()

  const meshRef = useRef<THREE.Mesh>(null)
  const pickPositionRef = useRef({ x: 0.5, y: 0.5 })
  const warpParamsRef = useRef({
    offsetX: 0,
    offsetY: 0,
    repeatX: 10,
    repeatY: 4,
    cameraShake: 0,
  })

  const runningRef = useRef(false)
  const finishedRef = useRef(false)
  const warpStartMsRef = useRef<number | null>(null)

  const curve = useMemo(() => {
    const points: THREE.Vector3[] = []
    for (let i = 0; i < 5; i += 1) {
      points.push(new THREE.Vector3(0, 0, 3 * (i / 4)))
    }
    points[4].y = -0.06
    return new THREE.CatmullRomCurve3(points)
  }, [])

  // Higher segment density keeps the tunnel smooth during warp (avoids "pipeline" banding).
  const tubeGeometry = useMemo(() => new THREE.TubeGeometry(curve, 180, 0.02, 96, false), [curve])
  const originalTubeGeometry = useMemo(() => tubeGeometry.clone(), [tubeGeometry])
  const splineGeometry = useMemo(() => new THREE.BufferGeometry(), [])

  const tunnelTexture = useMemo(() => {
    const tex = new THREE.TextureLoader().load(galaxy3Url)
    tex.colorSpace = SRGBColorSpace
    tex.wrapS = THREE.MirroredRepeatWrapping
    tex.wrapT = THREE.MirroredRepeatWrapping
    tex.minFilter = LinearMipmapLinearFilter
    tex.magFilter = LinearFilter
    tex.repeat.set(warpParamsRef.current.repeatX, warpParamsRef.current.repeatY)
    tex.offset.set(warpParamsRef.current.offsetX, warpParamsRef.current.offsetY)
    return tex
  }, [])

  useEffect(() => {
    // Match original galaxy-portal camera: fov 15, positioned at origin, looking into tunnel.
    const cam = camera as THREE.PerspectiveCamera
    if (cam.isPerspectiveCamera) {
      cam.fov = 15
      cam.near = 0.01
      cam.far = 2000
    }
    camera.position.set(0, 0, 0)
    camera.lookAt(0, 0, 5)
    camera.updateProjectionMatrix()
  }, [camera])

  const starGeo = useMemo(() => {
    const n = 1600
    const pos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const u = Math.sin(i * 12.9898) * 43758.5453
      const v = Math.sin(i * 78.233) * 12345.678
      const w = Math.sin(i * 37.719) * 54321.123
      const uu = u - Math.floor(u)
      const vv = v - Math.floor(v)
      const ww = w - Math.floor(w)
      const radius = 22 + uu * 95
      const theta = vv * Math.PI * 2
      const phi = Math.acos(2 * ww - 1)
      pos[i * 3] = radius * Math.sin(phi) * Math.cos(theta)
      pos[i * 3 + 1] = radius * Math.cos(phi)
      pos[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    return g
  }, [])

  // Freeze tunnel shape at center (no mouse warping) for a clean, stable wormhole.
  useEffect(() => {
    pickPositionRef.current.x = 0.5
    pickPositionRef.current.y = 0.5
  }, [])

  const updateMaterialOffset = () => {
    tunnelTexture.offset.x = warpParamsRef.current.offsetX
    tunnelTexture.offset.y = warpParamsRef.current.offsetY
    tunnelTexture.repeat.x = warpParamsRef.current.repeatX
    tunnelTexture.repeat.y = warpParamsRef.current.repeatY
  }

  const updateCurve = (delta: number) => {
    curve.points[2].x = curve.points[4].x = 0.6 * (1 - pickPositionRef.current.x) - 0.3
    curve.points[2].y = curve.points[4].y = 0.6 * (1 - pickPositionRef.current.y) - 0.3
    const points = curve.getPoints(70)
    splineGeometry.setFromPoints(points)

    const tubePosition = tubeGeometry.getAttribute('position') as THREE.BufferAttribute
    const originalTubePosition = originalTubeGeometry.getAttribute('position') as THREE.BufferAttribute
    const splinePosition = splineGeometry.getAttribute('position') as THREE.BufferAttribute
    const tick = 1000 / 60
    const segmentPoints = tubePosition.count / splinePosition.count
    const lerp = Math.min(1, delta / tick / 10)
    const vertex = new THREE.Vector3()
    const originalVertex = new THREE.Vector3()
    const splineVertex = new THREE.Vector3()

    for (let i = 0; i < tubePosition.count; i += 1) {
      vertex.fromBufferAttribute(tubePosition, i)
      originalVertex.fromBufferAttribute(originalTubePosition, i)
      const index = Math.floor(i / segmentPoints)
      splineVertex.fromBufferAttribute(splinePosition, index)
      tubePosition.setX(i, vertex.x + (originalVertex.x + splineVertex.x - vertex.x) * lerp)
      tubePosition.setY(i, vertex.y + (originalVertex.y + splineVertex.y - vertex.y) * lerp)
    }
    tubePosition.needsUpdate = true
  }

  useEffect(() => {
    updateCurve(Infinity)
    updateMaterialOffset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return
      if (runningRef.current || finishedRef.current) return
      e.preventDefault()
      runningRef.current = true
      warpStartMsRef.current = performance.now()
      setIsWormholeWarping(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setIsWormholeWarping])

  useFrame(() => {
    if (finishedRef.current) return
    warpParamsRef.current.offsetY += 0.0005
    updateMaterialOffset()

    if (runningRef.current) {
      updateCurve(5)
      const elapsedSec = warpStartMsRef.current ? (performance.now() - warpStartMsRef.current) / 1000 : 0

      if (elapsedSec <= 4) {
        warpParamsRef.current.repeatX = 10 + (0.3 - 10) * (elapsedSec / 4)
      } else if (elapsedSec <= 7) {
        warpParamsRef.current.repeatX = 0.3
      }

      if (elapsedSec <= 12) {
        warpParamsRef.current.offsetX = 8 * easeInOutPower(elapsedSec / 12, 2)
      } else {
        warpParamsRef.current.offsetX = 8
      }

      if (elapsedSec >= 7 && elapsedSec <= 13) {
        const t = (elapsedSec - 7) / 6
        warpParamsRef.current.repeatX = 0.3 + (10 - 0.3) * easeInOutPower(t, 2)
      }
      updateMaterialOffset()

      // Keep camera centered and steady; just ensure it keeps looking into the tunnel.
      camera.position.set(0, 0, 0)
      camera.lookAt(0, 0, 5)

      const fadeT = Math.min(1, Math.max(0, (elapsedSec - 11.2) / 1.8))
      const mat = meshRef.current?.material as THREE.MeshBasicMaterial | undefined
      if (mat) mat.opacity = 0.98 * (1 - fadeT)

      if (elapsedSec >= 13 && !finishedRef.current) {
        finishedRef.current = true
        runningRef.current = false
        warpParamsRef.current.offsetX = 0
        warpParamsRef.current.repeatX = 10
        window.setTimeout(() => {
          setIsWormholeWarping(false)
          onComplete()
        }, 420)
      }
    }
  })

  return (
    <>
      <color attach="background" args={['#020316']} />
      <fog attach="fog" args={['#020316', 2.8, 16]} />
      <ambientLight intensity={0.03} />

      <points geometry={starGeo} renderOrder={-3}>
        <pointsMaterial color="#a8d9ff" size={0.04} transparent opacity={0.42} sizeAttenuation depthWrite={false} />
      </points>

      <mesh ref={meshRef} geometry={tubeGeometry}>
        <meshBasicMaterial map={tunnelTexture} side={THREE.BackSide} toneMapped={false} transparent opacity={0.98} depthWrite={false} />
      </mesh>
    </>
  )
}

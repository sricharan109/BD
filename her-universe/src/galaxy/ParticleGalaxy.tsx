import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useControls } from 'leva'
import { useMemo, useRef } from 'react'

function buildGalaxyAttributes(params: {
  count: number
  radius: number
  branches: number
  spin: number
  randomness: number
  randomnessPower: number
  insideColor: string
  outsideColor: string
}) {
  const positions = new Float32Array(params.count * 3)
  const colors = new Float32Array(params.count * 3)
  const colorInside = new THREE.Color(params.insideColor)
  const colorOutside = new THREE.Color(params.outsideColor)

  for (let i = 0; i < params.count; i++) {
    const i3 = i * 3
    const radius = Math.random() * params.radius
    const spinAngle = radius * params.spin
    const branchAngle = ((i % params.branches) / params.branches) * Math.PI * 2

    const randomX =
      Math.pow(Math.random(), params.randomnessPower) *
      (Math.random() < 0.5 ? 1 : -1) *
      params.randomness *
      radius
    const randomY =
      Math.pow(Math.random(), params.randomnessPower) *
      (Math.random() < 0.5 ? 1 : -1) *
      params.randomness *
      radius
    const randomZ =
      Math.pow(Math.random(), params.randomnessPower) *
      (Math.random() < 0.5 ? 1 : -1) *
      params.randomness *
      radius

    positions[i3] = Math.cos(branchAngle + spinAngle) * radius + randomX
    positions[i3 + 1] = randomY
    positions[i3 + 2] = Math.sin(branchAngle + spinAngle) * radius + randomZ

    const mixedColor = colorInside.clone().lerp(colorOutside, radius / params.radius)
    colors[i3] = mixedColor.r
    colors[i3 + 1] = mixedColor.g
    colors[i3 + 2] = mixedColor.b
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geometry
}

export function ParticleGalaxy() {
  const particlesRef = useRef<THREE.Points>(null)

  const p = useControls('Particle galaxy', {
    count: { value: 80000, min: 2000, max: 200000, step: 1000 },
    size: { value: 0.012, min: 0.002, max: 0.08, step: 0.001 },
    radius: { value: 6, min: 1, max: 20, step: 0.1 },
    branches: { value: 4, min: 2, max: 12, step: 1 },
    spin: { value: 1.25, min: -5, max: 5, step: 0.05 },
    randomness: { value: 0.3, min: 0, max: 2, step: 0.05 },
    randomnessPower: { value: 3, min: 1, max: 10, step: 0.1 },
    insideColor: '#ff6030',
    outsideColor: '#1b3984',
    animate: true,
    mouse: false,
    /** Slight tilt so the disc reads nicely with your sun + planets */
    tiltX: { value: 0.35, min: -1.2, max: 1.2, step: 0.02 },
  })

  const {
    count,
    radius,
    branches,
    spin,
    randomness,
    randomnessPower,
    insideColor,
    outsideColor,
  } = p

  const geometry = useMemo(
    () =>
      buildGalaxyAttributes({
        count,
        radius,
        branches,
        spin,
        randomness,
        randomnessPower,
        insideColor,
        outsideColor,
      }),
    [count, radius, branches, spin, randomness, randomnessPower, insideColor, outsideColor],
  )

  useFrame((state) => {
    const mesh = particlesRef.current
    if (!mesh) return

    if (p.mouse) {
      mesh.rotation.x = THREE.MathUtils.lerp(mesh.rotation.x, state.pointer.y * 0.35, 0.15)
      mesh.rotation.y = THREE.MathUtils.lerp(
        mesh.rotation.y,
        -state.pointer.x * 0.9 + (p.animate ? state.clock.getElapsedTime() * 0.05 : 0),
        0.15,
      )
    } else if (p.animate) {
      mesh.rotation.y = state.clock.getElapsedTime() * 0.05
    }
  })

  return (
    <group rotation={[p.tiltX, 0, 0]}>
      <points ref={particlesRef} geometry={geometry} renderOrder={-1}>
        <pointsMaterial
          size={p.size}
          sizeAttenuation
          depthWrite={false}
          vertexColors
          blending={THREE.AdditiveBlending}
          transparent
          opacity={0.92}
          toneMapped={false}
        />
      </points>
    </group>
  )
}

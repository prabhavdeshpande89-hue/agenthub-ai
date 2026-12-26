import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useTheme } from '../../services/themeStore'

export type ShieldVisualState = 'idle' | 'scanning' | 'pass' | 'warn' | 'fail'

interface SecurityShield3DProps {
  state: ShieldVisualState
  onWebGLError: () => void
}

const STATE_HEX: Record<ShieldVisualState, { primary: number; secondary: number }> = {
  idle: { primary: 0x3b82f6, secondary: 0x8b5cf6 },
  scanning: { primary: 0x06b6d4, secondary: 0x3b82f6 },
  pass: { primary: 0x10b981, secondary: 0x14b8a6 },
  warn: { primary: 0xf59e0b, secondary: 0xf97316 },
  fail: { primary: 0xf43f5e, secondary: 0xef4444 },
}

export default function SecurityShield3D({ state, onWebGLError }: SecurityShield3DProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const stateRef = useRef<ShieldVisualState>(state)
  const onErrorRef = useRef(onWebGLError)
  const { isDark } = useTheme()

  useEffect(() => {
    stateRef.current = state
  }, [state])

  useEffect(() => {
    onErrorRef.current = onWebGLError
  }, [onWebGLError])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    } catch {
      onErrorRef.current()
      return
    }

    const width = Math.max(160, container.clientWidth)
    const height = Math.max(140, container.clientHeight)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.setClearColor(0x000000, 0)
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 50)
    camera.position.set(0, 0.15, 5.2)

    const ambient = new THREE.AmbientLight(0xffffff, isDark ? 0.75 : 1.05)
    scene.add(ambient)
    const keyLight = new THREE.DirectionalLight(0xffffff, isDark ? 1.5 : 1.25)
    keyLight.position.set(4, 5, 5)
    scene.add(keyLight)
    const rimLight = new THREE.PointLight(0x8b5cf6, isDark ? 2.2 : 1.1, 14)
    rimLight.position.set(-3.5, -1, 2)
    scene.add(rimLight)

    const root = new THREE.Group()
    scene.add(root)

    // Extruded faceted shield geometry
    const shape = new THREE.Shape()
    shape.moveTo(0, 1.08)
    shape.quadraticCurveTo(0.55, 0.96, 0.88, 0.72)
    shape.lineTo(0.82, -0.05)
    shape.quadraticCurveTo(0.68, -0.78, 0, -1.14)
    shape.quadraticCurveTo(-0.68, -0.78, -0.82, -0.05)
    shape.lineTo(-0.88, 0.72)
    shape.quadraticCurveTo(-0.55, 0.96, 0, 1.08)

    const shieldGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 3,
      curveSegments: 16,
    })
    shieldGeo.center()

    const shieldMat = new THREE.MeshPhysicalMaterial({
      color: STATE_HEX[stateRef.current].primary,
      emissive: STATE_HEX[stateRef.current].primary,
      emissiveIntensity: isDark ? 0.34 : 0.16,
      metalness: 0.42,
      roughness: 0.22,
      clearcoat: 0.7,
      clearcoatRoughness: 0.18,
      transparent: true,
      opacity: 0.92,
    })
    const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat)
    root.add(shieldMesh)

    // Inner wire lattice for holographic depth
    const wireGeo = new THREE.EdgesGeometry(shieldGeo, 20)
    const wireMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: isDark ? 0.48 : 0.6,
    })
    const wireMesh = new THREE.LineSegments(wireGeo, wireMat)
    wireMesh.scale.setScalar(1.015)
    root.add(wireMesh)

    // Center crystal core + check emblem ring
    const coreGeo = new THREE.OctahedronGeometry(0.28, 0)
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: STATE_HEX[stateRef.current].secondary,
      emissiveIntensity: 0.85,
      roughness: 0.15,
      metalness: 0.5,
    })
    const coreMesh = new THREE.Mesh(coreGeo, coreMat)
    coreMesh.position.z = 0.26
    root.add(coreMesh)

    // Dual orbital rings
    const ring1Geo = new THREE.TorusGeometry(1.48, 0.022, 12, 72)
    const ring1Mat = new THREE.MeshBasicMaterial({
      color: STATE_HEX[stateRef.current].primary,
      transparent: true,
      opacity: isDark ? 0.68 : 0.52,
    })
    const ring1 = new THREE.Mesh(ring1Geo, ring1Mat)
    ring1.rotation.x = Math.PI / 2.6
    ring1.rotation.y = 0.35
    scene.add(ring1)

    const ring2Geo = new THREE.TorusGeometry(1.78, 0.016, 12, 72)
    const ring2Mat = new THREE.MeshBasicMaterial({
      color: STATE_HEX[stateRef.current].secondary,
      transparent: true,
      opacity: isDark ? 0.52 : 0.36,
    })
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat)
    ring2.rotation.x = Math.PI / 1.9
    ring2.rotation.z = -0.45
    scene.add(ring2)

    // Radar sweep ring (visible during scanning)
    const radarGeo = new THREE.RingGeometry(1.22, 1.32, 48, 1, 0, Math.PI * 0.75)
    const radarMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    })
    const radarMesh = new THREE.Mesh(radarGeo, radarMat)
    scene.add(radarMesh)

    // Orbiting particles
    const particleCount = 54
    const pPos = new Float32Array(particleCount * 3)
    for (let i = 0; i < particleCount; i++) {
      const r = 1.4 + Math.random() * 1.15
      const theta = Math.random() * Math.PI * 2
      const phi = (Math.random() - 0.5) * Math.PI * 0.85
      pPos[i * 3] = Math.cos(theta) * Math.cos(phi) * r
      pPos[i * 3 + 1] = Math.sin(phi) * r * 0.9
      pPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r
    }
    const pGeo = new THREE.BufferGeometry()
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3))
    const pMat = new THREE.PointsMaterial({
      color: isDark ? 0x60a5fa : 0x6366f1,
      size: 0.06,
      transparent: true,
      opacity: isDark ? 0.82 : 0.62,
    })
    const particles = new THREE.Points(pGeo, pMat)
    scene.add(particles)

    // Pointer interactive parallax tilt
    let pointerX = 0
    let pointerY = 0
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect()
      pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1
      pointerY = ((e.clientY - rect.top) / rect.height) * 2 - 1
    }
    const onPointerLeave = () => {
      pointerX = 0
      pointerY = 0
    }
    container.addEventListener('pointermove', onPointerMove)
    container.addEventListener('pointerleave', onPointerLeave)

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      const w = Math.max(160, entry.contentRect.width)
      const h = Math.max(140, entry.contentRect.height)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    })
    resizeObserver.observe(container)

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    let visible = true
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting)
      },
      { threshold: 0.05 },
    )
    intersectionObserver.observe(container)

    const targetPrimary = new THREE.Color()
    const targetSecondary = new THREE.Color()
    const clock = new THREE.Clock()
    let rafId = 0

    const animate = () => {
      rafId = window.requestAnimationFrame(animate)
      if (!visible || document.hidden) return

      const t = clock.getElapsedTime()
      const currentState = stateRef.current
      const palette = STATE_HEX[currentState]
      const isScanning = currentState === 'scanning'

      targetPrimary.setHex(palette.primary)
      targetSecondary.setHex(palette.secondary)
      shieldMat.color.lerp(targetPrimary, 0.08)
      shieldMat.emissive.lerp(targetPrimary, 0.08)
      ring1Mat.color.lerp(targetPrimary, 0.08)
      ring2Mat.color.lerp(targetSecondary, 0.08)
      coreMat.emissive.lerp(targetSecondary, 0.08)
      pMat.color.lerp(targetPrimary, 0.06)

      shieldMat.emissiveIntensity = isScanning
        ? 0.45 + Math.sin(t * 7) * 0.22
        : isDark
          ? 0.34
          : 0.16

      radarMat.opacity = isScanning ? 0.85 : 0

      if (!reducedMotion) {
        const speed = isScanning ? 2.4 : 0.65
        root.rotation.y += (Math.sin(t * 0.8) * 0.28 + pointerX * 0.45 - root.rotation.y) * 0.06
        root.rotation.x += (-pointerY * 0.22 - root.rotation.x) * 0.06
        root.position.y = Math.sin(t * 1.4) * 0.08

        coreMesh.rotation.y = t * speed * 1.4
        coreMesh.rotation.x = t * speed * 0.9

        ring1.rotation.z = t * speed * 0.65
        ring2.rotation.y = -t * speed * 0.5
        particles.rotation.y = t * (isScanning ? 0.42 : 0.11)
        particles.rotation.x = Math.sin(t * 0.25) * 0.12

        if (isScanning) {
          radarMesh.rotation.z = -t * 3.8
          const sc = 1 + Math.sin(t * 5) * 0.06
          radarMesh.scale.setScalar(sc)
        }
      }

      renderer.render(scene, camera)
    }

    animate()

    return () => {
      window.cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      container.removeEventListener('pointermove', onPointerMove)
      container.removeEventListener('pointerleave', onPointerLeave)
      shieldGeo.dispose()
      shieldMat.dispose()
      wireGeo.dispose()
      wireMat.dispose()
      coreGeo.dispose()
      coreMat.dispose()
      ring1Geo.dispose()
      ring1Mat.dispose()
      ring2Geo.dispose()
      ring2Mat.dispose()
      radarGeo.dispose()
      radarMat.dispose()
      pGeo.dispose()
      pMat.dispose()
      renderer.dispose()
    }
  }, [isDark])

  return (
    <div
      ref={containerRef}
      className="h-full w-full"
      role="img"
      aria-label={`Interactive 3D security shield showing ${state} state`}
    />
  )
}

import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useTheme } from '../../services/themeStore'

interface ObservabilityGlobe3DProps {
  activePending: boolean
  onWebGLError: () => void
}

export default function ObservabilityGlobe3D({
  activePending,
  onWebGLError,
}: ObservabilityGlobe3DProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const activeRef = useRef(activePending)
  const onErrorRef = useRef(onWebGLError)
  const { isDark } = useTheme()

  useEffect(() => {
    activeRef.current = activePending
  }, [activePending])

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
    const height = Math.max(130, container.clientHeight)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.setClearColor(0x000000, 0)
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 50)
    camera.position.set(0, 0.6, 5.1)

    const ambient = new THREE.AmbientLight(0xffffff, isDark ? 0.78 : 1.05)
    scene.add(ambient)
    const light = new THREE.PointLight(0x06b6d4, isDark ? 2.4 : 1.2, 16)
    light.position.set(3, 3, 4)
    scene.add(light)

    const group = new THREE.Group()
    scene.add(group)

    // Wireframe monitoring sphere core
    const sphereGeo = new THREE.IcosahedronGeometry(1.08, 1)
    const wireGeo = new THREE.WireframeGeometry(sphereGeo)
    const wireMat = new THREE.LineBasicMaterial({
      color: isDark ? 0x38bdf8 : 0x3b82f6,
      transparent: true,
      opacity: isDark ? 0.42 : 0.36,
    })
    const wireframe = new THREE.LineSegments(wireGeo, wireMat)
    group.add(wireframe)

    // Inner glowing nucleus
    const coreGeo = new THREE.SphereGeometry(0.32, 24, 24)
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x06b6d4,
      emissiveIntensity: isDark ? 0.75 : 0.42,
      roughness: 0.2,
      metalness: 0.4,
    })
    const core = new THREE.Mesh(coreGeo, coreMat)
    group.add(core)

    // Monitoring nodes placed on sphere vertices
    const nodeGeo = new THREE.SphereGeometry(0.085, 16, 16)
    const colors = [0x3b82f6, 0x06b6d4, 0x8b5cf6, 0x14b8a6]
    const nodeMats = colors.map(
      (hex) =>
        new THREE.MeshBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.95,
        }),
    )
    const nodeCoords: Array<[number, number, number]> = [
      [1.08, 0.2, 0.1],
      [-1.02, 0.35, 0.25],
      [0.25, 1.0, -0.3],
      [-0.2, -0.95, 0.45],
      [0.65, -0.45, 0.75],
      [-0.65, 0.48, -0.72],
    ]
    const nodeMeshes = nodeCoords.map((pos, i) => {
      const m = new THREE.Mesh(nodeGeo, nodeMats[i % nodeMats.length])
      m.position.set(pos[0], pos[1], pos[2])
      group.add(m)
      return m
    })

    // Signal wave ring + orbital rings
    const ring1Geo = new THREE.TorusGeometry(1.52, 0.018, 12, 72)
    const ring1Mat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: isDark ? 0.58 : 0.42,
    })
    const ring1 = new THREE.Mesh(ring1Geo, ring1Mat)
    ring1.rotation.x = Math.PI / 2.4
    group.add(ring1)

    const ring2Geo = new THREE.TorusGeometry(1.82, 0.014, 12, 72)
    const ring2Mat = new THREE.MeshBasicMaterial({
      color: 0x8b5cf6,
      transparent: true,
      opacity: isDark ? 0.48 : 0.34,
    })
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat)
    ring2.rotation.x = Math.PI / 1.85
    ring2.rotation.y = 0.5
    group.add(ring2)

    const waveGeo = new THREE.RingGeometry(1.12, 1.19, 48)
    const waveMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.35,
    })
    const waveRing = new THREE.Mesh(waveGeo, waveMat)
    waveRing.rotation.x = Math.PI / 2
    scene.add(waveRing)

    // Floating ambient data particles
    const pCount = 56
    const pPos = new Float32Array(pCount * 3)
    for (let i = 0; i < pCount; i++) {
      const r = 1.45 + Math.random() * 1.15
      const theta = Math.random() * Math.PI * 2
      const phi = (Math.random() - 0.5) * Math.PI * 0.9
      pPos[i * 3] = Math.cos(theta) * Math.cos(phi) * r
      pPos[i * 3 + 1] = Math.sin(phi) * r * 0.85
      pPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r
    }
    const pGeo = new THREE.BufferGeometry()
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3))
    const pMat = new THREE.PointsMaterial({
      color: isDark ? 0x38bdf8 : 0x6366f1,
      size: 0.055,
      transparent: true,
      opacity: isDark ? 0.8 : 0.55,
    })
    const particles = new THREE.Points(pGeo, pMat)
    scene.add(particles)

    let px = 0
    let py = 0
    const onMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect()
      px = ((e.clientX - rect.left) / rect.width) * 2 - 1
      py = ((e.clientY - rect.top) / rect.height) * 2 - 1
    }
    const onLeave = () => {
      px = 0
      py = 0
    }
    container.addEventListener('pointermove', onMove)
    container.addEventListener('pointerleave', onLeave)

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      const w = Math.max(160, entry.contentRect.width)
      const h = Math.max(130, entry.contentRect.height)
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

    const clock = new THREE.Clock()
    let raf = 0

    const animate = () => {
      raf = window.requestAnimationFrame(animate)
      if (!visible || document.hidden) return
      const t = clock.getElapsedTime()
      const speed = activeRef.current ? 2.1 : 0.55

      if (!reducedMotion) {
        group.rotation.y += (t * 0.25 * speed * 0.1 + px * 0.35 - group.rotation.y) * 0.04
        group.rotation.y = t * 0.22 * speed + px * 0.35
        group.rotation.x += (-py * 0.22 - group.rotation.x) * 0.06
        ring1.rotation.z = t * 0.5 * speed
        ring2.rotation.z = -t * 0.38 * speed
        particles.rotation.y = -t * 0.12 * speed

        const waveFrac = (t * (activeRef.current ? 0.95 : 0.38)) % 1
        waveRing.scale.setScalar(1 + waveFrac * 0.95)
        waveMat.opacity = (1 - waveFrac) * (activeRef.current ? 0.65 : 0.28)

        nodeMeshes.forEach((m, i) => {
          const s = 0.9 + Math.sin(t * 2.8 + i) * 0.18
          m.scale.setScalar(s)
        })
      }

      renderer.render(scene, camera)
    }
    animate()

    return () => {
      window.cancelAnimationFrame(raf)
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      container.removeEventListener('pointermove', onMove)
      container.removeEventListener('pointerleave', onLeave)
      sphereGeo.dispose()
      wireGeo.dispose()
      wireMat.dispose()
      coreGeo.dispose()
      coreMat.dispose()
      nodeGeo.dispose()
      nodeMats.forEach((m) => m.dispose())
      ring1Geo.dispose()
      ring1Mat.dispose()
      ring2Geo.dispose()
      ring2Mat.dispose()
      waveGeo.dispose()
      waveMat.dispose()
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
      aria-label="Ambient 3D monitoring network graphic"
    />
  )
}

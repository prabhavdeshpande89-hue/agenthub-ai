import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useTheme } from '../../services/themeStore'

interface ConfigNodes3DProps {
  byokReady: boolean
  onWebGLError: () => void
}

export default function ConfigNodes3D({ byokReady, onWebGLError }: ConfigNodes3DProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const byokRef = useRef(byokReady)
  const onErrRef = useRef(onWebGLError)
  const { isDark } = useTheme()

  useEffect(() => {
    byokRef.current = byokReady
  }, [byokReady])

  useEffect(() => {
    onErrRef.current = onWebGLError
  }, [onWebGLError])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    } catch {
      onErrRef.current()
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
    camera.position.set(0, 0.45, 5.4)

    scene.add(new THREE.AmbientLight(0xffffff, isDark ? 0.78 : 1.05))
    const key = new THREE.DirectionalLight(0xffffff, isDark ? 1.3 : 1.15)
    key.position.set(4, 5, 5)
    scene.add(key)
    const accent = new THREE.PointLight(0x8b5cf6, isDark ? 2.0 : 1.0, 14)
    accent.position.set(-3.5, 1.5, 2)
    scene.add(accent)

    const root = new THREE.Group()
    scene.add(root)

    // 4 interconnected infrastructure nodes: Server, API Router, AI Model, Security
    const nodeSpecs: Array<{ pos: [number, number, number]; color: number; geo: THREE.BufferGeometry }> = [
      { pos: [-1.45, 0.45, 0.15], color: 0x3b82f6, geo: new THREE.BoxGeometry(0.46, 0.46, 0.46) },
      { pos: [0, 0.9, -0.25], color: 0x06b6d4, geo: new THREE.OctahedronGeometry(0.36, 0) },
      { pos: [1.45, 0.35, 0.25], color: 0x8b5cf6, geo: new THREE.IcosahedronGeometry(0.36, 1) },
      { pos: [0, -0.82, 0.35], color: 0x10b981, geo: new THREE.DodecahedronGeometry(0.34, 0) },
    ]
    const disposables: Array<{ dispose: () => void }> = []
    const nodeMeshes = nodeSpecs.map((spec) => {
      const mat = new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.color,
        emissiveIntensity: isDark ? 0.38 : 0.18,
        roughness: 0.25,
        metalness: 0.42,
      })
      disposables.push(spec.geo, mat)
      const mesh = new THREE.Mesh(spec.geo, mat)
      mesh.position.set(spec.pos[0], spec.pos[1], spec.pos[2])
      root.add(mesh)
      return mesh
    })

    // Interconnect edges
    const edgePairs: Array<[number, number]> = [
      [0, 1],
      [1, 2],
      [0, 3],
      [2, 3],
      [1, 3],
    ]
    const edgeMat = new THREE.LineBasicMaterial({
      color: isDark ? 0x60a5fa : 0x6366f1,
      transparent: true,
      opacity: isDark ? 0.55 : 0.42,
    })
    disposables.push(edgeMat)
    edgePairs.forEach(([a, b]) => {
      const geo = new THREE.BufferGeometry().setFromPoints([
        nodeMeshes[a].position,
        nodeMeshes[b].position,
      ])
      disposables.push(geo)
      root.add(new THREE.Line(geo, edgeMat))
    })

    // Dual orbital rings
    const r1Geo = new THREE.TorusGeometry(1.9, 0.016, 12, 72)
    const r1Mat = new THREE.MeshBasicMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: isDark ? 0.45 : 0.32,
    })
    const r1 = new THREE.Mesh(r1Geo, r1Mat)
    r1.rotation.x = Math.PI / 2.2
    root.add(r1)
    disposables.push(r1Geo, r1Mat)

    const r2Geo = new THREE.TorusGeometry(2.15, 0.012, 12, 72)
    const r2Mat = new THREE.MeshBasicMaterial({
      color: 0x8b5cf6,
      transparent: true,
      opacity: isDark ? 0.38 : 0.28,
    })
    const r2 = new THREE.Mesh(r2Geo, r2Mat)
    r2.rotation.x = Math.PI / 1.75
    r2.rotation.y = 0.45
    root.add(r2)
    disposables.push(r2Geo, r2Mat)

    // Floating particles
    const pCount = 46
    const pPos = new Float32Array(pCount * 3)
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 5.2
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 3.0
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 2.8
    }
    const pGeo = new THREE.BufferGeometry()
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3))
    const pMat = new THREE.PointsMaterial({
      color: isDark ? 0x38bdf8 : 0x6366f1,
      size: 0.055,
      transparent: true,
      opacity: isDark ? 0.72 : 0.5,
    })
    const particles = new THREE.Points(pGeo, pMat)
    scene.add(particles)
    disposables.push(pGeo, pMat)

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
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting)
      },
      { threshold: 0.05 },
    )
    io.observe(container)

    const clock = new THREE.Clock()
    let raf = 0
    const animate = () => {
      raf = window.requestAnimationFrame(animate)
      if (!visible || document.hidden) return
      const t = clock.getElapsedTime()
      if (!reducedMotion) {
        root.rotation.y += (Math.sin(t * 0.45) * 0.28 + px * 0.35 - root.rotation.y) * 0.05
        root.rotation.x += (-py * 0.2 - root.rotation.x) * 0.05
        r1.rotation.z = t * 0.35
        r2.rotation.z = -t * 0.28
        particles.rotation.y = t * 0.06
        nodeMeshes.forEach((m, i) => {
          m.rotation.y = t * (0.55 + i * 0.1)
          m.rotation.x = t * 0.3
        })
      }
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      window.cancelAnimationFrame(raf)
      resizeObserver.disconnect()
      io.disconnect()
      container.removeEventListener('pointermove', onMove)
      container.removeEventListener('pointerleave', onLeave)
      for (const d of disposables) d.dispose()
      renderer.dispose()
    }
  }, [isDark])

  return (
    <div
      ref={containerRef}
      className="h-full w-full"
      role="img"
      aria-label={`Interactive 3D configuration graphic (${byokReady ? 'BYOK active' : 'zero-key'})`}
    />
  )
}

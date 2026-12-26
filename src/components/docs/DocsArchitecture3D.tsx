import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { useTheme } from '../../services/themeStore'

export interface DocArchNodeInfo {
  id: string
  label: string
  subtitle: string
  detail: string
  color: string
}

const ARCH_NODES: Array<DocArchNodeInfo & { pos: [number, number, number]; size: number }> = [
  { id: 'browser', label: 'Browser & User', subtitle: 'UI & Consent', detail: 'React SPA hosting ConsentModal, ActionConfirmModal, and in-memory BYOK settings.', color: '#3b82f6', pos: [-2.8, 1.35, 0], size: 0.28 },
  { id: 'runtime', label: 'Official Runtime', subtitle: '/runtime/index.js', detail: 'Verbatim patched nsdeploy browser runtime (Apache 2.0) enforcing guardrails.', color: '#6366f1', pos: [-0.95, 1.25, 0.25], size: 0.34 },
  { id: 'llm', label: 'BYOK LLM Router', subtitle: 'Direct Router Call', detail: 'Otari, Gemini, OpenRouter, OpenAI, or custom endpoint. Keys go ONLY here.', color: '#06b6d4', pos: [1.35, 1.55, -0.35], size: 0.3 },
  { id: 'storage', label: 'localStorage', subtitle: 'Browser Persistence', detail: 'Saves registry, activity logs, theme, and optional opted-in key.', color: '#64748b', pos: [-2.75, -0.55, 0.35], size: 0.24 },
  { id: 'coord', label: 'task_coordinator', subtitle: 'front_man', detail: 'Coordinates discovery_agent, validation_agent, hub state, and confirmed registration.', color: '#3b82f6', pos: [0, 0.2, 0], size: 0.42 },
  { id: 'disc', label: 'discovery_agent', subtitle: 'Specialist', detail: 'Searches catalog, reads stored metadata, discovers public HTTPS manifests.', color: '#14b8a6', pos: [-1.45, -0.9, 0.55], size: 0.3 },
  { id: 'val', label: 'validation_agent', subtitle: 'Specialist', detail: 'Runs MVP Profile 0.3 structural checks and reads execution summary counts.', color: '#8b5cf6', pos: [1.35, -0.85, 0.55], size: 0.3 },
  { id: 'tools', label: '7 Website Tools', subtitle: 'site-actions.js', detail: '6 read-only tools + website_register_agent (irreversible, asks first).', color: '#10b981', pos: [0, -1.75, -0.1], size: 0.28 },
  { id: 'peers', label: 'External Peers', subtitle: 'Consent Gate', detail: 'External Open Agentic Web networks fetched locally after user approval.', color: '#f59e0b', pos: [2.85, 0.15, -0.35], size: 0.32 },
]

const ARCH_EDGES: Array<[string, string, number]> = [
  ['browser', 'runtime', 0x3b82f6],
  ['browser', 'storage', 0x64748b],
  ['runtime', 'llm', 0x06b6d4],
  ['runtime', 'coord', 0x3b82f6],
  ['coord', 'disc', 0x14b8a6],
  ['coord', 'val', 0x8b5cf6],
  ['coord', 'tools', 0x10b981],
  ['disc', 'tools', 0x10b981],
  ['val', 'tools', 0x10b981],
  ['disc', 'peers', 0xf59e0b],
  ['runtime', 'peers', 0xf59e0b],
]

interface DocsArchitecture3DProps {
  onSelectNode: (node: DocArchNodeInfo | null) => void
  onWebGLError: () => void
  resetSignal: number
}

function createLabel(text: string, isDark: boolean): THREE.Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = 360
  canvas.height = 52
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.font = '600 22px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const w = Math.min(340, ctx.measureText(text).width + 30)
    ctx.fillStyle = isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.92)'
    ctx.beginPath()
    ctx.roundRect((canvas.width - w) / 2, 8, w, 36, 12)
    ctx.fill()
    ctx.strokeStyle = isDark ? 'rgba(100,116,139,0.5)' : 'rgba(148,163,184,0.5)'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.fillStyle = isDark ? '#f1f5f9' : '#0f172a'
    ctx.fillText(text, canvas.width / 2, 27)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
  const sprite = new THREE.Sprite(mat)
  sprite.scale.set(1.65, 0.24, 1)
  return sprite
}

export default function DocsArchitecture3D({
  onSelectNode,
  onWebGLError,
  resetSignal,
}: DocsArchitecture3DProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const selectRef = useRef(onSelectNode)
  const errRef = useRef(onWebGLError)
  const camRef = useRef<THREE.PerspectiveCamera | null>(null)
  const ctrlRef = useRef<OrbitControls | null>(null)
  const { isDark } = useTheme()

  useEffect(() => { selectRef.current = onSelectNode }, [onSelectNode])
  useEffect(() => { errRef.current = onWebGLError }, [onWebGLError])

  useEffect(() => {
    if (resetSignal > 0 && camRef.current && ctrlRef.current) {
      camRef.current.position.set(0, 1.35, 8.2)
      ctrlRef.current.target.set(0, -0.05, 0)
      ctrlRef.current.update()
    }
  }, [resetSignal])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    } catch {
      errRef.current()
      return
    }

    const width = Math.max(200, container.clientWidth)
    const height = Math.max(180, container.clientHeight)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.setClearColor(0x000000, 0)
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100)
    camera.position.set(0, 1.35, 8.2)
    camRef.current = camera

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.minDistance = 4
    controls.maxDistance = 14
    ctrlRef.current = controls

    scene.add(new THREE.AmbientLight(0xffffff, isDark ? 0.78 : 1.05))
    const key = new THREE.DirectionalLight(0xffffff, isDark ? 1.25 : 1.1)
    key.position.set(5, 6, 6)
    scene.add(key)

    const root = new THREE.Group()
    scene.add(root)

    const disposables: Array<{ dispose: () => void }> = []
    const posMap = new Map<string, THREE.Vector3>()
    const pickable: THREE.Mesh[] = []

    ARCH_NODES.forEach((node) => {
      const geo = node.id === 'coord'
        ? new THREE.SphereGeometry(node.size, 28, 28)
        : node.id === 'peers' || node.id === 'llm'
          ? new THREE.OctahedronGeometry(node.size, 0)
          : new THREE.IcosahedronGeometry(node.size, 1)
      const mat = new THREE.MeshStandardMaterial({
        color: node.color,
        emissive: node.color,
        emissiveIntensity: isDark ? 0.34 : 0.16,
        roughness: 0.25,
        metalness: 0.38,
      })
      disposables.push(geo, mat)
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.set(node.pos[0], node.pos[1], node.pos[2])
      mesh.userData = { info: node }
      root.add(mesh)
      pickable.push(mesh)
      posMap.set(node.id, mesh.position)

      const sprite = createLabel(node.label, isDark)
      sprite.position.set(node.pos[0], node.pos[1] - (node.size + 0.28), node.pos[2])
      if (sprite.material.map) disposables.push(sprite.material.map)
      disposables.push(sprite.material)
      root.add(sprite)
    })

    const pulseGeo = new THREE.SphereGeometry(0.055, 10, 10)
    disposables.push(pulseGeo)
    const pulses: Array<{ mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; speed: number }> = []

    ARCH_EDGES.forEach(([a, b, hex], i) => {
      const from = posMap.get(a)!
      const to = posMap.get(b)!
      const geo = new THREE.BufferGeometry().setFromPoints([from, to])
      const mat = new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity: isDark ? 0.52 : 0.42 })
      disposables.push(geo, mat)
      root.add(new THREE.Line(geo, mat))

      const pMat = new THREE.MeshBasicMaterial({ color: hex })
      disposables.push(pMat)
      const p = new THREE.Mesh(pulseGeo, pMat)
      root.add(p)
      pulses.push({ mesh: p, from, to, speed: 0.35 + (i % 4) * 0.08 })
    })

    const pCount = 52
    const pPos = new Float32Array(pCount * 3)
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 10
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 5
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 5
    }
    const ptsGeo = new THREE.BufferGeometry()
    ptsGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3))
    const ptsMat = new THREE.PointsMaterial({ color: isDark ? 0x60a5fa : 0x6366f1, size: 0.05, transparent: true, opacity: isDark ? 0.65 : 0.42 })
    const pts = new THREE.Points(ptsGeo, ptsMat)
    scene.add(pts)
    disposables.push(ptsGeo, ptsMat)

    const ray = new THREE.Raycaster()
    const ptr = new THREE.Vector2()
    let down = { x: 0, y: 0 }
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY } }
    const onUp = (e: PointerEvent) => {
      if ((e.clientX - down.x) ** 2 + (e.clientY - down.y) ** 2 > 36) return
      const rect = renderer.domElement.getBoundingClientRect()
      ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      ray.setFromCamera(ptr, camera)
      const hits = ray.intersectObjects(pickable, false)
      selectRef.current(hits.length ? (hits[0].object.userData.info as DocArchNodeInfo) : null)
    }
    renderer.domElement.addEventListener('pointerdown', onDown)
    renderer.domElement.addEventListener('pointerup', onUp)

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      const w = Math.max(200, entry.contentRect.width)
      const h = Math.max(180, entry.contentRect.height)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    })
    ro.observe(container)

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    let visible = true
    const io = new IntersectionObserver((es) => { visible = es.some((x) => x.isIntersecting) }, { threshold: 0.05 })
    io.observe(container)

    const clock = new THREE.Clock()
    let raf = 0
    const animate = () => {
      raf = window.requestAnimationFrame(animate)
      if (!visible || document.hidden) return
      const t = clock.getElapsedTime()
      if (!reduced) {
        root.rotation.y = Math.sin(t * 0.16) * 0.18
        pts.rotation.y = t * 0.025
        for (const p of pulses) {
          p.mesh.position.lerpVectors(p.from, p.to, (t * p.speed) % 1)
        }
      }
      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      window.cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      renderer.domElement.removeEventListener('pointerdown', onDown)
      renderer.domElement.removeEventListener('pointerup', onUp)
      controls.dispose()
      for (const d of disposables) d.dispose()
      renderer.dispose()
    }
  }, [isDark])

  return <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" role="img" aria-label="Interactive 3D AgentHub AI architecture diagram" />
}

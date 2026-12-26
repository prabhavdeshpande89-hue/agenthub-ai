import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { GraphNode, NetworkGraph } from '../../services/playgroundGraph'
import { useTheme } from '../../services/themeStore'

interface AgentNetwork3DProps {
  graph: NetworkGraph
  selectedNodeId: string | null
  onSelectNode: (node: GraphNode | null) => void
  onWebGLError: (reason: string) => void
  resetSignal: number
}

function makeTextSprite(text: string, isDark: boolean, isTool: boolean): THREE.Sprite {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const label = text.length > 24 ? `${text.slice(0, 23)}…` : text
  const fontSize = isTool ? 20 : 24
  canvas.width = 440
  canvas.height = 60
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.font = `${isTool ? 500 : 600} ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const metrics = ctx.measureText(label)
    const padX = 20
    const pillW = Math.min(420, metrics.width + padX * 2)
    const pillX = (canvas.width - pillW) / 2
    ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.92)'
    ctx.beginPath()
    ctx.roundRect(pillX, 10, pillW, 40, 14)
    ctx.fill()
    ctx.strokeStyle = isDark ? 'rgba(100, 116, 139, 0.55)' : 'rgba(148, 163, 184, 0.55)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.fillStyle = isDark ? '#f1f5f9' : '#0f172a'
    ctx.fillText(label, canvas.width / 2, 30)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })
  const sprite = new THREE.Sprite(mat)
  sprite.scale.set(isTool ? 1.85 : 2.25, isTool ? 0.25 : 0.31, 1)
  return sprite
}

function resolveNodeColor(node: GraphNode): number {
  if (node.activeState === 'error') return 0xef4444
  if (node.activeState === 'success') return 0x10b981
  return new THREE.Color(node.roleColor).getHex()
}

export default function AgentNetwork3D({
  graph,
  selectedNodeId,
  onSelectNode,
  onWebGLError,
  resetSignal,
}: AgentNetwork3DProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const { isDark } = useTheme()
  const graphRef = useRef(graph)
  const selectedRef = useRef(selectedNodeId)
  const onSelectRef = useRef(onSelectNode)
  const onErrorRef = useRef(onWebGLError)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)

  useEffect(() => {
    graphRef.current = graph
  }, [graph])

  useEffect(() => {
    selectedRef.current = selectedNodeId
  }, [selectedNodeId])

  useEffect(() => {
    onSelectRef.current = onSelectNode
  }, [onSelectNode])

  useEffect(() => {
    onErrorRef.current = onWebGLError
  }, [onWebGLError])

  useEffect(() => {
    if (resetSignal > 0 && cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(0, 1.85, 9.2)
      controlsRef.current.target.set(0, 0.05, 0)
      controlsRef.current.update()
    }
  }, [resetSignal])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    } catch (err) {
      onErrorRef.current(err instanceof Error ? err.message : 'WebGL unavailable')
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
    camera.position.set(0, 1.85, 9.2)
    cameraRef.current = camera

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.07
    controls.minDistance = 3.2
    controls.maxDistance = 15
    controls.target.set(0, 0.05, 0)
    controls.update()
    controlsRef.current = controls

    const ambientLight = new THREE.AmbientLight(0xffffff, isDark ? 0.72 : 1.05)
    scene.add(ambientLight)
    const keyLight = new THREE.DirectionalLight(0xffffff, isDark ? 1.15 : 1.2)
    keyLight.position.set(5, 7, 6)
    scene.add(keyLight)
    const rimLight = new THREE.PointLight(0x8b5cf6, isDark ? 1.6 : 0.75, 18)
    rimLight.position.set(-4, 2, -4)
    scene.add(rimLight)

    // Subtle orbital floor ring
    const floorRingGeo = new THREE.RingGeometry(2.52, 2.56, 64)
    const floorRingMat = new THREE.MeshBasicMaterial({
      color: isDark ? 0x334155 : 0xcbd5e1,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isDark ? 0.45 : 0.65,
    })
    const floorRing = new THREE.Mesh(floorRingGeo, floorRingMat)
    floorRing.rotation.x = Math.PI / 2
    floorRing.position.y = -0.35
    scene.add(floorRing)

    // Ambient background particles
    const particleCount = 65
    const particlePos = new Float32Array(particleCount * 3)
    for (let i = 0; i < particleCount; i++) {
      particlePos[i * 3] = (Math.random() - 0.5) * 14
      particlePos[i * 3 + 1] = (Math.random() - 0.5) * 7
      particlePos[i * 3 + 2] = (Math.random() - 0.5) * 9 - 1
    }
    const particleGeo = new THREE.BufferGeometry()
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3))
    const particleMat = new THREE.PointsMaterial({
      color: isDark ? 0x60a5fa : 0x94a3b8,
      size: 0.055,
      transparent: true,
      opacity: isDark ? 0.55 : 0.45,
    })
    const particles = new THREE.Points(particleGeo, particleMat)
    scene.add(particles)

    // Build network topology meshes
    const rootGroup = new THREE.Group()
    scene.add(rootGroup)

    const disposables: Array<{ dispose: () => void }> = [
      floorRingGeo,
      floorRingMat,
      particleGeo,
      particleMat,
    ]
    const nodeObjects: Array<{
      id: string
      group: THREE.Group
      mesh: THREE.Mesh
      material: THREE.MeshStandardMaterial
      ring: THREE.Mesh
      ringMat: THREE.MeshBasicMaterial
      baseY: number
      phase: number
    }> = []
    const edgeObjects: Array<{
      id: string
      line: THREE.Line
      lineMat: THREE.LineBasicMaterial
      pulse: THREE.Mesh
      pulseMat: THREE.MeshBasicMaterial
      from: THREE.Vector3
      to: THREE.Vector3
      speed: number
    }> = []
    const pickableMeshes: THREE.Mesh[] = []

    const coordGeo = new THREE.SphereGeometry(0.46, 32, 32)
    const specGeo = new THREE.IcosahedronGeometry(0.34, 1)
    const toolGeo = new THREE.OctahedronGeometry(0.19, 0)
    const pulseGeo = new THREE.SphereGeometry(0.06, 12, 12)
    disposables.push(coordGeo, specGeo, toolGeo, pulseGeo)

    const posMap = new Map<string, THREE.Vector3>()
    graph.nodes.forEach((node, idx) => {
      const vec = new THREE.Vector3(node.position[0], node.position[1], node.position[2])
      posMap.set(node.id, vec)

      const g = new THREE.Group()
      g.position.copy(vec)

      const geo =
        node.kind === 'coordinator' ? coordGeo : node.kind === 'specialist' ? specGeo : toolGeo
      const baseColor = resolveNodeColor(node)
      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: node.activeState === 'active' ? 0.55 : isDark ? 0.25 : 0.14,
        roughness: 0.28,
        metalness: 0.35,
      })
      disposables.push(mat)

      const mesh = new THREE.Mesh(geo, mat)
      mesh.userData = { nodeId: node.id }
      g.add(mesh)
      pickableMeshes.push(mesh)

      const ringR = node.kind === 'coordinator' ? 0.64 : node.kind === 'specialist' ? 0.48 : 0.29
      const ringGeo = new THREE.TorusGeometry(ringR, 0.018, 12, 48)
      const ringMat = new THREE.MeshBasicMaterial({
        color: baseColor,
        transparent: true,
        opacity: node.kind === 'coordinator' ? 0.6 : 0.32,
      })
      disposables.push(ringGeo, ringMat)

      const ring = new THREE.Mesh(ringGeo, ringMat)
      ring.rotation.x = node.kind === 'coordinator' ? Math.PI / 2.6 : Math.PI / 2
      g.add(ring)

      const labelSprite = makeTextSprite(node.label, isDark, node.kind === 'tool')
      labelSprite.position.set(0, -(ringR + 0.18), 0)
      if (labelSprite.material.map) disposables.push(labelSprite.material.map)
      disposables.push(labelSprite.material)
      g.add(labelSprite)

      rootGroup.add(g)
      nodeObjects.push({
        id: node.id,
        group: g,
        mesh,
        material: mat,
        ring,
        ringMat,
        baseY: vec.y,
        phase: idx * 0.9,
      })
    })

    graph.edges.forEach((edge, idx) => {
      const from = posMap.get(edge.from)
      const to = posMap.get(edge.to)
      if (!from || !to) return

      const edgeGeo = new THREE.BufferGeometry().setFromPoints([from, to])
      const lineMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(edge.color).getHex(),
        transparent: true,
        opacity: edge.active ? 0.92 : isDark ? 0.42 : 0.34,
      })
      disposables.push(edgeGeo, lineMat)
      const line = new THREE.Line(edgeGeo, lineMat)
      rootGroup.add(line)

      const pulseMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(edge.color).getHex(),
        transparent: true,
        opacity: edge.active ? 0.95 : 0,
      })
      disposables.push(pulseMat)
      const pulse = new THREE.Mesh(pulseGeo, pulseMat)
      pulse.position.copy(from)
      rootGroup.add(pulse)

      edgeObjects.push({
        id: edge.id,
        line,
        lineMat,
        pulse,
        pulseMat,
        from,
        to,
        speed: 0.75 + (idx % 3) * 0.15,
      })
    })

    // Raycasting for node click inspection
    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    let pointerDown = { x: 0, y: 0 }

    const onPointerDown = (e: PointerEvent) => {
      pointerDown = { x: e.clientX, y: e.clientY }
    }
    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDown.x
      const dy = e.clientY - pointerDown.y
      if (dx * dx + dy * dy > 36) return // ignore drags
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)
      const hits = raycaster.intersectObjects(pickableMeshes, false)
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.nodeId as string
        const found = graphRef.current.nodes.find((n) => n.id === hitId) ?? null
        onSelectRef.current(found)
      } else {
        onSelectRef.current(null)
      }
    }
    renderer.domElement.addEventListener('pointerdown', onPointerDown)
    renderer.domElement.addEventListener('pointerup', onPointerUp)

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      const w = Math.max(200, entry.contentRect.width)
      const h = Math.max(180, entry.contentRect.height)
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

    let rafId = 0
    const clock = new THREE.Clock()

    const animate = () => {
      rafId = window.requestAnimationFrame(animate)
      if (!visible || document.hidden) return

      const t = clock.getElapsedTime()
      const currentGraph = graphRef.current
      const selId = selectedRef.current

      if (!reducedMotion) {
        rootGroup.rotation.y = Math.sin(t * 0.14) * 0.16
        particles.rotation.y = t * 0.025
      }

      for (const obj of nodeObjects) {
        const data = currentGraph.nodes.find((n) => n.id === obj.id)
        if (!data) continue
        const hex = resolveNodeColor(data)
        const isActive = data.activeState === 'active'
        const isSelected = selId === obj.id

        obj.material.color.setHex(hex)
        obj.material.emissive.setHex(hex)
        obj.material.emissiveIntensity = isActive
          ? 0.55 + Math.sin(t * 6) * 0.25
          : isSelected
            ? 0.42
            : isDark
              ? 0.24
              : 0.12

        obj.ringMat.color.setHex(hex)
        obj.ringMat.opacity = isActive
          ? 0.85
          : isSelected
            ? 0.78
            : data.kind === 'coordinator'
              ? 0.55
              : 0.26

        if (!reducedMotion) {
          obj.group.position.y = obj.baseY + Math.sin(t * 1.15 + obj.phase) * 0.045
          obj.ring.rotation.z = t * (isActive ? 1.6 : 0.28)
          const pulseScale = isActive ? 1.15 + Math.sin(t * 5.5) * 0.16 : isSelected ? 1.12 : 1
          obj.ring.scale.setScalar(pulseScale)
        }
      }

      for (const edgeObj of edgeObjects) {
        const data = currentGraph.edges.find((e) => e.id === edgeObj.id)
        if (!data) continue
        const targetNode = currentGraph.nodes.find((n) => n.id === data.to)
        const edgeHex =
          targetNode?.activeState === 'error'
            ? 0xef4444
            : targetNode?.activeState === 'success'
              ? 0x10b981
              : new THREE.Color(data.color).getHex()
        edgeObj.lineMat.color.setHex(edgeHex)
        edgeObj.pulseMat.color.setHex(edgeHex)
        edgeObj.lineMat.opacity = data.active ? 0.95 : targetNode?.activeState === 'success' ? 0.72 : isDark ? 0.42 : 0.36
        edgeObj.pulseMat.opacity = data.active ? 1 : 0
        if (data.active && !reducedMotion) {
          const frac = (t * edgeObj.speed) % 1
          edgeObj.pulse.position.lerpVectors(edgeObj.from, edgeObj.to, frac)
        }
      }

      controls.update()
      renderer.render(scene, camera)
    }

    animate()

    return () => {
      window.cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      renderer.domElement.removeEventListener('pointerdown', onPointerDown)
      renderer.domElement.removeEventListener('pointerup', onPointerUp)
      controls.dispose()
      for (const d of disposables) {
        d.dispose()
      }
      renderer.dispose()
      cameraRef.current = null
      controlsRef.current = null
    }
    // Rebuild meshes cleanly only when topology structure or theme changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph.networkName, graph.nodes.length, graph.edges.length, isDark])

  return (
    <div
      ref={containerRef}
      className="h-full w-full cursor-grab active:cursor-grabbing"
      role="img"
      aria-label={`Interactive 3D topology of ${graph.networkName}`}
    />
  )
}

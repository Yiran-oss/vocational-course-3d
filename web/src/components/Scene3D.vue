<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js'

export interface RoomView {
  id: string
  name: string
  capacity: number
  status: 'idle' | 'busy' | 'alert'
  lessons: number
}

const props = defineProps<{ rooms: RoomView[] }>()
const emit = defineEmits<{ (e: 'select', room: RoomView): void }>()

const host = ref<HTMLElement | null>(null)
const picked = ref<string>('')

let renderer: THREE.WebGLRenderer
let labelRenderer: CSS2DRenderer
let scene: THREE.Scene
let camera: THREE.PerspectiveCamera
let controls: OrbitControls
let raf = 0
const meshes = new Map<string, THREE.Mesh>()
const labels = new Map<string, CSS2DObject>()

const COLOR = {
  idle: 0x1c3b52,
  busy: 0x29b4cb,
  alert: 0xf97316,
  edge: 0x56ffff,
}

/** 6 间教室排成 2 行 3 列的实训楼 */
const LAYOUT: { id: string; col: number; row: number }[] = []

function buildScene() {
  if (!host.value) return
  const w = host.value.clientWidth
  const h = host.value.clientHeight

  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x05112a)
  scene.fog = new THREE.Fog(0x05112a, 26, 48)

  camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 200)
  camera.position.set(14, 15, 18)

  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setSize(w, h)
  host.value.appendChild(renderer.domElement)

  labelRenderer = new CSS2DRenderer()
  labelRenderer.setSize(w, h)
  labelRenderer.domElement.style.position = 'absolute'
  labelRenderer.domElement.style.top = '0'
  labelRenderer.domElement.style.pointerEvents = 'none'
  host.value.appendChild(labelRenderer.domElement)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.minDistance = 8
  controls.maxDistance = 42
  controls.maxPolarAngle = Math.PI / 2.2

  scene.add(new THREE.AmbientLight(0x8fb3cc, 1.1))
  const dir = new THREE.DirectionalLight(0xffffff, 1.6)
  dir.position.set(12, 20, 8)
  scene.add(dir)
  const fill = new THREE.PointLight(0x29b4cb, 40, 60)
  fill.position.set(-10, 12, -8)
  scene.add(fill)

  // 地面网格
  const grid = new THREE.GridHelper(48, 24, 0x1d4a68, 0x123a52)
  ;(grid.material as THREE.Material).transparent = true
  ;(grid.material as THREE.Material).opacity = 0.5
  scene.add(grid)

  // 楼板
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(19, 0.4, 12),
    new THREE.MeshStandardMaterial({ color: 0x0b2840, roughness: 0.9 }),
  )
  slab.position.y = -0.2
  scene.add(slab)

  buildRooms()
  animate()

  renderer.domElement.addEventListener('pointerdown', onPick)
  window.addEventListener('resize', onResize)
}

function buildRooms() {
  const W = 5.2, H = 2.6, D = 4.4, GAP = 0.9
  LAYOUT.length = 0
  props.rooms.forEach((room, i) => {
    const col = i % 3
    const row = Math.floor(i / 3)
    LAYOUT.push({ id: room.id, col, row })

    const x = (col - 1) * (W + GAP)
    const z = (row - 0.5) * (D + GAP)

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(W, H, D),
      new THREE.MeshStandardMaterial({
        color: COLOR.idle, roughness: 0.55, metalness: 0.15,
        transparent: true, opacity: 0.92,
      }),
    )
    mesh.position.set(x, H / 2, z)
    mesh.userData.roomId = room.id
    scene.add(mesh)
    meshes.set(room.id, mesh)

    // 顶部描边
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(mesh.geometry),
      new THREE.LineBasicMaterial({ color: COLOR.edge, transparent: true, opacity: 0.45 }),
    )
    mesh.add(edges)

    // 标签
    const el = document.createElement('div')
    el.className = 'room-label'
    el.innerHTML = `<b>${room.name}</b><span>${room.lessons} 节</span>`
    const label = new CSS2DObject(el)
    label.position.set(x, H + 0.9, z)
    scene.add(label)
    labels.set(room.id, label)
  })
  paint()
}

function paint() {
  for (const room of props.rooms) {
    const mesh = meshes.get(room.id)
    if (!mesh) continue
    const mat = mesh.material as THREE.MeshStandardMaterial
    mat.color.setHex(COLOR[room.status])
    mat.emissive.setHex(room.status === 'alert' ? 0x552200 : room.status === 'busy' ? 0x0a3a44 : 0x000000)
    const label = labels.get(room.id)
    if (label) {
      const el = label.element as HTMLElement
      el.dataset.status = room.status
      el.innerHTML = `<b>${room.name}</b><span>${room.lessons} 节 · ${room.capacity} 座</span>`
    }
  }
}

const raycaster = new THREE.Raycaster()
const pointer = new THREE.Vector2()

function onPick(e: PointerEvent) {
  const rect = renderer.domElement.getBoundingClientRect()
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(pointer, camera)
  const hit = raycaster.intersectObjects([...meshes.values()], false)
  if (!hit.length) return
  const id = hit[0].object.userData.roomId as string
  const room = props.rooms.find((r) => r.id === id)
  if (room) { picked.value = id; emit('select', room) }
}

function animate() {
  raf = requestAnimationFrame(animate)
  controls?.update()
  const t = Date.now() / 700
  for (const [id, mesh] of meshes) {
    const room = props.rooms.find((r) => r.id === id)
    const mat = mesh.material as THREE.MeshStandardMaterial
    if (room?.status === 'alert') {
      mat.emissiveIntensity = 0.6 + Math.sin(t) * 0.5
    } else {
      mat.emissiveIntensity = 1
    }
    mesh.position.y = (mesh.geometry as THREE.BoxGeometry).parameters.height / 2
  }
  renderer?.render(scene, camera)
  labelRenderer?.render(scene, camera)
}

function onResize() {
  if (!host.value) return
  const w = host.value.clientWidth
  const h = host.value.clientHeight
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  renderer.setSize(w, h)
  labelRenderer.setSize(w, h)
}

onMounted(buildScene)

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  window.removeEventListener('resize', onResize)
  renderer?.dispose()
  controls?.dispose()
  host.value?.querySelectorAll('canvas, .css2d-wrapper').forEach((n) => n.remove())
})

watch(() => props.rooms, paint, { deep: true })
</script>

<template>
  <div ref="host" class="scene3d" />
</template>

<style scoped>
.scene3d { position: relative; width: 100%; height: 100%; min-height: 380px; overflow: hidden; }
.scene3d :deep(.room-label) {
  padding: 2px 6px; font-size: 11px; line-height: 1.3; text-align: center;
  background: rgba(5, 17, 42, .78); border: 1px solid rgba(86, 255, 255, .45);
  color: #acd2f2; white-space: nowrap; border-radius: 2px;
}
.scene3d :deep(.room-label b) { display: block; font-weight: 500; color: #56ffff; font-size: 11px; }
.scene3d :deep(.room-label span) { font-size: 10px; opacity: .8; }
.scene3d :deep(.room-label[data-status='alert']) { border-color: #f97316; }
.scene3d :deep(.room-label[data-status='alert']) b { color: #f97316; }
</style>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js'

export interface RoomView {
  id: string; name: string; capacity: number
  status: 'idle' | 'busy' | 'alert'; lessons: number
}

const props = defineProps<{ rooms: RoomView[] }>()
const emit = defineEmits<{ (e: 'select', room: RoomView): void }>()

const host = ref<HTMLElement | null>(null)

let renderer: THREE.WebGLRenderer
let labelRenderer: CSS2DRenderer
let scene: THREE.Scene
let camera: THREE.PerspectiveCamera
let controls: OrbitControls
let raf = 0

interface RoomNode {
  group: THREE.Group; light: THREE.Mesh; label: CSS2DObject
  plate: THREE.Mesh; ring: THREE.Mesh
}
const nodes = new Map<string, RoomNode>()
const hoverId = ref<string>('')
/** 调试开关：?debug=1 后写入 sessionStorage，登录跳转后仍生效 */
const DEBUG = sessionStorage.getItem('vc-debug') === '1'
const selectedId = ref<string>('')

/* ---------- 程序化贴图：木纹 / 墙面 / 地砖 ---------- */
function woodTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256; c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#c8a27a'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 90; i++) {
    const y = Math.random() * 256
    g.strokeStyle = `rgba(${120 + Math.random() * 40}, ${80 + Math.random() * 30}, ${45 + Math.random() * 25}, ${0.06 + Math.random() * 0.12})`
    g.lineWidth = 1 + Math.random() * 2
    g.beginPath()
    g.moveTo(0, y)
    g.bezierCurveTo(80, y + (Math.random() - 0.5) * 8, 180, y + (Math.random() - 0.5) * 8, 256, y + (Math.random() - 0.5) * 6)
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

function plankTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 512
  const g = c.getContext('2d')!
  g.fillStyle = '#e3d7c6'; g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 8; i++) {
    const y = i * 64
    g.fillStyle = i % 2 ? 'rgba(200,180,155,.35)' : 'rgba(225,212,196,.5)'
    g.fillRect(0, y, 512, 62)
    g.strokeStyle = 'rgba(150,130,105,.35)'; g.lineWidth = 1
    g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(3, 3)
  return t
}

function wallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 128; c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#f7f5f2'; g.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${200 + Math.random() * 30}, ${195 + Math.random() * 30}, ${188 + Math.random() * 28}, .18)`
    g.fillRect(Math.random() * 128, Math.random() * 128, 1.4, 1.4)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(4, 2)
  return t
}

const texWood = { v: null as THREE.CanvasTexture | null }
const texPlank = { v: null as THREE.CanvasTexture | null }
const texWall = { v: null as THREE.CanvasTexture | null }

/* ---------- 房间 ---------- */
const ROOM_W = 6.6, ROOM_D = 5.2, WALL_H = 2.7

function buildRoom(room: RoomView, x: number, z: number) {
  const group = new THREE.Group()
  group.position.set(x, 0, z)

  const wallMat = new THREE.MeshStandardMaterial({
    map: texWall.v, color: 0xffffff, roughness: 0.95, metalness: 0,
  })

  // 地面（浅木地板）
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(ROOM_W, 0.14, ROOM_D),
    new THREE.MeshStandardMaterial({ map: texPlank.v, roughness: 0.78 }),
  )
  plate.position.y = 0.07
  plate.receiveShadow = true
  plate.userData.roomId = room.id
  group.add(plate)

  // 选中提示环（默认隐藏）
  const ring = new THREE.Mesh(
    new THREE.BoxGeometry(ROOM_W + 0.5, 0.06, ROOM_D + 0.5),
    new THREE.MeshBasicMaterial({ color: 0x2f8fd8, transparent: true, opacity: 0, depthWrite: false }),
  )
  ring.position.y = 0.02
  group.add(ring)

  // 后墙 + 左墙 + 前矮墙
  const back = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, WALL_H, 0.14), wallMat)
  back.position.set(0, WALL_H / 2, -ROOM_D / 2 + 0.07)
  back.castShadow = true; back.receiveShadow = true
  group.add(back)

  const left = new THREE.Mesh(new THREE.BoxGeometry(0.14, WALL_H, ROOM_D), wallMat)
  left.position.set(-ROOM_W / 2 + 0.07, WALL_H / 2, 0)
  left.castShadow = true; left.receiveShadow = true
  group.add(left)

  const front = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 0.55, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xded7cd, roughness: 0.9 }))
  front.position.set(0, 0.28, ROOM_D / 2 - 0.06)
  front.castShadow = true
  group.add(front)

  // 白板
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.05 }))
  board.position.set(0.4, 1.65, -ROOM_D / 2 + 0.16)
  board.castShadow = true
  group.add(board)
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.4, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xb8b2a8, roughness: 0.6, metalness: 0.4 }))
  frame.position.set(0.4, 1.65, -ROOM_D / 2 + 0.13)
  group.add(frame)

  // 实训桌：两排三列，木桌面 + 金属腿 + 显示器 + 椅子
  const topMat = new THREE.MeshStandardMaterial({ map: texWood.v, roughness: 0.55, metalness: 0.05 })
  const legMat = new THREE.MeshStandardMaterial({ color: 0x8d949c, roughness: 0.4, metalness: 0.7 })
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x5b6470, roughness: 0.7 })

  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const desk = new THREE.Group()
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 0.8), topMat)
      top.position.y = 0.76
      top.castShadow = true; top.receiveShadow = true
      desk.add(top)

      for (const [dx, dz] of [[-0.68, -0.32], [0.68, -0.32], [-0.68, 0.32], [0.68, 0.32]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.76, 0.06), legMat)
        leg.position.set(dx, 0.38, dz)
        leg.castShadow = true
        desk.add(leg)
      }

      // 显示器：底座 + 支架 + 屏
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.03, 16), legMat)
      base.position.set(0.35, 0.82, -0.12); desk.add(base)
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.05), legMat)
      stem.position.set(0.35, 0.95, -0.12); desk.add(stem)
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.34, 0.04),
        new THREE.MeshStandardMaterial({ color: 0x2b3440, roughness: 0.35, metalness: 0.2 }))
      screen.position.set(0.35, 1.16, -0.12); screen.castShadow = true
      desk.add(screen)

      // 椅子
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.44), chairMat)
      seat.position.set(0.35, 0.46, 0.42); seat.castShadow = true
      desk.add(seat)
      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.06), chairMat)
      backrest.position.set(0.35, 0.68, 0.62); backrest.castShadow = true
      desk.add(backrest)

      desk.position.set(-1.95 + c * 1.95, 0, -1.25 + r * 2.25)
      desk.userData.roomId = room.id
      group.add(desk)

      // 点击热区
      const hit = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.3, 1.1),
        new THREE.MeshBasicMaterial({ visible: false }))
      hit.position.set(desk.position.x, 0.65, desk.position.z + 0.3)
      hit.userData.roomId = room.id
      group.add(hit)
    }
  }

  // 状态灯（门框上的小灯）
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 14),
    new THREE.MeshStandardMaterial({ color: 0x9aa7b5, emissive: 0x9aa7b5, emissiveIntensity: 0.4 }))
  light.position.set(ROOM_W / 2 - 0.5, 2.15, -ROOM_D / 2 + 0.2)
  group.add(light)

  // 标签
  const el = document.createElement('div')
  el.className = 'room-tag'
  const label = new CSS2DObject(el)
  label.position.set(0, WALL_H + 0.5, -ROOM_D / 2)
  group.add(label)

  scene.add(group)
  nodes.set(room.id, { group, light, label, plate, ring })
}

function paint() {
  for (const room of props.rooms) {
    const node = nodes.get(room.id)
    if (!node) continue
    const isHover = hoverId.value === room.id
    const isSel = selectedId.value === room.id
    const plateMat = node.plate.material as THREE.MeshStandardMaterial
    plateMat.emissive.setHex(isSel ? 0x1a5c8a : isHover ? 0x0e2f4a : 0x000000)
    plateMat.emissiveIntensity = isSel ? 0.55 : isHover ? 0.3 : 0
    const ringMat = node.ring.material as THREE.MeshBasicMaterial
    ringMat.opacity = isSel ? 0.85 : 0
    const color = room.status === 'alert' ? 0xe8894a : room.status === 'busy' ? 0x3aa6d0 : 0x9aa7b5
    const mat = node.light.material as THREE.MeshStandardMaterial
    mat.color.setHex(color); mat.emissive.setHex(color)
    const el = node.label.element as HTMLElement
    el.dataset.status = room.status
    el.innerHTML = `<b>${room.name}</b><i>${room.lessons} 节 · ${room.capacity} 座</i>`
  }
}

function buildScene() {
  if (!host.value) return
  const w = host.value.clientWidth, h = host.value.clientHeight

  texWood.v = woodTexture()
  texPlank.v = plankTexture()
  texWall.v = wallTexture()

  scene = new THREE.Scene()
  scene.background = new THREE.Color(0xf4f2ef)
  scene.fog = new THREE.Fog(0xf4f2ef, 46, 82)

  camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 300)
  camera.position.set(17, 18, 24)

  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setSize(w, h)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  host.value.appendChild(renderer.domElement)

  labelRenderer = new CSS2DRenderer()
  labelRenderer.setSize(w, h)
  labelRenderer.domElement.style.position = 'absolute'
  labelRenderer.domElement.style.top = '0'
  labelRenderer.domElement.style.left = '0'
  labelRenderer.domElement.style.pointerEvents = 'none'
  host.value.appendChild(labelRenderer.domElement)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.07
  controls.minDistance = 12
  controls.maxDistance = 56
  controls.maxPolarAngle = Math.PI / 2.35
  controls.target.set(0, 0.8, 0)

  // 光照：天光 + 暖主光（投影）+ 冷补光
  scene.add(new THREE.HemisphereLight(0xfff8ef, 0xcfc6ba, 1.25))
  const sun = new THREE.DirectionalLight(0xfff2df, 2.4)
  sun.position.set(16, 24, 12)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.left = -26
  sun.shadow.camera.right = 26
  sun.shadow.camera.top = 26
  sun.shadow.camera.bottom = -26
  sun.shadow.bias = -0.0006
  scene.add(sun)
  const fill = new THREE.DirectionalLight(0xdce9f5, 0.55)
  fill.position.set(-14, 10, -12)
  scene.add(fill)

  // 走廊地面
  const corridor = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 70),
    new THREE.MeshStandardMaterial({ color: 0xe8e2d8, roughness: 1 }),
  )
  corridor.rotation.x = -Math.PI / 2
  corridor.position.y = 0
  corridor.receiveShadow = true
  scene.add(corridor)

  // 中央过道（略深）
  const aisle = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 3.2),
    new THREE.MeshStandardMaterial({ color: 0xd9d2c6, roughness: 0.95 }),
  )
  aisle.rotation.x = -Math.PI / 2
  aisle.position.set(0, 0.005, 0)
  aisle.receiveShadow = true
  scene.add(aisle)

  // 2×2 摆放
  props.rooms.forEach((room, i) => {
    const c = i % 2, r = Math.floor(i / 2)
    buildRoom(room, (c - 0.5) * 11.5, (r - 0.5) * 10.4)
  })

  paint()
  animate()

  renderer.domElement.addEventListener('pointerdown', onPick)
  renderer.domElement.addEventListener('pointermove', onHover)
  renderer.domElement.addEventListener('pointerleave', onLeave)
  renderer.domElement.style.cursor = 'grab'
  window.addEventListener('resize', onResize)

  // 入场：相机从远处推近
  const from = camera.position.clone().multiplyScalar(1.35)
  camera.position.copy(from)
  const to = new THREE.Vector3(17, 18, 24)
  const start = performance.now()
  const intro = () => {
    const k = Math.min(1, (performance.now() - start) / 900)
    const e = 1 - Math.pow(1 - k, 3)
    camera.position.lerpVectors(from, to, e)
    if (k < 1) requestAnimationFrame(intro)
  }
  intro()
}

const raycaster = new THREE.Raycaster()
const pointer = new THREE.Vector2()

function pickRoom(e: PointerEvent | MouseEvent): string | null {
  const rect = renderer.domElement.getBoundingClientRect()
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(pointer, camera)
  for (const h of raycaster.intersectObjects(scene.children, true)) {
    const roomId = h.object.userData?.roomId
    if (roomId) return roomId as string
  }
  return null
}

function onHover(e: PointerEvent) {
  const id = pickRoom(e)
  const next = id ?? ''
  if (next !== hoverId.value) {
    hoverId.value = next
    renderer.domElement.style.cursor = id ? 'pointer' : 'grab'
    paint()
  }
}

function onLeave() {
  if (hoverId.value) { hoverId.value = ''; renderer.domElement.style.cursor = 'grab'; paint() }
}

function onPick(e: PointerEvent) {
  const id = pickRoom(e)
  selectedId.value = id ?? ''
  paint()
  if (!id) return
  const room = props.rooms.find((r) => r.id === id)
  if (room) emit('select', room)
}

function animate() {
  raf = requestAnimationFrame(animate)
  controls?.update()
  const t = Date.now() / 620
  for (const [id, node] of nodes) {
    const room = props.rooms.find((r) => r.id === id)
    const mat = node.light.material as THREE.MeshStandardMaterial
    mat.emissiveIntensity = room?.status === 'alert' ? 0.5 + Math.abs(Math.sin(t)) * 1.3 : 0.45
  }
  renderer?.render(scene, camera)
  labelRenderer?.render(scene, camera)
  // 调试：URL 带 ?debug=1 时暴露房间屏幕坐标（供自动化测试用）
  if (!DEBUG) return
  const dbg: { id: string; x: number; y: number }[] = []
  for (const [id, node] of nodes) {
    const v = new THREE.Vector3()
    node.group.getWorldPosition(v)
    v.y = 0.6
    v.project(camera)
    dbg.push({
      id,
      x: Math.round((v.x * 0.5 + 0.5) * renderer.domElement.clientWidth),
      y: Math.round((-v.y * 0.5 + 0.5) * renderer.domElement.clientHeight),
    })
  }
  ;(window as unknown as { __roomPos?: unknown }).__roomPos = dbg
}

function onResize() {
  if (!host.value) return
  const w = host.value.clientWidth, h = host.value.clientHeight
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
  host.value?.querySelectorAll('canvas').forEach((n) => n.remove())
})
watch(() => props.rooms, paint, { deep: true })
</script>

<template>
  <div ref="host" class="scene3d" />
</template>

<style scoped>
.scene3d { position: relative; width: 100%; height: 100%; min-height: 400px; overflow: hidden; background: #f4f2ef; }
.scene3d :deep(.room-tag) {
  padding: 3px 9px; font-size: 11px; line-height: 1.35; text-align: center;
  background: rgba(255,255,255,.95); border: 1px solid #e0dcd5; border-radius: 4px;
  color: #2b3440; box-shadow: 0 2px 8px rgba(60,45,30,.10); white-space: nowrap;
}
.scene3d :deep(.room-tag b) { display: block; font-weight: 600; font-size: 11px; }
.scene3d :deep(.room-tag i) { font-style: normal; font-size: 10px; color: #8a857d; }
.scene3d :deep(.room-tag[data-status='alert']) { border-color: #f0b27a; }
.scene3d :deep(.room-tag[data-status='alert']) b { color: #b45309; }
</style>

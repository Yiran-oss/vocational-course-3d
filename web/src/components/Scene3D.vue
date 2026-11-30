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
  group: THREE.Group
  plate: THREE.Mesh
  statusLight: THREE.Mesh
  label: CSS2DObject
}
const nodes = new Map<string, RoomNode>()

/** 中性色板：接近真实室内场景 */
const C = {
  bg: 0xf2f4f7,
  floor: 0xe6eaef,
  wall: 0xf7f9fb,
  wallLine: 0xd6dce4,
  desk: 0xcdd5df,
  deskTop: 0xe9edf2,
  equip: 0xb9c4d1,
  idle: 0x9aa7b5,
  busy: 0x2fa8d8,
  alert: 0xe8894a,
}

function buildRoom(room: RoomView, x: number, z: number) {
  const group = new THREE.Group()
  group.position.set(x, 0, z)

  // 房间地面
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 0.16, 5),
    new THREE.MeshStandardMaterial({ color: C.floor, roughness: 0.95 }),
  )
  plate.position.y = 0.08
  plate.receiveShadow = true
  plate.userData.roomId = room.id
  group.add(plate)

  // 三面矮墙（玻璃隔断感）
  const wallMat = new THREE.MeshStandardMaterial({
    color: C.wall, roughness: 0.6, metalness: 0.05,
    transparent: true, opacity: 0.92,
  })
  const back = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.6, 0.12), wallMat)
  back.position.set(0, 1.3, -2.44); back.castShadow = true; back.receiveShadow = true
  group.add(back)

  const left = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 5), wallMat)
  left.position.set(-3.14, 1.3, 0); left.castShadow = true
  group.add(left)

  // 前排矮墙（不挡视线）
  const front = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.5, 0.1),
    new THREE.MeshStandardMaterial({ color: C.wallLine, roughness: 0.8 }))
  front.position.set(0, 0.25, 2.45)
  group.add(front)

  // 实训台：两排，每排 3 张
  const deskMat = new THREE.MeshStandardMaterial({ color: C.deskTop, roughness: 0.7 })
  const legMat = new THREE.MeshStandardMaterial({ color: C.desk, roughness: 0.8 })
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const desk = new THREE.Group()
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.75), deskMat)
      top.position.y = 0.78; top.castShadow = true; top.receiveShadow = true
      desk.add(top)
      for (const [dx, dz] of [[-0.65, -0.3], [0.65, -0.3], [-0.65, 0.3], [0.65, 0.3]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.78, 0.07), legMat)
        leg.position.set(dx, 0.39, dz); leg.castShadow = true
        desk.add(leg)
      }
      // 桌面设备
      const equip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.32),
        new THREE.MeshStandardMaterial({ color: C.equip, roughness: 0.5, metalness: 0.3 }))
      equip.position.set(0.35, 0.98, 0); equip.castShadow = true
      desk.add(equip)

      desk.position.set(-1.9 + c * 1.9, 0, -1.2 + r * 2.2)
      desk.userData.roomId = room.id
      group.add(desk)
      // 让整张桌子可点
      const hit = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 0.8),
        new THREE.MeshBasicMaterial({ visible: false }))
      hit.position.copy(desk.position).setY(0.55)
      hit.userData.roomId = room.id
      group.add(hit)
    }
  }

  // 状态指示灯
  const statusLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 20, 16),
    new THREE.MeshStandardMaterial({ color: C.idle, emissive: C.idle, emissiveIntensity: 0.6 }),
  )
  statusLight.position.set(2.6, 2.2, -2.3)
  group.add(statusLight)

  // 标签
  const el = document.createElement('div')
  el.className = 'room-tag'
  el.innerHTML = `<b>${room.name}</b>`
  const label = new CSS2DObject(el)
  label.position.set(0, 3.1, -2.4)
  group.add(label)

  scene.add(group)
  nodes.set(room.id, { group, plate, statusLight, label })
}

function paint() {
  for (const room of props.rooms) {
    const node = nodes.get(room.id)
    if (!node) continue
    const color = room.status === 'alert' ? C.alert : room.status === 'busy' ? C.busy : C.idle
    const mat = node.statusLight.material as THREE.MeshStandardMaterial
    mat.color.setHex(color)
    mat.emissive.setHex(color)
    const el = node.label.element as HTMLElement
    el.dataset.status = room.status
    el.innerHTML = `<b>${room.name}</b><i>${room.lessons} 节 · ${room.capacity} 座</i>`
  }
}

function buildScene() {
  if (!host.value) return
  const w = host.value.clientWidth
  const h = host.value.clientHeight

  scene = new THREE.Scene()
  scene.background = new THREE.Color(C.bg)
  scene.fog = new THREE.Fog(C.bg, 38, 70)

  camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 300)
  camera.position.set(16, 17, 22)

  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setSize(w, h)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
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
  controls.maxDistance = 52
  controls.maxPolarAngle = Math.PI / 2.35
  controls.target.set(0, 0.6, 0)

  // 光照：环境 + 主光（投影）+ 补光
  scene.add(new THREE.HemisphereLight(0xffffff, 0xdde3ea, 1.5))
  const sun = new THREE.DirectionalLight(0xffffff, 2.2)
  sun.position.set(14, 22, 10)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.left = -24
  sun.shadow.camera.right = 24
  sun.shadow.camera.top = 24
  sun.shadow.camera.bottom = -24
  sun.shadow.bias = -0.0005
  scene.add(sun)

  // 地面
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.MeshStandardMaterial({ color: 0xe9edf2, roughness: 1 }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = 0
  ground.receiveShadow = true
  scene.add(ground)

  const grid = new THREE.GridHelper(70, 70, 0xd3dae2, 0xe2e7ed)
  ;(grid.material as THREE.Material).transparent = true
  ;(grid.material as THREE.Material).opacity = 0.55
  grid.position.y = 0.01
  scene.add(grid)

  // 2 行 2 列摆放（按房间数自适应）
  const cols = 2
  props.rooms.forEach((room, i) => {
    const c = i % cols
    const r = Math.floor(i / cols)
    buildRoom(room, (c - 0.5) * 11, (r - 0.5) * 9.4)
  })

  paint()
  animate()

  renderer.domElement.addEventListener('pointerdown', onPick)
  window.addEventListener('resize', onResize)
}

const raycaster = new THREE.Raycaster()
const pointer = new THREE.Vector2()

function onPick(e: PointerEvent) {
  const rect = renderer.domElement.getBoundingClientRect()
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(pointer, camera)
  const hit = raycaster.intersectObjects(scene.children, true)
  for (const h of hit) {
    const roomId = h.object.userData?.roomId
    if (roomId) {
      const room = props.rooms.find((r) => r.id === roomId)
      if (room) emit('select', room)
      return
    }
  }
}

function animate() {
  raf = requestAnimationFrame(animate)
  controls?.update()
  const t = Date.now() / 600
  for (const [id, node] of nodes) {
    const room = props.rooms.find((r) => r.id === id)
    const mat = node.statusLight.material as THREE.MeshStandardMaterial
    mat.emissiveIntensity = room?.status === 'alert' ? 0.5 + Math.abs(Math.sin(t)) * 1.2 : 0.6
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
  host.value?.querySelectorAll('canvas').forEach((n) => n.remove())
})
watch(() => props.rooms, paint, { deep: true })
</script>

<template>
  <div ref="host" class="scene3d" />
</template>

<style scoped>
.scene3d { position: relative; width: 100%; height: 100%; min-height: 400px; overflow: hidden; background: #f2f4f7; }
.scene3d :deep(.room-tag) {
  padding: 3px 8px; font-size: 11px; line-height: 1.35; text-align: center;
  background: rgba(255,255,255,.94); border: 1px solid #dfe4ea; border-radius: 4px;
  color: #2b3440; box-shadow: 0 2px 6px rgba(20,30,45,.08); white-space: nowrap;
}
.scene3d :deep(.room-tag b) { display: block; font-weight: 600; font-size: 11px; }
.scene3d :deep(.room-tag i) { font-style: normal; font-size: 10px; color: #7b8794; }
.scene3d :deep(.room-tag[data-status='busy']) { border-color: #9dd3ea; }
.scene3d :deep(.room-tag[data-status='alert']) { border-color: #f0b27a; }
.scene3d :deep(.room-tag[data-status='alert']) b { color: #b45309; }
</style>

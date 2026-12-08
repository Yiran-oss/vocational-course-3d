<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js'

import type { DevicePart } from './types'

const props = defineProps<{ parts: DevicePart[]; height?: string }>()
const emit = defineEmits<{ (e: 'select', part: DevicePart): void }>()

const host = ref<HTMLElement | null>(null)
const exploded = ref(false)
const explodedRef = ref(0)

let renderer: THREE.WebGLRenderer
let labelRenderer: CSS2DRenderer
let scene: THREE.Scene
let camera: THREE.PerspectiveCamera
let controls: OrbitControls
let raf = 0

interface Node { mesh: THREE.Mesh; dir: THREE.Vector3; base: THREE.Vector3 }
const nodes: Node[] = []
const labels = new Map<string, CSS2DObject>()

/** 用几何体拼一台「PLC 实训台」，每个部件独立可动 */
function buildParts() {
  const defs = [
    { id: 'base', size: [5, 0.5, 2.4], pos: [0, 0.25, 0], color: 0xd7dde5, dir: [0, 0, 0] },
    { id: 'cabinet', size: [1.7, 2.2, 1.5], pos: [-1.4, 1.6, 0], color: 0xb9c4d1, dir: [-1.2, 0.4, 0] },
    { id: 'plc', size: [0.9, 0.9, 0.5], pos: [-1.4, 1.6, 0.85], color: 0x2fa8d8, dir: [-1.2, 0.4, 1.4] },
    { id: 'screen', size: [1.5, 1.0, 0.12], pos: [0.9, 1.9, -0.6], color: 0x7f8b99, dir: [0.6, 1.2, -1.2] },
    { id: 'motor', size: [0.9, 0.9, 1.1], pos: [1.5, 0.95, 0.5], color: 0x9aa7b5, dir: [1.4, 0.6, 0.6] },
    { id: 'belt', size: [3.2, 0.18, 0.7], pos: [0.2, 0.62, 0.7], color: 0xc3ccd7, dir: [0, -0.8, 1.2] },
  ]
  defs.forEach((d, i) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(d.size[0], d.size[1], d.size[2]),
      new THREE.MeshStandardMaterial({ color: d.color, roughness: 0.5, metalness: 0.35 }),
    )
    mesh.position.set(d.pos[0], d.pos[1], d.pos[2])
    mesh.userData.partId = d.id
    scene.add(mesh)

    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(mesh.geometry),
      new THREE.LineBasicMaterial({ color: 0x9fb0c2, transparent: true, opacity: 0.55 }),
    )
    mesh.add(edges)

    nodes.push({
      mesh,
      base: mesh.position.clone(),
      dir: new THREE.Vector3(d.dir[0], d.dir[1], d.dir[2]),
    })

    const part = props.parts[i] ?? { id: d.id, name: d.id, spec: '' }
    const el = document.createElement('div')
    el.className = 'hotspot'
    el.innerHTML = `<i></i><span>${part.name}</span>`
    el.addEventListener('click', () => emit('select', part))
    const label = new CSS2DObject(el)
    label.position.set(d.pos[0], d.pos[1] + d.size[1] / 2 + 0.35, d.pos[2])
    scene.add(label)
    labels.set(d.id, label)
  })
}

function buildScene() {
  if (!host.value) return
  const w = host.value.clientWidth
  const h = host.value.clientHeight

  scene = new THREE.Scene()
  scene.background = new THREE.Color(0xf2f4f7)
  scene.fog = new THREE.Fog(0xf2f4f7, 20, 42)

  camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100)
  camera.position.set(6, 5, 8)

  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setSize(w, h)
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
  controls.target.set(0, 1.2, 0)
  controls.minDistance = 4
  controls.maxDistance = 18
  controls.maxPolarAngle = Math.PI / 2.1

  scene.add(new THREE.HemisphereLight(0xffffff, 0xdde3ea, 1.6))
  const key = new THREE.DirectionalLight(0xffffff, 2)
  key.position.set(6, 9, 6)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  scene.add(key)
  const rim = new THREE.PointLight(0xbfd3e6, 18, 30)
  rim.position.set(-6, 4, -4)
  scene.add(rim)

  const grid = new THREE.GridHelper(24, 24, 0xd3dae2, 0xe2e7ed)
  ;(grid.material as THREE.Material).transparent = true
  ;(grid.material as THREE.Material).opacity = 0.6
  grid.position.y = 0.002
  scene.add(grid)

  buildParts()
  animate()
  window.addEventListener('resize', onResize)
}

function animate() {
  raf = requestAnimationFrame(animate)
  // 分解系数平滑过渡
  const target = exploded.value ? 1 : 0
  explodedRef.value += (target - explodedRef.value) * 0.08

  for (const n of nodes) {
    n.mesh.position.copy(n.base).addScaledVector(n.dir, explodedRef.value)
  }
  for (const [id, label] of labels) {
    const n = nodes.find((x) => x.mesh.userData.partId === id)
    if (!n) continue
    label.position.set(
      n.mesh.position.x,
      n.mesh.position.y + (n.mesh.geometry as THREE.BoxGeometry).parameters.height / 2 + 0.35,
      n.mesh.position.z,
    )
  }

  controls?.update()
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

function toggleExplode() {
  exploded.value = !exploded.value
}

defineExpose({ toggleExplode })

onMounted(buildScene)
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  window.removeEventListener('resize', onResize)
  renderer?.dispose()
  controls?.dispose()
  host.value?.querySelectorAll('canvas').forEach((n) => n.remove())
})
</script>

<template>
  <div class="viewer">
    <div ref="host" class="viewer__canvas" :style="height ? { height } : undefined" />
    <div class="viewer__bar">
      <button class="btn" :class="{ on: exploded }" @click="toggleExplode">
        {{ exploded ? '还原' : '分解视图' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.viewer { position: relative; width: 100%; height: 100%; min-height: 360px; overflow: hidden; }
.viewer__canvas { position: absolute; inset: 0; background: #f2f4f7; }
.viewer__bar { position: absolute; left: 12px; bottom: 12px; }
.btn { padding: 6px 14px; font-size: 12px; background: #fff;
  border: 1px solid var(--el-border-color); color: var(--text-2); border-radius: 4px; box-shadow: 0 1px 2px rgba(20,30,45,.06); }
.btn.on { background: var(--el-color-primary); color: #fff; border-color: var(--el-color-primary); }
.viewer :deep(.hotspot) { display: flex; align-items: center; gap: 4px; font-size: 11px;
  color: #acd2f2; pointer-events: auto; cursor: pointer; white-space: nowrap; }
.viewer :deep(.hotspot i) { width: 8px; height: 8px; border-radius: 50%; background: #2fa8d8;
  box-shadow: 0 0 0 3px rgba(47,168,216,.18); }
.viewer :deep(.hotspot span) { background: rgba(255,255,255,.95); padding: 1px 6px;
  border: 1px solid #dfe4ea; border-radius: 3px; color: #2b3440; box-shadow: 0 1px 4px rgba(20,30,45,.08); }
</style>

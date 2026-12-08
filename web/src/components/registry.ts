/**
 * 组件注册表：组件市场的最小实现。
 * 每个组件声明 props / events / slots / 示例，页面据此渲染文档，平台据此列出可复用能力。
 */
export interface PropDoc {
  name: string
  type: string
  required?: boolean
  default?: string
  desc: string
}

export interface ComponentDoc {
  name: string
  title: string
  group: '3d' | 'chart' | 'layout'
  version: string
  desc: string
  props: PropDoc[]
  events: { name: string; payload: string; desc: string }[]
  slots: { name: string; desc: string }[]
  usage: string
}

export const componentRegistry: ComponentDoc[] = [
  {
    name: 'Scene3D',
    title: '3D 实训楼场景',
    group: '3d',
    version: '1.2.0',
    desc: '程序化建模的实训楼场景：教室状态着色、鼠标拾取、悬停/选中态、入场动画。零外部模型资产。',
    props: [
      { name: 'rooms', type: 'RoomView[]', required: true, desc: '教室列表：id/name/capacity/status/lessons' },
      { name: 'height', type: 'string', default: '100%', desc: '容器高度' },
    ],
    events: [{ name: 'select', payload: 'RoomView', desc: '点击教室时触发，返回被点中的教室' }],
    slots: [],
    usage: `<Scene3D :rooms="rooms" @select="onSelect" />`,
  },
  {
    name: 'DeviceViewer',
    title: '设备分解视图',
    group: '3d',
    version: '1.1.0',
    desc: 'PLC 实训台程序化模型：6 个部件、分解视图、CSS2D 热点，点击部件返回参数。',
    props: [
      { name: 'parts', type: 'Part[]', required: true, desc: '部件列表：id/name/spec' },
      { name: 'height', type: 'string', default: '100%', desc: '容器高度' },
    ],
    events: [{ name: 'select', payload: 'Part', desc: '点击部件时触发，返回部件参数' }],
    slots: [],
    usage: `<DeviceViewer :parts="parts" @select="onPart" />`,
  },
  {
    name: 'ScheduleGrid',
    title: '排课网格（逻辑内嵌）',
    group: 'layout',
    version: '0.9.0',
    desc: '5×6 课表网格：按班级/教师/教室三种视角渲染，冲突与待审状态着色（当前内嵌在 Task 页，待抽取）。',
    props: [
      { name: 'rows', type: 'Schedule[]', required: true, desc: '当前视角下的排课记录' },
      { name: 'mode', type: "'class'|'teacher'|'room'", default: 'class', desc: '视角' },
    ],
    events: [{ name: 'pick', payload: 'Schedule', desc: '点击课表格子' }],
    slots: [],
    usage: `<!-- 计划抽取，当前见 Task.vue -->`,
  },
]

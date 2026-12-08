/** 3D 组件的公共类型（供组件、页面、组件文档共享） */
export type RoomStatus = 'idle' | 'busy' | 'alert'

export interface RoomView {
  id: string
  name: string
  capacity: number
  status: RoomStatus
  lessons: number
}

export interface DevicePart {
  id: string
  name: string
  spec: string
}

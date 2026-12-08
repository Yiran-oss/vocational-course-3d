/**
 * 组件工厂：可拖入画布的组件及其属性表单定义。
 * 与 components/registry.ts（3D 组件文档）互补：这里描述“能拼页面”的最小组件集。
 */
export type FieldType = 'string' | 'textarea' | 'number' | 'select' | 'json'

export interface FieldDoc {
  key: string
  label: string
  type: FieldType
  options?: string[]
  desc?: string
}

export interface BuilderComponent {
  type: string
  title: string
  icon: string
  desc: string
  fields: FieldDoc[]
  defaults: Record<string, unknown>
}

export const builderComponents: BuilderComponent[] = [
  {
    type: 'Text',
    title: '文本',
    icon: 'T',
    desc: '标题或说明文字',
    fields: [
      { key: 'text', label: '内容', type: 'textarea' },
      { key: 'size', label: '字号', type: 'select', options: ['14px', '18px', '24px', '32px'] },
      { key: 'align', label: '对齐', type: 'select', options: ['left', 'center', 'right'] },
    ],
    defaults: { text: '这是一个标题', size: '24px', align: 'left' },
  },
  {
    type: 'Table',
    title: '表格',
    icon: '▦',
    desc: '静态数据表格（列/行用 JSON 填）',
    fields: [
      { key: 'title', label: '标题', type: 'string' },
      { key: 'columns', label: '列（JSON 数组）', type: 'json' },
      { key: 'rows', label: '行（JSON 二维数组）', type: 'json' },
    ],
    defaults: {
      title: '岗位技能对照',
      columns: ['技能', '要求'],
      rows: [['PLC', '能独立接线调试'], ['HMI', '能完成画面组态']],
    },
  },
  {
    type: 'KnowledgeQA',
    title: '知识问答',
    icon: '?',
    desc: 'AI 组件：选择知识库，输入问题得到带引用的回答',
    fields: [
      { key: 'title', label: '标题', type: 'string' },
      { key: 'kbId', label: '知识库', type: 'select', options: ['kb-train'] },
      { key: 'placeholder', label: '输入提示', type: 'string' },
    ],
    defaults: { title: '实训知识问答', kbId: 'kb-train', placeholder: '例如：PLC 接线前要做哪些检查？' },
  },
  {
    type: 'Scene3D',
    title: '3D 实训楼',
    icon: '◈',
    desc: '复用 Scene3D 组件，数据为演示教室',
    fields: [
      { key: 'height', label: '高度', type: 'select', options: ['240px', '320px', '420px'] },
    ],
    defaults: { height: '320px' },
  },
]

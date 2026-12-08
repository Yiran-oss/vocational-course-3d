/**
 * 组件清单（服务端为唯一权威来源）。
 * 前端页面工厂与渲染器都从这里取组件定义：版本、状态（健康/测试中）、字段与默认值。
 * 外部组件（后续）可在这里追加，或由组件服务注册接口写入。
 */
export const COMPONENT_CATALOG = [
  {
    type: 'Text',
    title: '文本',
    version: '1.0.0',
    status: 'healthy',
    group: 'basic',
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
    version: '1.0.0',
    status: 'healthy',
    group: 'basic',
    desc: '静态数据表格（列/行用 JSON）',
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
    type: 'Scene3D',
    title: '3D 实训楼',
    version: '1.2.0',
    status: 'healthy',
    group: '3d',
    desc: '复用 Scene3D 组件，展示实训教室状态',
    fields: [{ key: 'height', label: '高度', type: 'select', options: ['240px', '320px', '420px'] }],
    defaults: { height: '320px' },
  },
  {
    type: 'KnowledgeQA',
    title: '知识问答',
    version: '0.9.0',
    status: 'beta',
    group: 'ai',
    desc: 'AI 组件：选择知识库，输入问题得到带引用的回答',
    fields: [
      { key: 'title', label: '标题', type: 'string' },
      { key: 'kbId', label: '知识库', type: 'select', options: ['kb-train'] },
      { key: 'placeholder', label: '输入提示', type: 'string' },
    ],
    defaults: { title: '实训知识问答', kbId: 'kb-train', placeholder: '例如：PLC 接线前要做哪些检查？' },
  },
]

export const catalogItem = (type) => COMPONENT_CATALOG.find((c) => c.type === type)

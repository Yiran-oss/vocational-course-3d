/** 岗评实训任务种子（迁移脚本与内存回退共用） */
export const TRAINING_TASKS = [
  {
    id: 'tt1', roomId: 'r1', partId: 'plc', title: 'PLC 接线与程序下载', maxScore: 100,
    criteria: [
      { name: '接线正确', score: 40 },
      { name: '程序下载成功', score: 30 },
      { name: '运行正常', score: 30 },
    ],
  },
  {
    id: 'tt2', roomId: 'r1', partId: 'motor', title: '电机正反转控制', maxScore: 100,
    criteria: [
      { name: '主回路接线', score: 50 },
      { name: '控制回路', score: 30 },
      { name: '调试运行', score: 20 },
    ],
  },
  {
    id: 'tt3', roomId: 'r2', partId: 'screen', title: 'HMI 画面组态', maxScore: 100,
    criteria: [
      { name: '画面布局', score: 50 },
      { name: '变量绑定', score: 50 },
    ],
  },
]

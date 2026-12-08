/**
 * 知识库（AI 组件的最小实现）：
 * - 现在用 bigram 词面检索 + 抽取式回答（零依赖、可解释、可离线）；
 * - 之后可替换为向量检索或 LLM 生成，接口不变。
 */
export const KB_DOCS = [
  {
    id: 'kb1', kbId: 'kb-train', title: 'PLC 接线前的安全检查',
    content: '接线前必须断电挂牌，用万用表确认无残压；检查端子排无松动、线号与图纸一致；接地电阻不大于 4Ω。完成后方可上电试运行。',
  },
  {
    id: 'kb2', kbId: 'kb-train', title: 'PLC 程序下载失败排查',
    content: '先确认编程电缆与驱动正常、PLC 处于 STOP 模式；检查 IP 网段是否与电脑一致；若提示端口占用，关闭其他编程软件；仍失败时核对 CPU 型号与固件版本。',
  },
  {
    id: 'kb3', kbId: 'kb-train', title: 'HMI 画面组态规范',
    content: '画面按“总览—单元—设备”三级组织；常用按钮不小于 44×44px；报警用红色、正常用绿色；变量命名与 PLC 符号表保持一致。',
  },
  {
    id: 'kb4', kbId: 'kb-train', title: '电机正反转控制考核要点',
    content: '主回路接线正确（40 分）、控制回路互锁可靠（30 分）、调试运行无短路与异响（20 分）、安全操作规范（10 分），总分 100。',
  },
  {
    id: 'kb5', kbId: 'kb-train', title: '实训设备日常保养',
    content: '每日清理台面与导轨、检查急停按钮；每周紧固端子、清理风扇滤网；每月校验仪表、记录绝缘电阻；发现异响或过热立即停用报修。',
  },
  {
    id: 'kb6', kbId: 'kb-train', title: '岗评评分与申诉流程',
    content: '评分由两名考评员独立打分取平均，分差超过 10 分由第三方复评；学员对结果有异议，可在 3 个工作日内提交申诉，附操作记录与照片。',
  },
  {
    id: 'kb7', kbId: 'kb-train', title: '实训室安全用电规定',
    content: '禁止带电插拔、禁止私自改线；使用漏电保护插座；设备外壳必须可靠接地；离开工位须断电并挂“禁止合闸”牌。',
  },
  {
    id: 'kb8', kbId: 'kb-train', title: '传送带机构调试步骤',
    content: '先手动盘车确认无卡阻；再低速点动观察跑偏，调整张紧与托辊；最后按工艺速度连续运行 10 分钟，记录电流与温升。',
  },
]

/** 中文 bigram + 英文/数字词，用于词面检索 */
function tokens(text) {
  const s = String(text).toLowerCase()
  const out = new Set()
  for (const w of s.match(/[a-z0-9]+/g) ?? []) out.add(w)
  const zh = s.replace(/[^\u4e00-\u9fa5]/g, '')
  for (let i = 0; i < zh.length - 1; i++) out.add(zh.slice(i, i + 2))
  return out
}

export function searchKb(docs, query, k = 3) {
  const q = tokens(query)
  if (!q.size) return []
  return docs
    .map((d) => {
      const t = tokens(`${d.title} ${d.content}`)
      let hit = 0
      for (const g of q) if (t.has(g)) hit++
      const score = hit / Math.sqrt(q.size * Math.max(t.size, 1))
      return { doc: d, score: Number(score.toFixed(4)) }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
}

/** 抽取式回答：只依据命中文档，不编造 */
export function answerFrom(docs, query) {
  const hits = searchKb(docs, query)
  if (!hits.length) {
    return {
      mode: 'rule',
      answer: '知识库里没有找到相关内容。可以换个说法，或联系管理员补充资料。',
      sources: [],
    }
  }
  const top = hits[0].doc
  const rest = hits.slice(1).map((h) => `《${h.doc.title}》`).join('、')
  const answer =
    `依据《${top.title}》：${top.content}` +
    (rest ? `\n\n相关条目：${rest}` : '')
  return {
    mode: 'rule',
    answer,
    sources: hits.map((h) => ({ id: h.doc.id, title: h.doc.title, score: h.score })),
  }
}

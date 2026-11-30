/** 时间槽：第 w 周、周 d、第 p 节（每天 6 节） */
export const PERIODS = [1, 2, 3, 4, 5, 6]
export const WEEKDAYS = [1, 2, 3, 4, 5]

export const slotKey = (s) => `w${s.week}-d${s.day}-p${s.period}`
export const slotLabel = (s) => `第${s.week}周 周${'一二三四五'[s.day - 1]} 第${s.period}节`

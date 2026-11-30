# 双高职教 · 选课排课系统（Demo）

面向「AI+教育实训 / 职教课程管理」场景，覆盖排课业务规则、选课校验、实时推送。

## 目录

- `server/` Node 服务（零框架 REST + ws WebSocket）
- `web/`（待建）Vue3 + Three.js 前端

## 运行

```bash
cd server && node src/server.js 9200
node src/schedule.test.js     # 排课规则单测
```

## 排课冲突规则（6 条）

1. `teacher-time` 教师同一时间只能一节课
2. `class-time` 班级同一时间只能一节课
3. `room-time` 教室同一时间只能一节课
4. `room-capacity` 教室容量 ≥ 班级人数
5. `room-type` 教室类型匹配课程要求（普通/机房/实训室）
6. `teacher-subject` 教师具备该课程授课资质

## 选课规则

- 容量上限（满员拒绝）
- 同一学生同一时间不能选两门课
- 不能重复选同一节课

## 接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | /api/meta | 全量基础数据 + 统计 |
| GET | /api/schedule | 课表（可按 classId/teacherId/roomId 过滤） |
| POST | /api/schedule | 排课（冲突返回 409 + issues） |
| DELETE | /api/schedule/:id | 退课 |
| POST | /api/enroll | 选课 |
| GET | /api/stats | 教室占用率 / 教师课时 |
| WS | /ws | 排课变更、选课人数实时广播 |

## 审批流

排课提交后进入状态机：

```
teacher 提交 → pending → 教务 approve → approved
                       └→ 教务 reject  → rejected（附驳回原因）
```

- 只有 `approved` / `pending` 计入教室占用
- 教师不能审批（403），重复审批返回 409
- 状态变更通过 WebSocket 广播

## 前端

Vue3 + TS + Vite + Element Plus（暗色主题）+ Three.js

```
/v/      选课排课系统（登录后使用）
/vapi/*  接口代理
/vws     WebSocket 代理
```

## 测试结果

- 排课规则 7/7 通过
- 鉴权 10/10 通过
- 选课三类校验生效
- 审批状态机：提交→通过/驳回→重复审批拦截 全部通过

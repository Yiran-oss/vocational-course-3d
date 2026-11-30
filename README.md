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

## 测试结果

排课规则 7/7 通过；选课三类校验均生效。

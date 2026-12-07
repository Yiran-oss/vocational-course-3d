# 选课排课系统 · 3D 实训楼（Vue3 + Three.js）

面向职教教务场景的可运行 demo：**排课规则校验 → 分级预警 → 审批留痕 → 3D 实训楼可视化**，一条闭环。

> 个人项目，用于能力展示。演示账号与数据均为自建，不含任何真实学校/公司数据。

## 截图

| 3D 实训楼 | 点击教室看课表 |
|---|---|
| ![3D 实训楼](docs/screenshots/home-3d.png) | ![教室详情](docs/screenshots/room-detail.png) |

| 排课工作台 | 预警中心 |
|---|---|
| ![排课工作台](docs/screenshots/task.png) | ![预警中心](docs/screenshots/warn.png) |

## 已验证的能力

- **排课冲突引擎**：6 条规则（教师/班级/教室时段、容量、教室类型、教师资质）拆成纯函数，一次返回**全部**冲突原因，前端 409 展示 + 定位
- **三角色鉴权**：scrypt 加盐哈希 + 会话 token + 写权限集中校验；单测 10/10
- **审批状态机**：`pending → approved / rejected`，带提交人、审批人、时间、意见留痕
- **3D 实训楼**：Three.js 程序化建模（零外部模型资产），教室状态着色、射线拾取、设备 6 部件分解视图、CSS2D 标签
- **实时联动**：WebSocket 广播排课/审批事件，前端指数退避重连，实测排课变更 1.5s 内反映到场景
- **单测**：排课规则 7/7、鉴权 10/10（`node server/src/schedule.test.js && node server/src/auth.test.js`）

## 技术栈

| 层 | 选型 |
|---|---|
| 前端 | Vue 3 + TypeScript + Vite + Element Plus + Three.js |
| 后端 | Node（原生 `http` + `ws`，零框架） |
| 数据 | 内存 seed（重启回滚，见「已知限制」） |
| 部署 | `serve.mjs` 单端口网关（静态资源 + `/vapi` 反代 + `/vws` upgrade） |

## 快速开始

```bash
# 1) 后端
cd server && node src/server.js 9200

# 2) 前端（开发模式，热更新）
cd web && npm i && npm run dev        # http://127.0.0.1:5180/v/

# 或者：构建后用单端口网关跑（更接近部署形态）
cd web && npm i && npm run build
node serve.mjs 8088                   # http://127.0.0.1:8088/v/login
```

演示账号：`admin / admin123`（教务）、`teacher / teacher123`（教师）、`student / student123`（学生）。

## 目录

```
server/src/         server.js(路由) schedule.js(冲突引擎) auth.js(鉴权) seed.js(数据)
web/src/views/      Login / Home(3D大屏) / Base / Task / Warn / Approval
web/src/components/ Scene3D.vue(实训楼) DeviceViewer.vue(设备分解)
docs/spec.md        需求规格（验收标准 + 4 条决策记录）
serve.mjs           单端口网关
```

## 业务规则

排课冲突（命中即 409，返回全部原因）：教师时段、班级时段、教室时段、教室容量、教室类型匹配、教师授课资质。
选课校验：课程容量、重复选课、时间冲突。

## 已知限制（诚实清单）

- 数据在内存，重启回滚；无 MySQL/Redis
- 已驳回的排课仍参与冲突检测（驳回后同槽位重排会被拒）
- 教师撤回排课返回 403（权限按精确路径匹配，`DELETE /api/schedule/:id` 未放行）
- 审批通过时不重新校验冲突
- 基础数据页为只读，未实现增删改查
- 无自动化 e2e、无部署流水线、无性能实测数据
- 3D 场景为 4 间教室（数据驱动，非 6 间）

## 说明

- 仅本地/演示用途，未上线、未接入真实业务数据
- 未附带 LICENSE；如需引用请先联系作者

## 更新记录（摘要）

- 2026-11-30：3D 场景写实化、悬停高亮 / 选中描边 / 入场动画、审批状态机、预警规则引擎
- 2026-11-30：排课冲突引擎 + 选课校验 + WebSocket 推送、真登录（scrypt + token）

# AI 应用搭建平台 · 职教实训（Vue3 + Three.js + MySQL）

一个可运行的「低代码平台 + 第一个业务应用」demo：

- **平台**：组件市场（`/api/components`，含版本/健康状态）→ 页面工厂（`/v/builder`，组件拼页面）→ 发布（`/v/app/:id`）；
- **AI 组件**：知识问答（`KnowledgeQA`），选知识库即可问，回答带引用；
- **第一个应用**：职教实训管理（3D 实训楼 + 课表 + 岗评 + 知识问答），由平台组件拼成。

> 个人项目，用于能力展示。演示账号与数据均为自建，不含任何真实学校/公司数据。

**在线演示：<https://3d.ceping.fun/v/login>**（Caddy 自动 HTTPS，Node 服务只监听回环，公网仅 80/443）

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
- **权限边界**：教师只能撤回自己提交的排课（他人 403）；已通过的排课需教务撤销
- **审批前复检**：状态流转前再跑一次冲突检测，冲突则 409 并返回原因
- **驳回可重排**：已驳回的排课不再占用资源（回归用例覆盖）
- **测试**：排课规则 8/8、鉴权 10/10、端到端冒烟 10/10

## 核心能力（最近 4 个迭代）

| 能力 | 说明 |
|---|---|
| **RBAC** | 角色→菜单/按钮/数据范围集中定义（`server/src/permissions.js`）；admin=全部、teacher=自己的排课、student=本班；`/api/me/permissions` 前后端共用 |
| **审计日志** | 登录 / 新增排课 / 审批 / 删除 / 评分均留痕，`audit_log` 表 + `/api/audit`（仅 admin） |
| **组件注册表** | `web/src/components/registry.ts` 声明 props/events/usage；`/v/docs` 页面可查、可在线预览、一键复制用法 |
| **岗评闭环** | 3D 设备部件 → 实训任务 → 评分项 → 打分入库（`training_tasks` / `training_scores`），评分与审计同一事务 |
| **事务** | 排课新增/审批/删除、评分写入均为「业务行 + 审计行」同一事务 |
| **页面工厂（低代码切片）** | `/v/builder`：左侧组件库 → 画布 → 属性面板 → 保存发布；schema 存 `app_pages` 表，`/v/app/:id` 用同一份组件契约渲染，**业务人员不写代码即可拼出页面** |

## 技术栈

| 层 | 选型 |
|---|---|
| 前端 | Vue 3 + TypeScript + Vite + Element Plus + Three.js |
| 后端 | Node（原生 `http` + `ws`，零框架） |
| 数据 | MySQL 8（RDS，TLS 强校验）；未配置 DB_HOST 时回退内存 seed |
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

## 数据层（MySQL）

11 张表全部落库：`users / schedules / teachers / classes / courses / rooms / enrollments / training_tasks / training_scores / audit_log / app_pages`。连接强制 TLS：

```bash
DB_HOST=... DB_PORT=3306 DB_USER=vc_app DB_PASS=... DB_NAME=vc_demo \
DB_SSL_CA=/opt/rds-ca/ApsaraDB-CA-Chain.pem \
  node scripts/seed-to-mysql.mjs      # 幂等迁移
```

- 账号 `vc_app` 只有 `vc_demo` 的 `SELECT/INSERT/UPDATE/DELETE/CREATE/ALTER/INDEX`，无 DROP、无跨库；
- 服务启动时从库加载并缓存，写操作同步落库；未设 `DB_HOST` 时自动走内存（本地开发/单测不受影响）；
- 已验证：重启后新建与审批的排课仍在。

## 测试

```bash
npm test          # 单测：排课规则 + 鉴权（需要 server/ 下 npm i）
npm run smoke     # 端到端冒烟：起临时服务，验证 10 条链路（含 WebSocket 广播）
```

冒烟覆盖：登录 → 冲突 409（一次返回全部原因）→ 教师提交待审 → 撤回本人/他人 → 审批通过 → 重复审批 409 → 驳回后同槽位重排 → WS 收到 `schedule:add`。

## 部署形态（演示机）

```
公网 22 / 80 / 443
  └─ Caddy :443  ──reverse_proxy──>  127.0.0.1:8090（网关 serve.mjs）
                                        └──> 127.0.0.1:9100（API）
```

- 两个 Node 服务默认只监听 `127.0.0.1`（`HOST` 环境变量可覆盖），公网入口只有 Caddy；
- 证书由 Caddy 自动签发/续期（Let's Encrypt）；
- systemd 托管：`vc-api`、`vc-web`，均设 `Restart=always` + `MemoryMax`。

## 私有化部署

`deploy/` 下三件套（假设目标机已装 Node 18+ 与 Nginx）：

| 文件 | 用途 |
|---|---|
| `deploy/nginx.conf` | 单端口反代：`/v/` 静态、`/vapi/` 接口、`/vws` WebSocket 升级 |
| `deploy/vocational-course.service` | systemd 托管后端，`Restart=always`，非 root 运行 |
| `deploy/deploy.sh` | 构建前端 → rsync → `npm ci` → 重启 → 健康检查 |

```bash
bash deploy/deploy.sh user@host /opt/vocational-course
```

## 已知限制（诚实清单）

- 无 Redis；无自动化 e2e（有手工冒烟脚本）；组件文档未做在线编辑
- 基础数据页为只读，未实现增删改查
- 无 CI 流水线；部署脚本未在真实机房验证
- 无性能实测数据（首屏 / fps / API p95）
- 3D 场景为 4 间教室（数据驱动，非 6 间）

## 说明

- 仅本地/演示用途，未上线、未接入真实业务数据
- 未附带 LICENSE；如需引用请先联系作者

## 修复记录

| 缺陷 | 修法 |
|---|---|
| 驳回后无法在原槽位重排 | 冲突检测排除 `rejected` 记录；加回归用例 |
| 教师撤回必然 403 | 权限放行 `DELETE /api/schedule/:id`，路由层校验归属 |
| 审批不复检冲突 | `approve` 前重跑 `detectConflicts`，冲突返回 409 |
| 按教师/教室视角排课时班级固定为第一个 | 表单增加班级选择，非班级视角可手动指定 |

## 更新记录（摘要）

- 2026-11-30：3D 场景写实化、悬停高亮 / 选中描边 / 入场动画、审批状态机、预警规则引擎
- 2026-11-30：排课冲突引擎 + 选课校验 + WebSocket 推送、真登录（scrypt + token）

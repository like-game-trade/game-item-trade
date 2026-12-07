# 游戏道具交易系统（Game Item Trade System）

一个面向玩家与管理员的双端游戏道具交易平台：玩家可以浏览商城、购买/上架道具、管理背包，注册即收到「新手大礼包」邮件；管理员可以管理道具、分类、交易记录与玩家账号。

> 毕业设计项目 · Vue 3 + Element Plus + Express + SQL Server

## 界面预览

> 暗色游戏化主题：每个页面都有独立的动效背景（魔法传送门 / 赛博市集 / 铁匠熔炉 / 水晶阁 / 卷轴账房 / 公会大厅），按钮为街机按键风格，标题使用开源像素字体（Ark Pixel，SIL OFL 1.1）。

| 登录（玩家 / 管理员双角色） | 玩家商城（分类筛选 + 分页 + 优先排序） |
|---|---|
| ![登录页](docs/screenshots/01-login.jpg) | ![玩家商城](docs/screenshots/02-player-shop.jpg) |

| 管理员 · 道具管理（27 条 / 3 页） | 管理员 · 交易记录 |
|---|---|
| ![道具管理](docs/screenshots/03-admin-items.jpg) | ![交易记录](docs/screenshots/05-admin-trade.jpg) |

| 管理员 · 玩家管理 | 管理员 · 分类管理 |
|---|---|
| ![玩家管理](docs/screenshots/04-admin-players.jpg) | ![分类管理](docs/screenshots/06-admin-category.jpg) |

| 玩家邮箱（新手大礼包 · 未读角标） | 领取后自动进入背包 |
|---|---|
| ![玩家邮箱](docs/screenshots/07-mail.jpg) | ![背包](docs/screenshots/08-backpack.jpg) |

| 管理员 · 发送邮件（多选玩家 + 自定义物品） | 玩家收到的管理员邮件（发件人：系统管理员） |
|---|---|
| ![发送邮件](docs/screenshots/09-admin-send.jpg) | ![管理员邮件](docs/screenshots/10-mail-from-admin.jpg) |

## 技术栈

| 层 | 技术 |
|---|---|
| 前端 | Vue 3、Vue Router 4、Element Plus、Vite、Axios |
| 后端 | Node.js 20+、Express 5、mssql、jsonwebtoken、bcryptjs |
| 数据库 | SQL Server（开发环境为 2008 R2，兼容更高版本） |
| 鉴权 | JWT（Bearer Token），角色分为 admin / player |

## 目录结构

```
GameItemTrade/
├── frontend/                     # 前端（Vue 3 + Vite）
│   ├── src/
│   │   ├── api/                  # 接口封装（axios 实例 + 拦截器）
│   │   ├── router/               # 路由与登录守卫
│   │   ├── utils/                # 登录态（auth）与格式化工具
│   │   └── views/                # 登录/注册/道具/分类/交易/玩家管理/玩家中心
│   └── vite.config.js
├── backend/                      # 后端（Express）
│   ├── src/
│   │   ├── config/               # 数据库连接、JWT 密钥
│   │   ├── middleware/auth.js    # 鉴权中间件（角色 / 归属校验）
│   │   ├── routes/               # admin / item / category / trade / player / mail
│   │   ├── services/             # 交易与邮箱领域服务（事务 + 行锁）
│   │   └── utils/                # 统一响应与参数校验
│   └── test/run-api-tests.js     # 接口回归测试（54 个用例）
└── db/
    ├── 01_security_and_integrity.sql   # 安全/完整性迁移脚本
    ├── 02_mail_system.sql              # 邮箱系统建表（player_mail / mail_attachments）
    └── game_trade_db_schema.sql        # 由真实库反向生成的完整建库脚本
```

## 快速开始

### 1. 数据库

在 SSMS 中打开并执行：

```sql
-- 方式一：完整建库（含表结构、约束、索引、外键、测试账号）
db/game_trade_db_schema.sql

-- 方式二：已有数据库，只补安全约束与索引
db/01_security_and_integrity.sql

-- 方式三：已有数据库，补充邮箱系统（player_mail / mail_attachments）
db/02_mail_system.sql
```

连接配置写在 `backend/.env`（或系统环境变量），模板见 `backend/.env.example`，**不随仓库提交**：

| 变量 | 默认值 |
|---|---|
| `DB_USER` | （必填，源码不设默认值） |
| `DB_PASSWORD` | （必填，源码不设默认值） |
| `DB_SERVER` | localhost |
| `DB_NAME` | game_trade_db |
| `DB_PORT` | 1433 |
| `JWT_SECRET` | 未设置时自动生成到 `backend/data/jwt.secret` |

### 2. 后端

```bash
cd backend
npm install
npm run start        # 或 npm run dev（nodemon）
```

启动后访问 `http://localhost:3000/api/health` 应返回 `{"code":200}`。

### 3. 前端

```bash
cd frontend
npm install
npm run dev
```

浏览器打开 Vite 输出的地址（默认 `http://localhost:5173`；被占用时会自动切到 5174，后端已允许本机任意端口的 CORS）。

## 测试账号

| 角色 | 账号 | 密码 |
|---|---|---|
| 管理员 | admin12345 | 12345 |
| 玩家 | player12345 | 12345 |

> 其它历史测试账号（player1 / player / admin）密码为 `123456`。

## 主要功能

- **玩家端**：注册登录、商城（分页 10/页、宝物分类优先、分类筛选）、购买道具（自动进背包）、从背包上架、补货、下架退回背包、交易记录。
- **邮箱系统**：新玩家注册时自动收到「新手大礼包」邮件（一套新手护甲 + 3 瓶治疗药水 + 新手短剑），支持未读/已读状态（Tab 上显示未读数角标）、一键领取（事务 + 行锁，防重复领取，附件自动入背包）、随时删除（已读未读、领取与否都可删）。
- **管理端**：道具管理（分页、搜索、上架/编辑/下架）、分类管理（引用校验）、交易与补货记录、玩家管理（注销并级联清理）。
- **管理员发信**：任意管理页点「发送邮件」，多选收件人（支持全选）、自定义标题与备注、动态增删多件物品（名称/数量自由填写，分类只能从系统已有分类中选择）；玩家侧发件人统一显示为「系统管理员」。
- **安全与一致性**：JWT 鉴权与角色/归属校验、购买流程事务化（UPDLOCK 行锁，防超卖/防半扣款）、金币非负约束、统一错误响应（不泄露 SQL）。

## 接口回归测试

```bash
cd backend
npm run test:api
```

覆盖：未登录 401、越权 403、匿名注册管理员、并发抢购、并发透支、非法参数、404/409、错误脱敏、邮箱领取与重复领取、管理员群发与分类校验等 54 个用例。

## 已知限制

- 交易记录、补货记录、玩家管理列表尚未分页（数据量小时影响不大）。
- 邮箱列表一次返回全部邮件（当前每人物品量小，未做分页）。
- 未接入 HTTPS 与接口限流。
- 开发环境使用 SQL Server 2008 R2，生产建议升级到受支持的版本。

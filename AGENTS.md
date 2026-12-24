# AGENTS.md · 协作与版本管理规范

本文件面向所有参与本项目的 AI 助手与开发者。**开始写代码前请先读完本文**，改完代码后必须按本文完成版本管理。

---

## 一、项目速览

| 项目 | 说明 |
|---|---|
| 项目 | 五子棋双人对战（单文件 HTML 本地版 + 微信小程序云开发联机版） |
| 仓库 | https://github.com/Lidianhua-ch/dianhua |
| 主分支 | `main`（已跟踪 `origin/main`） |
| 小程序 AppID | `wx9e04962ad00b9d48` |
| 云开发环境 | `cloud1-d7g6sgd222be8630e` |
| 工程根目录 | 仓库根目录下的 `miniprogram_gomoku/` |

---

## 二、改完代码必须走的流程

每次完成一处改动，按顺序执行以下 5 步，**不允许只改代码不提交**：

```powershell
# 1. 确认改动范围，避免误提交
git status --short

# 2. 精确暂存（按文件/目录，禁止 git add . 无脑全加）
git add miniprogram_gomoku/miniprogram/pages/game/game.js

# 3. 按规范提交
git commit -m "fix(game): 修复非自己回合仍可落子"

# 4. 推送远程
git push origin main

# 5. 确认结果
git log --oneline -3
```

### 提交信息格式

```
<type>(<scope>): <中文描述>
```

| type | 使用场景 |
|---|---|
| `feat` | 新增功能 |
| `fix` | 修复缺陷 |
| `docs` | 文档变更 |
| `refactor` | 重构（不改变行为） |
| `style` | 样式/格式调整 |
| `chore` | 配置、依赖、构建相关 |

| scope | 覆盖范围 |
|---|---|
| `game` | 对局逻辑、棋盘页面交互 |
| `cloud` | 云函数、数据库 |
| `app` | 全局配置（app.json / app.wxss 等） |
| `docs` | 文档 |

示例：
- `feat(game): 联机再来一局改为双方确认制`
- `fix(cloud): 新增 getRoomState 云函数专门用于轮询查询`
- `chore(app): 开启 lazyCodeLoading 按需注入`

---

## 三、硬性约束

1. **一次提交只解决一个问题**，功能、修复、格式化不得混在同一次提交里。
2. **禁止提交**：`node_modules/`、`project.private.config.json`、`*.log`、临时调试脚本、编辑器配置（已在 `.gitignore` 中声明）。
3. **提交信息必须写清楚"改了什么"**，不允许 `update`、`修改一下`、`fix bug` 这类无信息量的描述。
4. **推送前确认网络**：国内直连 `github.com:443` 会超时，需先开启 VPN。
5. 文档与代码同步：功能有变更时，同步更新 `README.md` 的功能清单与迭代记录。

---

## 四、小程序特有的发布联动（容易漏）

Git 提交只管理源码，**不会自动生效到线上**。改完代码后还需：

| 改动位置 | 额外必须做的事 |
|---|---|
| `cloudfunctions/**` 任意文件 | 在微信开发者工具中**重新上传并部署该云函数**，否则线上仍跑旧逻辑 |
| `miniprogram/**` 前端文件 | 重新上传体验版，**版本号递增**（如 1.0.6 → 1.0.7），再到 mp.weixin.qq.com 选为体验版 |
| `app.js` 的云环境 `env` | 确认与云开发控制台环境 ID 一致，否则所有云函数调用失败 |

---

## 五、已知环境限制

| 限制 | 说明 |
|---|---|
| 未认证小程序 | 普通好友无法直接打开分享卡片，需先把好友加为「体验成员」，用体验版小程序码进入 |
| 测试号 | `touristappid` 不支持云开发，必须使用正式 AppID |
| 推送网络 | 需 VPN，否则 `git push` 连接 443 失败 |
| 提交作者 | 本机全局身份为 `李殿华 <2011896005@qq.com>`，**不要用 `-c user.name=...` 覆盖**，否则 GitHub 贡献不归属账号 |

---

## 六、代码结构速查

```
gomoku.html                         # 单文件网页版，双击即玩
miniprogram_gomoku/
├── project.config.json             # appid / compileType / libVersion
├── miniprogram/
│   ├── app.js                      # 云开发初始化（env）
│   ├── app.json                    # 路由与 lazyCodeLoading
│   ├── utils/gomoku.js             # 核心规则（纯函数，可单测）
│   └── pages/
│       ├── index/                  # 首页：创建/加入房间、本地同屏
│       └── game/                   # 对局页：Canvas 棋盘、计时、弹窗、联机同步
└── cloudfunctions/
    ├── createRoom/                 # 创建房间，生成 6 位房间号
    ├── joinRoom/                   # 好友加入，写入 guestOpenid
    ├── move/                       # 落子写入 + 回合校验 + 胜负判定
    ├── getRoomState/               # 只读查询，用于轮询同步
    └── resetRoom/                  # 再来一局：邀请 / 同意 / 重置
```

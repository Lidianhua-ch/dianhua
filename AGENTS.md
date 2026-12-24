# AGENTS.md · Git / GitHub 代码版本管理规范（通用）

本文件面向所有 AI 助手与开发者。**任何项目写完代码后，都必须按本规范完成版本管理。**

本规范与具体项目无关，可直接复制到任意项目根目录使用。

---

## 一、本机环境（已确认事实）

| 项目 | 值 |
|---|---|
| 操作系统 | Windows |
| 终端 | PowerShell 5 |
| Git 版本 | `2.56.0.windows.4` |
| Git 路径 | `D:\Git\cmd\git.exe`（已加入 PATH，任意目录可直接调用 `git`） |
| 凭据管理 | Windows Git Credential Manager（`credential.helper=manager`），首次推送弹窗登录，之后免密 |
| Git 全局身份 | `李殿华` / `2011896005@qq.com` |
| GitHub 账号 | `Lidianhua-ch` |
| 网络限制 | 国内直连 `github.com:443` 会超时，**推送前必须开启 VPN** |

> 以上信息不要擅自更改。提交时禁止用 `git -c user.name=... -c user.email=...` 临时覆盖身份，否则 GitHub 上提交无法归属到本人账号。

---

## 二、新项目首次接入 GitHub

### 1. 本地初始化

```powershell
cd <项目目录>
git init
git branch -M main
```

### 2. 创建远程仓库（需用户本人操作）

在 GitHub 网页新建仓库时：

- **不要**勾选 `Add a README file`
- **不要**选择 `.gitignore`
- **不要**选择 `License`

否则远程会产生初始提交，导致首次推送被拒绝。

### 3. 关联并推送

```powershell
git remote add origin https://github.com/<用户名>/<仓库名>.git
git add .
git commit -m "chore: 初始化项目"
git push -u origin main
```

> `-u` 只需首次使用，用于建立本地 `main` 与 `origin/main` 的跟踪关系。

---

## 三、日常迭代：改完代码必走的 5 步

```powershell
# 1. 确认改动范围
git status --short

# 2. 精确暂存（按文件/目录，而非无脑 git add .）
git add <具体文件或目录>

# 3. 按规范提交
git commit -m "fix: 修复登录态失效未跳转的问题"

# 4. 推送
git push

# 5. 确认结果
git log --oneline -3
git status -sb
```

---

## 四、提交信息规范

采用 Conventional Commits：

```
<type>(<scope>): <中文描述>
```

### type 取值

| type | 使用场景 |
|---|---|
| `feat` | 新增功能 |
| `fix` | 修复缺陷 |
| `docs` | 文档变更 |
| `refactor` | 重构（不改变外部行为） |
| `style` | 样式、格式调整（不影响逻辑） |
| `perf` | 性能优化 |
| `test` | 测试相关 |
| `chore` | 构建、依赖、配置等杂项 |

### scope 取值

按项目模块自定，使用英文小写，例如 `auth`、`api`、`ui`、`cloud`。单模块项目可省略 scope。

### 正确 / 错误示例

| 正确 | 错误 |
|---|---|
| `feat(auth): 增加手机号验证码登录` | `update` |
| `fix(api): 修复分页参数越界导致 500` | `修改一下` |
| `docs: 补充接口说明` | `fix bug` |
| `chore: 升级依赖至 v2.3.0` | `111` |

---

## 五、硬性约束

1. **一次提交只解决一个问题**。功能、修复、格式化不得混在同一次提交中。
2. **提交信息必须说明"改了什么"**，禁止 `update`、`修改`、`fix bug` 这类无信息量描述。
3. **禁止提交以下内容**（应写入 `.gitignore`）：
   - `node_modules/`、`dist/`、`build/` 等依赖与产物
   - 密钥、证书、`.env`、私钥文件
   - 日志 `*.log`、临时脚本、调试输出
   - 编辑器与系统文件：`.idea/`、`.vscode/`、`.DS_Store`、`Thumbs.db`
   - 工具生成的私有配置（如 `project.private.config.json`）
4. **推送前确认 VPN 已开启**，否则 `github.com:443` 连接超时。
5. **不要使用 `--force` 推送到 `main`/`master`**，不要跳过 Git hooks。
6. **不要擅自 amend 或 rebase 已推送的提交**，会改变历史哈希，影响协作者。
7. 代码与文档同步：行为或用法变更时，同步更新 README。

### .gitignore 参考模板

```gitignore
# 依赖与产物
node_modules/
dist/
build/
miniprogram_npm/

# 密钥与环境
.env
.env.*
*.pem
*.key

# 工具私有配置
project.private.config.json

# 日志与临时文件
*.log
tmp/
temp/

# 编辑器与系统
.idea/
.vscode/
.DS_Store
Thumbs.db
```

---

## 六、常见错误与处理

| 现象 | 原因 | 处理 |
|---|---|---|
| `remote origin already exists` | 已存在 origin | 改地址用 `git remote set-url origin <新地址>`，不要重复 add |
| `failed to connect to github.com:443` | 未开 VPN / 网络不通 | 开启 VPN 后重试；先 `git remote -v` 确认地址正确 |
| `rejected (fetch first)` / `non-fast-forward` | 远程有新提交 | 先 `git pull --rebase origin main`，解决冲突后再推 |
| `no upstream branch` | 未建立跟踪关系 | `git push -u origin main` |
| `Author identity unknown` | 未配置身份 | `git config --global user.name/user.email` 设置 |
| 提交作者不是本人 | 被 `-c user.name` 覆盖 | 之后提交不要覆盖；历史如需修正须用户明确同意后 rebase |
| 提交了不该提交的文件 | 暂存范围过大 | `git rm --cached <文件>` 加入 `.gitignore` 后再提交 |

---

## 七、AI 助手执行检查清单

提交前逐项确认：

- [ ] `git status --short` 已确认改动范围，无意外文件
- [ ] 暂存的是本次任务相关文件，未混入无关改动
- [ ] 提交信息符合 `<type>(<scope>): <中文描述>`
- [ ] 一次提交只对应一件事
- [ ] 无密钥、日志、依赖目录入库
- [ ] 推送前已确认 VPN 状态
- [ ] 推送后 `git log --oneline -3` 与 `git status -sb` 结果正常
- [ ] 如推送失败，如实告知用户失败原因，不谎报成功

---

## 八、分支策略（按需启用）

| 场景 | 做法 |
|---|---|
| 个人小项目 | 直接在 `main` 上提交，保持线性历史 |
| 多人协作 / 较大改动 | 从 `main` 切出 `feat/<功能名>` 或 `fix/<问题名>`，完成后合并回 `main` |
| 紧急修复 | 切出 `hotfix/<问题名>`，修复后合并 |

分支命名统一使用英文小写与连字符，不使用中文与空格。

---

## 九、项目专属流程的补充方式

本规范只覆盖通用版本管理。若项目另有发布流程（例如小程序需上传体验版、后端需部署服务器），请在**该项目自己的文档**中单独说明，不要写入本文件，以保持本规范可跨项目复用。

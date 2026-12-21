# 名著库

个人向经典名著在线阅读站，基于 Nuxt 4、SQLite（Node 内置 `node:sqlite`）、Tailwind CSS 4 与 shadcn-nuxt 构建。

## 功能

- 书库首页、分类浏览（按目录结构自动归类）、书名 / 作者 / 分类搜索
- 书籍详情页：封面、作者、简介、章节目录、开始 / 继续阅读
- 自研重排阅读器：目录抽屉、上一篇 / 下一篇、键盘 ←/→ 翻章、字号 / 行距 / 字体 / 版心宽度、纸白 / 米黄 / 护眼 / 夜间主题，保留插图与注释链接
- 本地书架与阅读进度（保存在浏览器 `localStorage`）
- 管理后台：密码登录、扫描书库目录导入 EPUB、上传 EPUB、编辑元数据与发布状态、按源文件重新解析、删除书籍

## 快速开始

环境要求：Node.js 22.5+（推荐与当前开发一致的 Node 26），pnpm。

```bash
pnpm install
# 复制环境变量模板并修改管理员密码与会话密钥
cp .env.example .env
pnpm dev
```

- 默认书库目录：`D:\Data\名著库`，可在 `.env` 中通过 `BOOKS_DIR` 覆盖
- 首次使用：访问 `http://localhost:3000/admin` 登录后点击「扫描新增书籍」，或在终端执行：

```bash
pnpm books:import    # 导入新增书籍，已存在的跳过
pnpm books:reimport  # 强制重新解析全部书籍
```

## 数据说明

- `data/overrides.json`：按书库相对路径配置书名、作者、简介、slug 等，导入时自动应用（已纳入版本管理）
- `data/classics.db`、`data/media/`、`data/uploads/`：SQLite 数据库、封面与插图、上传文件（运行时生成，已忽略）

## 生产部署

```bash
pnpm build
# 在启动环境中提供 NUXT_ADMIN_PASSWORD 与 NUXT_SESSION_SECRET（读取 .env 或由进程环境变量注入）
node .output/server/index.mjs
```

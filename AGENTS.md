# AGENTS.md

这是 **awesome-platform-engineering** 的仓库说明，面向贡献内容和维护网站的开发者与 AI 编码助手。

## 仓库结构

- `README.md`：平台工程资源列表的唯一内容源（按章节组织的 Markdown 列表），保持 GitHub 上可直接阅读。
- `CODE_OF_CONDUCT.md`、`LICENSE`、`.github/ISSUE_TEMPLATE/`：社区约定与内容请求模板，保持原样。
- `src/`：基于 Astro 7 的单页静态网站。
  - `src/lib/list.ts`：构建时解析 `README.md` 的章节、条目、嵌套子项与链接。
  - `src/config/site.ts`：站点元信息与外部链接配置。
  - `src/styles/global.css`、`src/styles/editorial.css`：沿用 PECommunity 新网站 Platform Editorial 设计系统（颜色、字体、版式 tokens）。
  - `src/styles/awesome.css`：紧凑的单页资源列表样式与 iframe 友好的响应式规则。
  - `src/components/`、`src/layouts/`、`src/pages/index.astro`：唯一页面入口与组件。
- `public/`：静态资源（favicon、社交分享图、robots.txt）。
- `scripts/verify-build.mjs`：单页构建与内容校验脚本。

## 单页与 iframe 约定

- 网站只有一个 HTML 入口 `/`（`dist/index.html`），不要重新添加 `/resources`、`/categories`、`/contribute`、`/about` 等多页路由。
- 页面需要可以作为单个 iframe 嵌入其他网站：
  - 不使用满屏高度（`100vh` / `100svh`）或依赖复杂路由的交互；
  - 保持响应式：宽度低至 320px、高度受限时仍可阅读与滚动；
  - 搜索/分类筛选只是单页内渐进增强，禁用 JavaScript 时所有资源仍完整可见。
- 排版保持紧凑、小字号：正文基准 12px，标题使用小号 Display 字号，避免恢复到巨型封面或大卡片。

## 设计系统

沿用 PECommunity/website 合并后的 **Platform Editorial** 设计系统：

- 调色板：炭黑 `#101614`、宣纸 `#F2EADB`、信号青 `#00A88F`、朱红 `#FF5A36`、雾紫 `#B8B0D8`。
- 标题：Noto Serif SC；等宽索引与标签：IBM Plex Mono。
- 视觉语言：杂志式编号、双线/错位阴影、网格底纹、小尺寸贴纸与几何点；不要引入与 Platform Editorial 冲突的风格。

参考实现：<https://github.com/PECommunity/website>（只读参考，不要修改该仓库）。

## 内容更新

资源列表内容只维护 `README.md`。新的资源按现有章节格式追加即可，例如：

```md
- Resource Name https://example.com Short description of the resource.
```

- 继续使用现有章节，不要删除或破坏 README 中带 `id` 的章节标题。
- 网站构建时自动解析 `README.md`，无需手动同步页面数据；如果新增章节，在 `src/lib/list.ts` 的 `sectionMeta` 中补充 slug、中英文标题、描述与强调色。
- 提交新资源也可以使用 `.github/ISSUE_TEMPLATE/new-content-request.md` 模板。

## 网站开发

环境要求：Node.js 22+，pnpm 9.15.2。

```bash
pnpm install
pnpm dev       # http://localhost:4321
pnpm check     # astro check（TypeScript / Astro 校验）
pnpm build     # 构建单页静态站点到 dist/
pnpm verify    # 校验单页构建、内容数量与响应式/iframe 规则
pnpm preview   # 预览构建结果
```

部署：任意静态托管平台均可直接使用 `pnpm build`，发布目录为 `dist/`；可通过环境变量 `SITE_URL` 指定正式站点地址（用于 canonical 与 Open Graph 绝对地址）。

iframe 嵌入示例（页面会随视口宽度重排，高度受限时在 iframe 内自然滚动）：

```html
<iframe
  src="https://your-site.example/"
  title="Awesome Platform Engineering"
  loading="lazy"
  style="width: 100%; height: 600px; border: 0"
></iframe>
```

## 验证清单

1. `pnpm check` 无错误。
2. `pnpm build` 成功，`dist/` 中只有一个 HTML 页面 `index.html`。
3. `pnpm verify` 通过。
4. 如调整样式，请在桌面与移动端视口、以及模拟 iframe 嵌入（窄宽/矮高）场景下检查可读性与滚动。
5. 不要自行合并 PR；提交 PR 后关注 CI 与 review 意见并修复失败项。

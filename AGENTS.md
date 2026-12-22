# AGENTS.md

这是 **awesome-platform-engineering** 的仓库说明，面向贡献内容和维护网站的开发者与 AI 编码助手。

## 仓库结构

- `README.md`：平台工程资源列表的唯一内容源（按章节组织的 Markdown 列表），保持 GitHub 上可直接阅读。
- `CODE_OF_CONDUCT.md`、`LICENSE`、`.github/ISSUE_TEMPLATE/`：社区约定与内容请求模板，保持原样。
- `src/`：基于 Astro 7 的单页静态网站。
  - `src/lib/list.ts`：构建时解析 `README.md` 的章节、条目、嵌套子项与链接。
  - `src/config/site.ts`：站点元信息与外部链接配置。
  - `src/styles/global.css`、`src/styles/editorial.css`：沿用 PECommunity 新网站 Platform Editorial 设计系统（颜色、字体、版式 tokens）。
  - `src/styles/awesome.css`：纯 CSS 多列瀑布流卡片墙、可访问排版与 iframe 友好的响应式规则。
  - `src/components/`、`src/layouts/`、`src/pages/index.astro`：唯一页面入口与组件。
- `public/`：静态资源（favicon、社交分享图、robots.txt）。
- `scripts/verify-build.mjs`：单页构建、内容与可访问性静态校验。
- `scripts/verify-browser.mjs`：基于无头 Chrome 与 axe-core 的可访问性、键盘、缩放/重排、流式排版与 iframe 浏览器验收。

## 单页与 iframe 约定

- 网站只有一个 HTML 入口 `/`（`dist/index.html`），不要重新添加 `/resources`、`/categories`、`/contribute`、`/about` 等多页路由。
- 页面需要可以作为单个 iframe 嵌入其他网站：
  - 不使用满屏高度（`100vh` / `100svh`）或依赖复杂路由的交互；
  - 保持响应式：宽度低至 320px、高度受限时仍可阅读与滚动；在 760px 宽的 420px 高 iframe 和 1000×240 低高度 iframe 中，搜索框应保持在首屏可见；
  - 搜索/分类筛选只是单页内渐进增强，禁用 JavaScript 时所有资源仍完整可见。

## 排版、对比度与布局约束

- **可读字号**：不要回退到 12px/11.5px 正文。基准正文 `0.875rem`（14px）、行高 1.65；资源标题 16px；资源说明 ≥ 13.5px；元数据与控制项至少 12px；最小辅助文本 11px。全部使用相对字号，支持 200% 文本缩放。
- **WCAG 2.2 AA 对比度**：正文使用炭黑 `#101614`，次要文字使用 `#3F4743`（在宣纸/卡片上 ≥ 8:1），浅底链接高亮使用深青 `#005F52`（≥ 5.1:1），深底文字使用 `#F2EADB`/`#E6DFD2`；不要把低对比的 `#00A88F`、`#FF5A36`、`#B8B0D8` 用作浅底正文小字。
- **目标尺寸**：按钮、筛选 chip、搜索框、链接聚焦目标至少 24×24px（实际实现为 30–40px 高）。
- **多列瀑布流卡片墙**：资源使用 `.sw-list`（CSS multi-column：桌面 3 列、≤1100px 2 列、≤620px 1 列）+ `.sw-item` 卡片；卡片 `break-inside: avoid`、自然高度、统一 `12px` 列间距与行间距，沿列连续紧凑堆叠。不要改回等高 grid/flex 行布局（会产生短卡下方大块空白），也不要改成 JS 绝对定位瀑布流（会破坏无 JS 基线与焦点/视觉顺序）。
- **瀑布流阅读顺序**：CSS 多列按列优先排布，DOM 顺序、视觉列顺序与键盘 Tab 顺序一致（先第 1 列自上而下，再第 2 列……）；`verify:browser` 会检查各列内的 DOM left 单调递增、卡片无重叠、间距为 12px，以及 1440/1024/768/390/320 与 iframe 中的列数（3/2/2/1/1，iframe 760/1000 → 2、340 → 1）。
- **语义与键盘**：保留 `lang="zh-CN"`、landmark、单一 `h1`、分区 `h2`、资源 `h3`、跳到资源列表的 skip link、`:focus-visible` 2px 轮廓、筛选按钮 `aria-pressed`、结果计数 `role="status"`/`aria-live="polite"`，以及每资源单一标题链接（不要重复添加“打开”链接增加 tab 停靠）。
- 装饰性元素（网格、贴纸、编号、图标）保持 `aria-hidden="true"`；外链打开新窗口时保留可见/隐藏提示与 `rel="noopener noreferrer"`。

## 设计系统

沿用 PECommunity/website 合并后的 **Platform Editorial** 设计系统：

- 调色板：炭黑 `#101614`、宣纸 `#F2EADB`、信号青 `#00A88F`、朱红 `#FF5A36`、雾紫 `#B8B0D8`；可访问文字色扩展见上节。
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

环境要求：Node.js 22+，pnpm 9.15.2；`pnpm verify:browser` 另需本机 Chrome/Chromium（或通过 `CHROME_BIN` 指定），`axe-core` 已列为 devDependency。

```bash
pnpm install
pnpm dev             # http://localhost:4321
pnpm check           # astro check（TypeScript / Astro 校验）
pnpm build           # 构建单页静态站点到 dist/
pnpm verify          # 单页构建、内容数量、可访问语义、响应式/iframe 规则
pnpm verify:browser  # 无头 Chrome：axe-core WCAG 2.2 AA、键盘、缩放/重排、瀑布流排版、iframe
pnpm preview         # 预览构建结果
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
4. `pnpm verify:browser` 通过（axe-core 0 violations；键盘/焦点/目标尺寸、200% 文本缩放、200% 缩放等效 720px、320px 重排、iframe 760×420 / 340×480 / 1000×240、无 JS 基线均通过）。
5. 如调整样式，手工检查 1440×900（3 列）、768px（2 列）、390×844 / 320px（1 列）与真实 iframe 嵌入截图，确认瀑布流卡片自然堆叠、间距统一、无异常空白且文字清晰可读。
6. 不要自行合并 PR；提交 PR 后关注 CI 与 review 意见并修复失败项。

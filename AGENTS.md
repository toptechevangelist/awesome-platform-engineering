# AGENTS.md

这是 **awesome-platform-engineering** 的仓库说明，面向贡献内容和维护网站的开发者与 AI 编码助手。

## 仓库结构

- `README.md`：平台工程资源列表的唯一内容源（按章节组织的 Markdown 列表），同时保留给 GitHub 直接阅读。
- `CODE_OF_CONDUCT.md`、`LICENSE`、`.github/ISSUE_TEMPLATE/`：社区约定与内容请求模板，保持原样。
- `src/`：基于 Astro 7 的独立静态网站。
  - `src/lib/list.ts`：构建时解析 `README.md` 的章节、条目、嵌套子项与链接。
  - `src/config/site.ts`、`src/config/nav.ts`：站点元信息与导航配置。
  - `src/styles/global.css`、`src/styles/editorial.css`：沿用 PECommunity 新网站的 Platform Editorial 设计系统（颜色、字体、版式与组件样式）。
  - `src/styles/awesome.css`：资源列表网站的补充样式。
  - `src/components/`、`src/layouts/`、`src/pages/`：Astro 页面与组件。
- `public/`：静态资源（favicon、社交分享图等）。
- `scripts/`：可选的本地辅助脚本。

## 设计系统

网站沿用 PECommunity/website 合并后的 **Platform Editorial** 设计系统：

- 调色板：炭黑 `#101614`、宣纸 `#F2EADB`、信号青 `#00A88F`、朱红 `#FF5A36`、雾紫 `#B8B0D8`。
- 标题：Noto Serif SC；等宽索引与标签：IBM Plex Mono。
- 视觉语言：杂志式封面、编号章节、双线边框、错位阴影、网格底纹与社区海报感贴纸。
- 请保持这些 tokens 与类名（`.pe-brand`、`.pe-section`、`.pe-cover`、`.pe-post-index` 等）的一致性，不要引入与 Platform Editorial 冲突的圆角卡片或科技渐变风格。

参考实现：<https://github.com/PECommunity/website>（只读参考，不要在此仓库修改该仓库）。

## 内容更新

资源列表内容只维护 `README.md`。新的资源按现有章节格式追加即可，例如：

```md
- Resource Name https://example.com Short description of the resource.
```

- 继续使用现有的章节（概念、规范/解决方案/项目、会议/活动、社区、图书/报告/白皮书、团队与个人、频道/标签/列表、博客/站点、文章、中文文章、贡献）。
- 网站构建时自动解析 `README.md`，无需手动同步页面数据；不要删除或破坏 README 中带 `id` 的章节标题。
- 如果新增了章节，请在 `src/lib/list.ts` 的 `sectionMeta` 中补充 slug、中英文标题、描述与强调色。
- 提交新资源也可以使用 `.github/ISSUE_TEMPLATE/new-content-request.md` 模板。

## 网站开发

环境要求：Node.js 22+，pnpm 9.x。

```bash
pnpm install
pnpm dev          # http://localhost:4321
pnpm check        # astro check（TypeScript / Astro 校验）
pnpm build        # 生产构建到 dist/
pnpm preview      # 预览构建结果
```

部署：任意静态托管平台均可直接使用 `pnpm build`，发布目录为 `dist/`；可通过环境变量 `SITE_URL` 指定正式站点地址（用于 canonical、sitemap 与 Open Graph 绝对地址）。

## 验证清单

1. `pnpm check` 无错误。
2. `pnpm build` 成功生成静态页面。
3. 检查生成的 `dist/` 包含首页、`/resources`、`/categories`、各分类页面、`/contribute`、`/about`、`/robots.txt` 与 `sitemap-index.xml`。
4. 如调整样式或布局，请在桌面与移动端视口检查明暗主题、导航抽屉、资源搜索筛选与返回顶部按钮。
5. 不要自行合并 PR；提交 PR 后关注 CI 与 review 意见并修复失败项。

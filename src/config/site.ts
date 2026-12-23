export const siteConfig = {
  name: 'Awesome Platform Engineering',
  shortName: 'Awesome PE',
  slogan: 'Curated in the open',
  description:
    'awesome-platform-engineering 单页资源索引：汇集平台工程的概念、规范、解决方案、项目、社区、书籍、博客与中英文文章，沿用 PECommunity Platform Editorial 设计系统。',
  url: process.env.SITE_URL || 'https://awesome-platform-engineering.pages.dev',
  github: 'https://github.com/toptechevangelist/awesome-platform-engineering',
  githubIssues: 'https://github.com/toptechevangelist/awesome-platform-engineering/issues',
  newIssue: 'https://github.com/toptechevangelist/awesome-platform-engineering/issues/new?template=new-content-request.md',
  readme: 'https://github.com/toptechevangelist/awesome-platform-engineering/blob/main/README.md',
  peCommunity: 'https://pecommunity.cn',
  peCommunityBrand: 'https://pecommunity.cn/brand',
  defaultOgImage: '/og/default.png',
  keywords: [
    '平台工程',
    'Platform Engineering',
    'Awesome Platform Engineering',
    '内部开发者平台',
    'IDP',
    '开发者体验',
    'DevOps',
    '云原生',
    'PECommunity',
  ],
  friendlyLinks: [
    { title: 'PECommunity', href: 'https://pecommunity.cn' },
    { title: 'Platform Engineering', href: 'https://platformengineering.org/' },
    { title: 'CNCF', href: 'https://www.cncf.io/' },
    { title: 'Backstage', href: 'https://backstage.io/' },
    { title: 'Platform User Group', href: 'https://pug.fyi/' },
  ],
} as const;

export function absoluteUrl(path = '/') {
  return new URL(path, siteConfig.url).toString();
}

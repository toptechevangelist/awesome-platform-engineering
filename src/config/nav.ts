export interface NavItem {
  title: string;
  href: string;
}

export const navConfig = {
  mainNav: [
    { title: '首页', href: '/' },
    { title: '资源目录', href: '/resources' },
    { title: '分类', href: '/categories' },
    { title: '贡献指南', href: '/contribute' },
    { title: '关于', href: '/about' },
  ] satisfies NavItem[],
  footerExplore: [
    { title: '全部资源', href: '/resources' },
    { title: '资源分类', href: '/categories' },
    { title: '贡献指南', href: '/contribute' },
    { title: '关于本站', href: '/about' },
  ] satisfies NavItem[],
};

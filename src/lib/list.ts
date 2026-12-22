import fs from 'node:fs';
import path from 'node:path';

export interface EntryLink {
  href: string;
  label: string;
}

export interface ListEntry {
  id: string;
  title: string;
  href?: string;
  host?: string;
  date?: string;
  source?: string;
  descriptionHtml: string;
  descriptionText: string;
  links: EntryLink[];
  children: ListEntry[];
}

export interface ListSection {
  id: number;
  slug: string;
  number: string;
  title: string;
  titleZh: string;
  titleEn: string;
  description: string;
  accent: string;
  notesHtml: string;
  notesText: string;
  entries: ListEntry[];
  resourceCount: number;
  href: string;
}

export interface AwesomeListData {
  title: string;
  tagline: string;
  sections: ListSection[];
  contentSections: ListSection[];
  contribution?: ListSection;
  contributionNotesHtml: string;
  totalResources: number;
  totalDomains: number;
  totalLinks: number;
}

interface SectionMeta {
  slug: string;
  titleZh: string;
  titleEn: string;
  description: string;
  accent: string;
}

const sectionMeta: Record<number, SectionMeta> = {
  1: {
    slug: 'concept',
    titleZh: '概念/术语',
    titleEn: 'Concept',
    description: '核心概念、术语表与社区共建的词汇资源，先建立共同语言。',
    accent: '#B8B0D8',
  },
  2: {
    slug: 'specification-solution-project',
    titleZh: '规范/解决方案/项目',
    titleEn: 'Specification/Solution/Project',
    description: '内部开发者平台、开发者门户、框架与工具项目。',
    accent: '#00A88F',
  },
  3: {
    slug: 'conf-event',
    titleZh: '会议/活动',
    titleEn: 'Conf/Event',
    description: '平台工程会议、社区活动与线上分享。',
    accent: '#FF5A36',
  },
  4: {
    slug: 'community',
    titleZh: '社区',
    titleEn: 'Community',
    description: '国内外平台工程社区与交流组织。',
    accent: '#B8B0D8',
  },
  5: {
    slug: 'books-report-whitepaper',
    titleZh: '图书/报告/白皮书',
    titleEn: 'Books/Report/Whitepaper',
    description: '书籍、报告与白皮书，帮助建立系统认知。',
    accent: '#00A88F',
  },
  6: {
    slug: 'team-people',
    titleZh: '团队与个人',
    titleEn: 'Team & People',
    description: '团队博客与个人实践者，持续输出一线经验。',
    accent: '#FF5A36',
  },
  7: {
    slug: 'channel-tag-list',
    titleZh: '频道/标签/列表',
    titleEn: 'Channel/TAG/List',
    description: '内容频道、标签、周刊与延伸列表。',
    accent: '#B8B0D8',
  },
  8: {
    slug: 'blog-website',
    titleZh: '博客/站点',
    titleEn: 'Blog/Website',
    description: '平台工程博客与主题站点。',
    accent: '#00A88F',
  },
  9: {
    slug: 'article',
    titleZh: '文章',
    titleEn: 'Article',
    description: '英文文章、演讲与深度长文。',
    accent: '#FF5A36',
  },
  10: {
    slug: 'chinese-article',
    titleZh: '中文文章',
    titleEn: 'Chinese Article',
    description: '中文文章、翻译与社区洞察。',
    accent: '#B8B0D8',
  },
  11: {
    slug: 'contribution',
    titleZh: '贡献',
    titleEn: 'Contribution',
    description: '通过 Issue 与 PR 参与共建，让列表持续生长。',
    accent: '#00A88F',
  },
};

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeAttr(value: string) {
  return escapeHtml(value).replaceAll('`', '&#96;');
}

function normalizeUrl(raw: string) {
  return raw.trim().replace(/[),.;!?，。；、）】]+$/u, '');
}

function isSafeHref(href: string) {
  return /^(https?:\/\/|mailto:|#)/i.test(href);
}

function hostOf(href?: string) {
  if (!href) return undefined;
  try {
    return new URL(href).hostname.replace(/^www\./u, '');
  } catch {
    return undefined;
  }
}

const mdLinkPattern = /\[([^\]]+)\]\(\s*([^)\s]+)\s*\)/gu;
const bareUrlPattern = /https?:\/\/[^\s<>"'）】]+/gu;

function formatPlainText(value: string) {
  return escapeHtml(value)
    .replace(/\*\*(.+?)\*\*/gu, '<strong>$1</strong>')
    .replace(/`([^`]+)`/gu, '<code>$1</code>')
    .replace(/\*([^*]+)\*/gu, '<em>$1</em>');
}

function renderInline(input: string) {
  const patterns = [mdLinkPattern, bareUrlPattern];
  let result = '';
  let remaining = input;

  while (remaining.length > 0) {
    let best:
      | { index: number; length: number; html: string }
      | undefined;

    for (const pattern of patterns) {
      pattern.lastIndex = 0;
      const match = pattern.exec(remaining);
      if (!match) continue;
      if (best && match.index >= best.index) continue;

      if (pattern === mdLinkPattern) {
        const label = match[1];
        const rawHref = match[2];
        const href = normalizeUrl(rawHref);
        const html = isSafeHref(href)
          ? `<a href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer">${formatPlainText(label)}</a>`
          : formatPlainText(match[0]);
        best = { index: match.index, length: match[0].length, html };
      } else {
        const raw = match[0];
        const cleaned = normalizeUrl(raw);
        const trailing = raw.slice(cleaned.length);
        const href = cleaned;
        const html = isSafeHref(href)
          ? `<a href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(cleaned.replace(/^https?:\/\//u, ''))}</a>${escapeHtml(trailing)}`
          : escapeHtml(raw);
        best = { index: match.index, length: match[0].length, html };
      }
    }

    if (!best) {
      result += formatPlainText(remaining);
      break;
    }

    result += formatPlainText(remaining.slice(0, best.index));
    result += best.html;
    remaining = remaining.slice(best.index + best.length);
  }

  return result;
}

function toPlainText(input: string) {
  return input
    .replace(mdLinkPattern, '$1')
    .replace(bareUrlPattern, '')
    .replace(/\*\*|`|\*/gu, '')
    .replace(/\s+/gu, ' ')
    .trim();
}

function cleanTitle(value: string) {
  return value
    .replace(/^[\s\-–—:：,，]+/u, '')
    .replace(/[\s\-–—:：,，]+$/u, '')
    .replace(/\s+/gu, ' ')
    .trim();
}

function cleanDescription(value: string) {
  return value
    .replace(/^[\s\-–—:：,，]+/u, '')
    .replace(/\s+/gu, ' ')
    .trim();
}

function collectLinks(input: string, primaryHref?: string) {
  const links: EntryLink[] = [];
  const seen = new Set<string>();
  mdLinkPattern.lastIndex = 0;
  for (const match of input.matchAll(mdLinkPattern)) {
    const href = normalizeUrl(match[2]);
    if (!isSafeHref(href) || href === primaryHref || seen.has(href)) continue;
    seen.add(href);
    links.push({ href, label: toPlainText(match[1]) });
  }
  bareUrlPattern.lastIndex = 0;
  for (const match of input.matchAll(bareUrlPattern)) {
    const href = normalizeUrl(match[0]);
    if (!isSafeHref(href) || href === primaryHref || seen.has(href)) continue;
    seen.add(href);
    links.push({ href, label: hostOf(href) ?? href });
  }
  return links;
}

interface ParsedEntryFields {
  title: string;
  href?: string;
  date?: string;
  source?: string;
  descriptionRaw: string;
  linkSource: string;
}

function parseEntryFields(input: string): ParsedEntryFields {
  let text = input.replace(/\s+/gu, ' ').trim();
  let date: string | undefined;

  const dateMatch = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})\s+/u);
  if (dateMatch) {
    date = dateMatch[0].trim();
    text = text.slice(dateMatch[0].length).trim();
  }

  mdLinkPattern.lastIndex = 0;
  const mdMatches = [...text.matchAll(mdLinkPattern)];
  const masked = text.replace(mdLinkPattern, (match) => ' '.repeat(match.length));
  bareUrlPattern.lastIndex = 0;
  const bareMatch = masked.match(bareUrlPattern);
  const bareIndex = masked.search(bareUrlPattern);

  const firstMd = mdMatches[0];
  const firstBare = bareMatch && bareIndex >= 0
    ? { index: bareIndex, value: bareMatch[0] }
    : undefined;

  const preferMarkdown = Boolean(firstMd && (!firstBare || firstMd.index! < firstBare.index));

  if (preferMarkdown && firstMd) {
    const href = normalizeUrl(firstMd[2]);
    const rawPrefix = text.slice(0, firstMd.index).trim();
    const rawSuffix = text.slice(firstMd.index! + firstMd[0].length).trim();
    const label = cleanTitle(firstMd[1]);
    let title = label;
    let source = cleanTitle(rawPrefix);
    let descriptionRaw = cleanDescription(rawSuffix);

    if (/^https?:\/\//iu.test(label)) {
      if (rawPrefix.length > 0 && rawPrefix.length <= 80) {
        title = cleanTitle(rawPrefix);
        source = '';
      } else if (rawPrefix.length > 80) {
        title = hostOf(href) ?? href;
        source = '';
        descriptionRaw = [rawPrefix, rawSuffix].filter(Boolean).join(' ');
      } else {
        title = hostOf(href) ?? href;
        source = '';
      }
    }

    if (source && /^part\s+\d+\s+is\s+about$/iu.test(source)) {
      descriptionRaw = cleanDescription(`${source} ${descriptionRaw}`);
      source = '';
    }

    const remainder = [rawPrefix, rawSuffix].join(' ');
    return {
      title: title || hostOf(href) || href,
      href,
      date,
      source: source || undefined,
      descriptionRaw,
      linkSource: remainder,
    };
  }

  if (firstBare) {
    const rawPrefix = text.slice(0, firstBare.index).trim();
    const rawAfter = text.slice(firstBare.index + firstBare.value.length);
    const cleanedMatch = normalizeUrl(firstBare.value);
    const href = cleanedMatch;
    const leadingPunct = firstBare.value.slice(cleanedMatch.length);
    const colonIndex = Math.max(rawPrefix.lastIndexOf('：'), rawPrefix.lastIndexOf(':'));
    let titlePart = rawPrefix;
    let source: string | undefined;
    if (colonIndex > 0 && rawPrefix.length - colonIndex <= 30) {
      const possibleTitle = cleanTitle(rawPrefix.slice(0, colonIndex));
      const possibleSource = cleanTitle(rawPrefix.slice(colonIndex + 1));
      if (possibleTitle) {
        titlePart = possibleTitle;
        source = possibleSource || undefined;
      }
    }
    const title = cleanTitle(titlePart) || hostOf(href) || href;
    const descriptionRaw = cleanDescription(`${leadingPunct.replace(/^[:：]\s*/u, '')} ${rawAfter}`);
    return {
      title,
      href,
      date,
      source,
      descriptionRaw,
      linkSource: [rawPrefix, rawAfter].join(' '),
    };
  }

  const colonIndex = Math.max(text.indexOf('：'), text.indexOf(':'));
  if (colonIndex > 0 && colonIndex < 100) {
    return {
      title: cleanTitle(text.slice(0, colonIndex)) || text,
      date,
      descriptionRaw: cleanDescription(text.slice(colonIndex + 1)),
      linkSource: text,
    };
  }

  return {
    title: cleanTitle(text) || text,
    date,
    descriptionRaw: '',
    linkSource: text,
  };
}

function parseEntry(raw: string, id: string, childRaws: string[] = []): ListEntry {
  const fields = parseEntryFields(raw);
  const paragraphs = fields.descriptionRaw
    .split(/\s+\|\s+/u)
    .map((part) => part.trim())
    .filter(Boolean);
  const descriptionHtml = paragraphs.map((part) => `<p>${renderInline(part)}</p>`).join('');
  const descriptionText = paragraphs.map((part) => toPlainText(part)).join(' ');

  return {
    id,
    title: fields.title,
    href: fields.href,
    host: hostOf(fields.href),
    date: fields.date,
    source: fields.source,
    descriptionHtml,
    descriptionText,
    links: collectLinks(fields.linkSource, fields.href),
    children: childRaws.map((child, index) => parseEntry(child, `${id}-${index + 1}`)),
  };
}

interface RawEntry {
  raw: string;
  children: string[];
}

function parseSectionBody(bodyLines: string[]) {
  const entries: RawEntry[] = [];
  const notesLines: string[] = [];
  let current: RawEntry | undefined;

  const flush = () => {
    if (current) {
      entries.push(current);
      current = undefined;
    }
  };

  for (const line of bodyLines) {
    const bullet = line.match(/^(\s*)[-*]\s+(.*)$/u);
    if (bullet) {
      const indent = bullet[1].replaceAll('\t', '  ').length;
      const content = bullet[2].trim();
      if (indent === 0) {
        flush();
        current = { raw: content, children: [] };
      } else if (current) {
        current.children.push(content);
      } else {
        notesLines.push(content);
      }
      continue;
    }

    if (line.trim() === '') {
      flush();
      notesLines.push('');
      continue;
    }

    if (current) {
      current.raw = `${current.raw} ${line.trim()}`;
    } else {
      notesLines.push(line);
    }
  }
  flush();

  return { entries, notesLines };
}

function renderNotes(lines: string[]) {
  return lines
    .join('\n')
    .trim()
    .split(/\n{2,}/u)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const paragraphs = part.split('\n').map((line) => line.trim()).filter(Boolean);
      return paragraphs.map((line) => `<p>${renderInline(line)}</p>`).join('');
    })
    .join('');
}

function parseNoteEntries(noteLines: string[], sectionNumber: number) {
  const entryLines: string[] = [];
  const remainingNotes: string[] = [];
  for (const line of noteLines) {
    const trimmed = line.trim();
    if (trimmed && /https?:\/\//u.test(trimmed)) {
      entryLines.push(trimmed);
    } else {
      remainingNotes.push(line);
    }
  }
  const entries = entryLines.map((line, index) => parseEntry(line, `s${sectionNumber}-note-${index + 1}`));
  return { entries, remainingNotes };
}

function countEntries(entries: ListEntry[]): number {
  return entries.reduce((total, entry) => total + 1 + countEntries(entry.children), 0);
}

function collectEntryLinks(entries: ListEntry[], out: Set<string>) {
  for (const entry of entries) {
    if (entry.href) out.add(entry.href);
    for (const link of entry.links) out.add(link.href);
    collectEntryLinks(entry.children, out);
  }
}

function readReadme() {
  const readmePath = path.resolve(process.cwd(), 'README.md');
  return fs.readFileSync(readmePath, 'utf8');
}

let cachedData: AwesomeListData | undefined;

export function getAwesomeList(): AwesomeListData {
  if (cachedData) return cachedData;

  const readme = readReadme().replace(/\r\n/gu, '\n');
  const lines = readme.split('\n');
  const headingPattern = /^#{1,3}\s+<span id="(\d+)">(.*?)<\/span>\s*$/u;

  const headingIndexes: Array<{ line: number; id: number; rawTitle: string }> = [];
  lines.forEach((line, index) => {
    const match = line.match(headingPattern);
    if (match && Number(match[1]) !== 0) {
      headingIndexes.push({ line: index, id: Number(match[1]), rawTitle: match[2].replace(/<[^>]+>/gu, '').trim() });
    }
  });

  const title = lines[0]?.replace(/^#\s+/u, '').trim() || 'awesome-platform-engineering 平台工程列表';
  const tagline = lines.slice(1).find((line) => line.trim() && !line.trim().startsWith('#'))?.trim() || 'An awesome list of Platform Engineering';

  const parsedSections: ListSection[] = headingIndexes.map((heading, index) => {
    const start = heading.line + 1;
    const end = headingIndexes[index + 1]?.line ?? lines.length;
    const bodyLines = lines.slice(start, end);
    const meta = sectionMeta[heading.id] ?? {
      slug: `section-${heading.id}`,
      titleZh: '',
      titleEn: heading.rawTitle,
      description: '',
      accent: '#00A88F',
    };
    const { entries: rawEntries, notesLines } = parseSectionBody(bodyLines);

    let entries = rawEntries.map((entry, entryIndex) =>
      parseEntry(entry.raw, `s${heading.id}-${entryIndex + 1}`, entry.children),
    );
    let notes = notesLines;

    if (entries.length === 0) {
      const noteEntries = parseNoteEntries(notes, heading.id);
      entries = noteEntries.entries;
      notes = noteEntries.remainingNotes;
    }

    const notesHtml = renderNotes(notes);
    const notesText = toPlainText(notes.filter((line) => line.trim()).join(' '));

    return {
      id: heading.id,
      slug: meta.slug,
      number: String(heading.id).padStart(2, '0'),
      title: heading.rawTitle.replace(/^\d+\.\s*/u, '').trim(),
      titleZh: meta.titleZh,
      titleEn: meta.titleEn,
      description: meta.description,
      accent: meta.accent,
      notesHtml,
      notesText,
      entries,
      resourceCount: countEntries(entries),
      href: `/categories/${meta.slug}`,
    };
  });

  const contribution = parsedSections.find((section) => section.id === 11);
  const contentSections = parsedSections.filter((section) => section.id !== 11);
  const allLinks = new Set<string>();
  const allDomains = new Set<string>();
  let totalResources = 0;

  for (const section of contentSections) {
    totalResources += section.resourceCount;
    collectEntryLinks(section.entries, allLinks);
    const walk = (entries: ListEntry[]) => {
      for (const entry of entries) {
        if (entry.host) allDomains.add(entry.host);
        walk(entry.children);
      }
    };
    walk(section.entries);
  }

  cachedData = {
    title,
    tagline,
    sections: parsedSections,
    contentSections,
    contribution,
    contributionNotesHtml: contribution?.notesHtml ?? '',
    totalResources,
    totalDomains: allDomains.size,
    totalLinks: allLinks.size,
  };

  return cachedData;
}

export interface ResourceItem {
  section: ListSection;
  entry: ListEntry;
  parentTitle?: string;
}

export function getAllResources(): ResourceItem[] {
  const data = getAwesomeList();
  const resources: ResourceItem[] = [];

  for (const section of data.contentSections) {
    const walk = (entries: ListEntry[], parentTitle?: string) => {
      for (const entry of entries) {
        resources.push({ section, entry, parentTitle });
        if (entry.children.length > 0) walk(entry.children, entry.title);
      }
    };
    walk(section.entries);
  }

  return resources;
}

export function getSectionBySlug(slug: string) {
  return getAwesomeList().sections.find((section) => section.slug === slug);
}

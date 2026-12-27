/**
 * Adds a `category` frontmatter field to every Markdown post in `src/content/blog/`
 * based on its existing `series`, `title`, and `tags`.
 *
 * Categories:
 *   - 독서
 *   - 개발
 *   - 회고
 *   - 설계·인프라
 *   - 커리어·생각
 */
import fs from 'node:fs';
import path from 'node:path';

const blogDir = 'src/content/blog';

function classify({ title = '', series = '', tags = [] }) {
  const lowerTags = tags.map((t) => String(t).toLowerCase());

  // 1. 독서 (Book series + explicit book reviews)
  if (series.startsWith('[독서]')) return '독서';
  if (/완독|서평|독서\s*후기/.test(title)) return '독서';
  if (title.includes('노코드/로우코드') && title.includes('리뷰')) return '독서';

  // 2. 회고
  if (series === '회고록') return '회고';

  // 3. 설계·인프라
  if (
    series === '나는 설계가 좋아서' ||
    series === '분산 시스템 알아보기 프로젝트' ||
    series === '인프라 탐험기' ||
    series === 'ELK Stack'
  ) {
    return '설계·인프라';
  }
  if (/KRaft|Docker|Kubernetes|nginx/i.test(title)) return '설계·인프라';

  // 4. 커리어·생각
  if (series === '개발자 커리어' || series === '내 거친 생각과') return '커리어·생각';
  if (
    title.includes('컴퓨터랑 너무 친하면') ||
    title.includes('유투브 채널 추천')
  ) {
    return '커리어·생각';
  }

  // 5. 개발 (default for dev-story, 공식 문서 읽기 프로젝트, Flutter/GetX, HCI, tools, etc.)
  if (
    series === 'dev-story' ||
    series === '공식 문서 읽기 프로젝트' ||
    series === '플러터 갖고놀기' ||
    series === '언어 탐방기' ||
    series === 'HCI user study' ||
    lowerTags.some((t) => ['flutter', 'getx', 'css', 'fe', '개발', 'github', '생산성'].includes(t))
  ) {
    return '개발';
  }

  return '개발';
}

const files = fs.readdirSync(blogDir).filter((f) => f.endsWith('.md') || f.endsWith('.mdx'));
const counts = new Map();

for (const file of files) {
  const fullPath = path.join(blogDir, file);
  const raw = fs.readFileSync(fullPath, 'utf-8');
  const match = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) continue;

  let fm = match[1];
  const body = match[2];

  const titleMatch = fm.match(/^title:\s*(.+)$/m);
  const seriesMatch = fm.match(/^series:\s*(.+)$/m);
  const tagsMatch = fm.match(/^tags:\s*(.+)$/m);

  const parseJsonSafe = (s, fallback) => {
    try {
      return JSON.parse(s.trim());
    } catch {
      return fallback;
    }
  };

  const title = titleMatch ? parseJsonSafe(titleMatch[1], titleMatch[1]) : '';
  const series = seriesMatch ? parseJsonSafe(seriesMatch[1], seriesMatch[1]) : '';
  const tags = tagsMatch ? parseJsonSafe(tagsMatch[1], []) : [];

  const category = classify({ title, series, tags });
  counts.set(category, (counts.get(category) || 0) + 1);

  if (/^category:/m.test(fm)) {
    fm = fm.replace(/^category:.*$/m, `category: ${JSON.stringify(category)}`);
  } else {
    fm = fm.replace(/^(tags:)/m, `category: ${JSON.stringify(category)}\n$1`);
  }

  fs.writeFileSync(fullPath, `---\n${fm}\n---\n${body}`, 'utf-8');
}

console.log('Category classification complete:');
for (const [cat, count] of [...counts.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`  - ${cat}: ${count} posts`);
}

/**
 * Converts `backup/velog_full_export.json` (exported via scripts/export-velog-browser.js)
 * into Astro Content Collection Markdown files in `src/content/blog/`.
 *
 * Usage:
 *   node scripts/import-velog-json.mjs [path/to/velog_full_export.json]
 */
import fs from 'node:fs';
import path from 'node:path';

const inputPath = process.argv[2] || 'backup/velog_full_export.json';
const outDir = 'src/content/blog';

if (!fs.existsSync(inputPath)) {
  console.error(`File not found: ${inputPath}`);
  console.error('Run scripts/export-velog-browser.js in your browser on velog.io first.');
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(inputPath, 'utf-8'));
const posts = data.posts || [];
fs.mkdirSync(outDir, { recursive: true });

// Remove previously generated Markdown files so RSS/date-shifted leftovers do not duplicate posts
for (const existing of fs.readdirSync(outDir)) {
  if (existing.endsWith('.md') || existing.endsWith('.mdx')) {
    fs.unlinkSync(path.join(outDir, existing));
  }
}

function safeFilename(isoDate, slug, idx, usedNames) {
  let cleaned = (slug || '')
    .normalize('NFC')
    .replace(/[^0-9a-zA-Z가-힣-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (cleaned.length > 60) cleaned = cleaned.slice(0, 60).replace(/-+$/, '');
  if (!cleaned) cleaned = `post-${String(idx).padStart(2, '0')}`;

  let candidate = `${isoDate}-${cleaned}.md`;
  let suffix = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    candidate = `${isoDate}-${cleaned}-${suffix}.md`;
    suffix++;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

const usedNames = new Set();
let written = 0;
let drafts = 0;

posts.forEach((post, i) => {
  if (!post || !post.body) return;
  const isoDate = (post.released_at || '').slice(0, 10) || '1970-01-01';
  const updatedIso = post.updated_at ? post.updated_at.slice(0, 10) : null;
  const filename = safeFilename(isoDate, post.url_slug, i + 1, usedNames);
  const originalUrl = `https://velog.io/@${data.username || 'broccolism'}/${encodeURIComponent(post.url_slug)}`;
  const isDraft = Boolean(post.is_private || post.is_temp);
  if (isDraft) drafts++;

  const fm = [
    '---',
    `title: ${JSON.stringify(post.title || 'Untitled')}`,
    `description: ${JSON.stringify((post.short_description || '').replace(/\s+/g, ' ').trim())}`,
    `pubDate: ${isoDate}`,
    updatedIso && updatedIso !== isoDate ? `updatedDate: ${updatedIso}` : null,
    `tags: ${JSON.stringify(post.tags || [])}`,
    post.series?.name ? `series: ${JSON.stringify(post.series.name)}` : null,
    post.thumbnail ? `thumbnail: ${JSON.stringify(post.thumbnail)}` : null,
    `originalUrl: ${JSON.stringify(originalUrl)}`,
    `draft: ${isDraft}`,
    '---',
  ]
    .filter(Boolean)
    .join('\n');

  fs.writeFileSync(path.join(outDir, filename), `${fm}\n\n${post.body.trim()}\n`, 'utf-8');
  written++;
});

console.log(`Imported ${written} posts (${written - drafts} public, ${drafts} draft/private) into ${outDir}/`);

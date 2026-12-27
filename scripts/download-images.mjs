/**
 * Downloads external Velog CDN images (velog.velcdn.com & legacy images.velog.io)
 * referenced in `src/content/blog/*.md` (both body and frontmatter thumbnail) into
 * `public/images/velog/` and rewrites paths to local `/images/velog/...`.
 *
 * Usage:
 *   npm run download-images
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const blogDir = 'src/content/blog';
const imgDir = 'public/images/velog';
const CONCURRENCY = 10;

fs.mkdirSync(imgDir, { recursive: true });

const HOST_PAT = 'https?:\\/\\/(?:velog\\.velcdn\\.com|images\\.velog\\.io)\\/';
const quotedRe = new RegExp(`["'](${HOST_PAT}[^"'\\r\\n]+)["']`, 'g');
const mdLinkStartRe = new RegExp(`\\]\\((${HOST_PAT})`, 'g');
const bareRe = new RegExp(`(${HOST_PAT}[^\\s)"'<>]+)`, 'g');

function extractVelogUrls(text) {
  const found = new Set();

  quotedRe.lastIndex = 0;
  let m;
  while ((m = quotedRe.exec(text)) !== null) {
    found.add(m[1].trim());
  }

  // Handle Markdown links/images including balanced parentheses inside filenames
  mdLinkStartRe.lastIndex = 0;
  while ((m = mdLinkStartRe.exec(text)) !== null) {
    const start = m.index + 2; // after "]("
    let depth = 1;
    let i = start;
    while (i < text.length && text[i] !== '\r' && text[i] !== '\n') {
      if (text[i] === '(') depth++;
      else if (text[i] === ')') {
        depth--;
        if (depth === 0) break;
      }
      i++;
    }
    if (depth === 0) {
      found.add(text.slice(start, i).trim());
    }
  }

  // Also catch any bare URLs not already covered as a substring of a longer quoted/markdown URL
  const existing = [...found];
  bareRe.lastIndex = 0;
  while ((m = bareRe.exec(text)) !== null) {
    const candidate = m[1];
    if (!existing.some((u) => u.startsWith(candidate) && u.length > candidate.length)) {
      found.add(candidate);
    }
  }

  // Longest first so shorter prefixes never partially replace longer URLs
  return [...found].sort((a, b) => b.length - a.length);
}

function extFromUrlOrHeader(url, contentType) {
  const extMatch = url.match(/\.(png|jpe?g|gif|webp|svg|avif)(?:\?|$)/i);
  if (extMatch) {
    const e = extMatch[1].toLowerCase();
    return e === 'jpeg' ? 'jpg' : e;
  }
  const ct = (contentType || '').toLowerCase();
  if (ct.includes('jpeg')) return 'jpg';
  if (ct.includes('gif')) return 'gif';
  if (ct.includes('webp')) return 'webp';
  if (ct.includes('svg')) return 'svg';
  if (ct.includes('avif')) return 'avif';
  return 'png';
}

function normalizeFetchUrl(rawUrl) {
  return new URL(rawUrl).href;
}

const files = fs.readdirSync(blogDir).filter((f) => f.endsWith('.md') || f.endsWith('.mdx'));
const fileTexts = new Map();
const allUrls = new Set();

for (const file of files) {
  const full = path.join(blogDir, file);
  const text = fs.readFileSync(full, 'utf-8');
  fileTexts.set(file, text);
  for (const u of extractVelogUrls(text)) {
    allUrls.add(u);
  }
}

console.log(`Found ${allUrls.size} unique Velog image URLs across ${files.length} posts.`);

const urlToLocal = new Map();
const failed = [];
let downloaded = 0;
let cached = 0;

async function downloadOne(rawUrl) {
  const primary = normalizeFetchUrl(rawUrl);
  const candidates = [primary];
  if (primary.startsWith('https://images.velog.io/') || primary.startsWith('http://images.velog.io/')) {
    candidates.push(primary.replace(/^https?:\/\/images\.velog\.io\//, 'https://velog.velcdn.com/'));
  }

  const hash = crypto.createHash('sha1').update(primary).digest('hex').slice(0, 12);
  const existing = fs.readdirSync(imgDir).find((f) => f.startsWith(`${hash}.`));
  if (existing) {
    urlToLocal.set(rawUrl, `/images/velog/${existing}`);
    cached++;
    return;
  }

  let lastErr = null;
  for (const candidate of candidates) {
    try {
      const res = await fetch(candidate, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        redirect: 'follow',
      });
      if (!res.ok) {
        lastErr = new Error(`HTTP ${res.status} for ${candidate}`);
        continue;
      }
      const ext = extFromUrlOrHeader(candidate, res.headers.get('content-type'));
      const filename = `${hash}.${ext}`;
      const outPath = path.join(imgDir, filename);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length === 0) {
        lastErr = new Error(`Empty response for ${candidate}`);
        continue;
      }
      fs.writeFileSync(outPath, buf);
      urlToLocal.set(rawUrl, `/images/velog/${filename}`);
      downloaded++;
      if (downloaded % 50 === 0) {
        console.log(`Progress: ${downloaded} downloaded...`);
      }
      return;
    } catch (err) {
      lastErr = err;
    }
  }
  failed.push({ url: rawUrl, error: lastErr?.message || 'unknown error' });
}

const queue = [...allUrls];
async function worker() {
  while (queue.length > 0) {
    const url = queue.shift();
    if (url) await downloadOne(url);
  }
}

await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, () => worker()));

let rewrittenFiles = 0;
let totalReplacements = 0;

for (const [file, originalText] of fileTexts.entries()) {
  const urls = extractVelogUrls(originalText);
  if (!urls.length) continue;

  let text = originalText;
  let changed = false;
  for (const url of urls) {
    const localPath = urlToLocal.get(url);
    if (localPath && text.includes(url)) {
      text = text.replaceAll(url, localPath);
      changed = true;
      totalReplacements++;
    }
  }
  if (changed) {
    fs.writeFileSync(path.join(blogDir, file), text, 'utf-8');
    rewrittenFiles++;
  }
}

console.log(
  `Done! Downloaded ${downloaded}, reused ${cached}, failed ${failed.length}. Rewrote ${totalReplacements} URLs across ${rewrittenFiles} files.`
);
if (failed.length) {
  console.warn('Failed URLs:');
  for (const f of failed) console.warn(`  - ${f.url} (${f.error})`);
}

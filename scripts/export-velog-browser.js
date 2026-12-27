/**
 * Run this snippet in your browser DevTools Console while logged into
 * https://velog.io/@broccolism (since v3.velog.io/graphql enforces a bot challenge
 * for non-browser requests and requires session cookies for private posts).
 *
 * It fetches ALL published posts (including posts older than 20, tags, series,
 * short_description, thumbnail, and private posts when logged in as broccolism)
 * and downloads `velog_full_export.json` to your computer.
 *
 * Save `velog_full_export.json` into `backup/velog_full_export.json`, then run:
 *   npm run import-velog
 */
(async () => {
  const USERNAME = 'broccolism';
  const ENDPOINT = 'https://v3.velog.io/graphql';
  const PAGE_LIMIT = 50;
  const DELAY_MS = 120;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function gql(query, variables = {}) {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`);
    }
    const json = await res.json();
    if (json.errors?.length) {
      throw new Error(json.errors.map((e) => e.message).join(' | '));
    }
    return json.data;
  }

  // 1. Verify logged-in user (required so private posts are included)
  let currentUser = null;
  try {
    const u = await gql(`query CurrentUser { currentUser { id username } }`);
    currentUser = u?.currentUser || null;
  } catch (err) {
    console.warn('currentUser 확인 실패 (계속 진행):', err.message);
  }

  if (currentUser?.username === USERNAME) {
    console.log(`✅ 로그인 확인: @${currentUser.username} (비공개 글 포함)`);
  } else {
    console.warn(
      `⚠️ 현재 로그인 계정: ${currentUser?.username || '비로그인'} — 비공개 글까지 추출하려면 @${USERNAME} 로그인 상태를 확인하세요.`
    );
  }

  // 2. Fetch full post list (supports v3 input-object schema with legacy fallback)
  const listFields = `
    id
    title
    url_slug
    released_at
    updated_at
    short_description
    thumbnail
    tags
    is_private
    is_temp
  `;

  const listQueryV3 = `
    query Posts($input: GetPostsInput!) {
      posts(input: $input) { ${listFields} }
    }`;
  const listQueryLegacy = `
    query Posts($cursor: ID, $username: String, $limit: Int) {
      posts(cursor: $cursor, username: $username, limit: $limit) { ${listFields} }
    }`;

  let useV3Input = true;
  async function fetchListPage(cursor) {
    if (useV3Input) {
      try {
        const input = { username: USERNAME, limit: PAGE_LIMIT };
        if (cursor) input.cursor = cursor;
        const data = await gql(listQueryV3, { input });
        return data.posts || [];
      } catch (err) {
        if (!cursor && /Unknown argument|GetPostsInput|Cannot query field/i.test(err.message)) {
          console.log('ℹ️ Legacy GraphQL 인자 형식으로 자동 전환합니다.');
          useV3Input = false;
        } else {
          throw err;
        }
      }
    }
    const data = await gql(listQueryLegacy, {
      username: USERNAME,
      cursor,
      limit: PAGE_LIMIT,
    });
    return data.posts || [];
  }

  const summaries = [];
  const seenIds = new Set();
  let cursor = null;

  while (true) {
    const batch = await fetchListPage(cursor);
    if (!batch.length) break;

    let added = 0;
    for (const item of batch) {
      if (item?.id && !seenIds.has(item.id)) {
        seenIds.add(item.id);
        summaries.push(item);
        added++;
      }
    }
    console.log(`📄 목록 수집 중: 누적 ${summaries.length}편 (이번 페이지 +${added})`);
    if (added === 0) break;

    const nextCursor = batch[batch.length - 1]?.id;
    if (!nextCursor || nextCursor === cursor) break;
    cursor = nextCursor;
    await sleep(DELAY_MS);
  }

  console.log(`📚 전체 목록 ${summaries.length}편 수집 완료. 본문·시리즈·썸네일 상세 수집 시작...`);

  // 3. Fetch full post detail for each item
  const detailFieldsWithSeries = `
    id
    title
    url_slug
    released_at
    updated_at
    short_description
    thumbnail
    tags
    is_private
    is_temp
    body
    series { id name url_slug }
  `;

  const detailQueryV3 = `
    query ReadPost($input: ReadPostInput!) {
      post(input: $input) { ${detailFieldsWithSeries} }
    }`;
  const detailQueryLegacy = `
    query ReadPost($id: ID, $username: String, $url_slug: String) {
      post(id: $id, username: $username, url_slug: $url_slug) { ${detailFieldsWithSeries} }
    }`;

  async function fetchPostDetail(summary) {
    const attempts = useV3Input
      ? [
          () => gql(detailQueryV3, { input: { username: USERNAME, url_slug: summary.url_slug } }),
          () => gql(detailQueryV3, { input: { id: summary.id } }),
          () => gql(detailQueryLegacy, { username: USERNAME, url_slug: summary.url_slug }),
        ]
      : [
          () => gql(detailQueryLegacy, { username: USERNAME, url_slug: summary.url_slug }),
          () => gql(detailQueryLegacy, { id: summary.id }),
          () => gql(detailQueryV3, { input: { username: USERNAME, url_slug: summary.url_slug } }),
        ];

    let lastErr = null;
    for (const run of attempts) {
      try {
        const data = await run();
        if (data?.post) return data.post;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error('post query returned null');
  }

  const fullPosts = [];
  const failed = [];

  for (let i = 0; i < summaries.length; i++) {
    const item = summaries[i];
    try {
      const detail = await fetchPostDetail(item);
      fullPosts.push({
        ...item,
        ...detail,
        series: detail.series ?? null,
        thumbnail: detail.thumbnail ?? item.thumbnail ?? null,
        tags: detail.tags ?? item.tags ?? [],
      });
      console.log(
        `[${i + 1}/${summaries.length}]${detail.is_private ? ' 🔒[비공개]' : ''} ${detail.title}`
      );
    } catch (err) {
      console.error(`[${i + 1}/${summaries.length}] ❌ 실패: ${item.title} (${item.url_slug})`, err.message);
      failed.push({
        id: item.id,
        title: item.title,
        url_slug: item.url_slug,
        error: err.message,
      });
    }
    await sleep(DELAY_MS);
  }

  const payload = {
    username: USERNAME,
    exported_at: new Date().toISOString(),
    authenticated_as: currentUser?.username || null,
    total: fullPosts.length,
    public_count: fullPosts.filter((p) => !p.is_private).length,
    private_count: fullPosts.filter((p) => p.is_private).length,
    failed_count: failed.length,
    failed,
    posts: fullPosts,
  };

  const jsonText = JSON.stringify(payload, null, 2);
  const triggerDownload = () => {
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'velog_full_export.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  window.__VELOG_EXPORT__ = payload;
  window.__downloadVelogExport = triggerDownload;
  triggerDownload();

  console.log(
    `🎉 완료! 총 ${payload.total}편 (공개 ${payload.public_count} / 비공개 ${payload.private_count}, 실패 ${payload.failed_count})`
  );
  console.log('자동 다운로드가 차단되면 콘솔에 __downloadVelogExport() 를 입력하세요.');
})();

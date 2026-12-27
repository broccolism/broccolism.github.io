# Broccolism Blog (Astro + GitHub Pages)

Velog(`https://velog.io/@broccolism`)에서 마이그레이션한 경량 Astro 개인 블로그입니다.
GoatCounter 애널리틱스(`https://broccolism.goatcounter.com/count`)가 기본 레이아웃 `<head>`에 이미 연동되어 있습니다.

## 현재 마이그레이션 현황

- **가져온 글**: 최신 공개 글 **20개** (`2024-11-22` ~ `2026-12-27`, `src/content/blog/`)
- **수집 방식**: Velog의 구버전 GraphQL(`v2.velog.io/graphql`)은 `410 Gone`, 신규 GraphQL(`v3.velog.io/graphql`) 및 웹 페이지는 봇 챌린지(`403 CHALLENGE_REQUIRED`)로 차단되어 있어 공식 공개 RSS(`https://v2.velog.io/rss/broccolism`)로 수집했습니다.
- **참고 (RSS 한계)**:
  - RSS는 **최신 공개 글 20개**만 제공하며, 이전 공개 글 및 비공개 글은 포함되지 않습니다.
  - RSS 항목에는 `tags`, `short_description`, `series` 필드가 없습니다. (`tags: []`로 초기화되어 있으며, 본문 발췌문으로 `description`을 생성했습니다.)
  - 이미지 **66개**는 현재 `velog.velcdn.com` URL을 그대로 유지하고 있습니다. (핫링크 `HTTP 200` 정상 작동 확인)

## 로컬 실행

```bash
npm install
npm run dev
```

브라우저에서 `http://localhost:4321`로 확인합니다.

## GitHub Pages 배포 방법

> 기존 `broccolism/graceful-aging` 저장소는 건드리지 않습니다.

1. GitHub에서 새 저장소를 만듭니다.
   - **루트 도메인(`https://broccolism.github.io/`) 권장**: 저장소 이름 `broccolism.github.io`
   - **서브패스(`https://broccolism.github.io/blog/`) 사용 시**: `astro.config.mjs`에서 `base: '/blog'` 주석을 해제하세요.
2. 이 폴더를 Git으로 초기화해 푸시합니다.
   ```bash
   git init -b main
   git add .
   git commit -m "Initial Astro blog migrated from Velog"
   git remote add origin https://github.com/broccolism/broccolism.github.io.git
   git push -u origin main
   ```
3. GitHub 저장소의 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 설정합니다.
4. `.github/workflows/deploy.yml`이 자동 실행되어 빌드 및 배포됩니다.

## 20개 이전 글 / 태그 / 비공개 글 백필하기

브라우저에서 이미 챌린지를 통과한 상태라면 아래 순서로 모든 글을 한 번에 가져올 수 있습니다.

1. 로그인 상태로 `https://velog.io/@broccolism`에 접속합니다.
2. 개발자 도구 Console을 열고 `scripts/export-velog-browser.js` 내용을 붙여넣어 실행합니다.
3. 다운로드된 `velog_full_export.json`을 이 프로젝트의 `backup/` 폴더에 넣습니다.
4. 아래 명령을 실행하면 기존 태그, 시리즈, 요약문, 이전 공개 글, 비공개 글(`draft: true`)이 모두 변환됩니다.
   ```bash
   npm run import-velog
   ```

## 이미지 로컬 저장 (선택)

Velog CDN 의존성을 없애고 싶다면 아래 스크립트로 `public/images/velog/`에 이미지를 내려받고 마크다운 경로를 치환할 수 있습니다.

```bash
npm run download-images
```

## GoatCounter 확인

- 트래킹 스크립트는 `src/layouts/BaseLayout.astro`의 `<head>`에 이미 들어 있습니다.
- `https://broccolism.goatcounter.com`에서 이메일 인증이 완료되었는지 확인하고, 배포 후 사이트에 접속해 실시간 조회수가 들어오는지 점검하세요.

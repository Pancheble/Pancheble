// 링크 미리보기 그림(public/og.png)을 첫 화면의 글꼴, 색, 배치로 그린다.
// 이름이나 소개 문장을 바꾸면 `node scripts/og-image.mjs`를 다시 돌려 그림을 커밋한다.
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { intro, name } from '../src/site.js'

const ROOT = new URL('../', import.meta.url)
const ORIGIN = 'http://og.local/'
const TYPES = { '.css': 'text/css', '.woff2': 'font/woff2' }
const html = `<!doctype html>
<html lang="ko">
  <meta charset="utf-8">
  <link rel="stylesheet" href="/node_modules/@fontsource-variable/inter/wght.css">
  <link rel="stylesheet" href="/node_modules/@fontsource-variable/pretendard/dynamic-subset.css">
  <link rel="stylesheet" href="/src/styles/global.css">
  <style>
    /* 작게 줄어 보이는 그림이라 첫 화면보다 소개 문장과 여백을 키운다 */
    .hero { height: 630px; min-height: 0; justify-content: flex-end; padding: 80px; }
    .headline { font-size: 188px; }
    .k { transition: none !important; }
    .intro { margin-top: 48px; font-size: 44px; }
  </style>
  <section class="hero">
    <div class="headline" lang="en"><h1 class="k on">${name}</h1></div>
    <p class="intro">${intro}</p>
  </section>
</html>`

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'light' })
  await page.route(`${ORIGIN}**`, async route => {
    const path = new URL(route.request().url()).pathname.slice(1)
    if (!path) return route.fulfill({ contentType: 'text/html', body: html })
    await route.fulfill({ contentType: TYPES[extname(path)], body: await readFile(new URL(path, ROOT)) })
  })
  await page.goto(ORIGIN, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: fileURLToPath(new URL('public/og.png', ROOT)) })
} finally {
  await browser.close()
}

// 연락처 구역과 링크 미리보기. 방문자와 메신저에 보이는 것만 확인한다.
import { test, expect } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { email } from '../src/site.js'

const PUBLIC = 'https://pancheble.github.io/Pancheble/'
const INTRO = '일하는 방식을 AI로 바꾸는 도구를 만듭니다.'

const section = page => page.locator('#contact')
const heading = page => page.getByRole('heading', { level: 2, name: '연락처', exact: true })

for (const javaScriptEnabled of [true, false]) {
  test.describe(`스크립트 ${javaScriptEnabled ? '켜짐' : '꺼짐'}`, () => {
    test.use({ javaScriptEnabled })

    test('이메일과 GitHub 링크가 있고, 이메일을 누르면 메일 쓰기가 열린다', async ({ page }) => {
      await page.goto('./')
      await expect(heading(page)).toBeVisible()
      const mail = section(page).getByRole('link', { name: email, exact: true })
      await expect(mail).toBeVisible()
      await expect(mail).toHaveAttribute('href', `mailto:${email}`)
      const github = section(page).getByRole('link', { name: 'github.com/Pancheble', exact: true })
      await expect(github).toHaveAttribute('href', 'https://github.com/Pancheble')
      for (const link of [mail, github]) await expect(link).toHaveCSS('text-decoration-line', 'underline')
    })

    test('첫 화면의 "연락처"를 누르면 연락처 구역으로 간다', async ({ page }) => {
      await page.goto('./')
      await expect(section(page)).not.toBeInViewport()
      await page.getByRole('link', { name: '연락처', exact: true }).click()
      await expect(heading(page)).toBeInViewport()
      await expect(page).toHaveURL(/#contact$/)
    })
  })
}

test('넓은 화면에서는 프로젝트의 두 칸과 줄이 맞고, 휴대폰 폭에서는 위아래로 쌓인다', async ({ page }) => {
  const boxes = async () => ({
    title: await heading(page).boundingBox(),
    list: await section(page).locator('dl').boundingBox(),
    story: await page.locator('#projects article .story').first().boundingBox(),
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./')
  const wide = await boxes()
  expect(wide.list.x).toBeCloseTo(wide.story.x, 0)
  expect(wide.list.width).toBeCloseTo(wide.story.width, 0)
  await page.setViewportSize({ width: 390, height: 844 })
  const narrow = await boxes()
  expect(narrow.list.x).toBe(narrow.title.x)
  expect(narrow.list.y).toBeGreaterThan(narrow.title.y + narrow.title.height)
})

// 배포할 결과물. 두 빌드(dist, dist-root)는 `npm test`가 만든다
const dist = name => fileURLToPath(new URL(`../${name === 'root' ? 'dist-root' : 'dist'}/`, import.meta.url))

test('사이트에는 채용용 이메일 말고 다른 이메일이 없다', async ({}, { project }) => {
  const dir = dist(project.name)
  const found = readdirSync(dir, { recursive: true })
    .filter(f => ['.html', '.js', '.css', '.svg', '.txt', '.json', '.xml'].includes(extname(f)))
    .flatMap(f => readFileSync(join(dir, f), 'utf8').match(/[\w.+-]+@[\w-]+(\.[\w-]+)*\.[a-z]{2,}/gi) ?? [])
  expect([...new Set(found)]).toEqual([email])
})

test('링크 미리보기용 제목, 설명, 그림이 있고 그림은 공개 주소의 전체 주소다', async ({ page }) => {
  await page.goto('./')
  const meta = key => page.locator(`meta[property="${key}"], meta[name="${key}"]`).getAttribute('content')
  expect(await meta('description')).toBe(INTRO)
  expect(await meta('og:title')).toBe('BaekChan')
  expect(await meta('og:description')).toBe(INTRO)
  expect(await meta('og:url')).toBe(PUBLIC)
  expect(await meta('twitter:card')).toBe('summary_large_image')
  const image = await meta('og:image')
  expect(image.startsWith(PUBLIC)).toBe(true)

  // 아직 공개 전의 주소라, 같은 경로를 지금 띄운 결과물에서 연다
  const res = await page.request.get(`./${image.slice(PUBLIC.length)}`)
  expect(res.headers()['content-type']).toBe('image/png')
  // PNG 머리의 너비와 높이
  const png = await res.body()
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630])
  expect([await meta('og:image:width'), await meta('og:image:height')]).toEqual(['1200', '630'])
})

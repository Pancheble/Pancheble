// 프로젝트 구역. 방문자에게 보이는 것만 확인한다.
import { test, expect } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const NAMES = ['konuri', 'omagari', 'kagami']
const STATUS = { active: '진행 중', planned: '예정', archived: '보관됨' }
const projects = JSON.parse(readFileSync(join(ROOT, 'projects.json'), 'utf8'))
const infoOf = name => projects.find(p => p.name === name)

const section = page => page.locator('#projects')
const article = (page, name) =>
  section(page).getByRole('article').filter({ has: page.getByRole('heading', { level: 3, name, exact: true }) })
// 이름표(문제, 결정 …)에 딸린 글
const item = (scope, label) => scope.locator('dt', { hasText: label }).locator('xpath=following-sibling::dd[1]')

for (const javaScriptEnabled of [true, false]) {
  test.describe(`스크립트 ${javaScriptEnabled ? '켜짐' : '꺼짐'}`, () => {
    test.use({ javaScriptEnabled })

    test('소개 글이 있는 프로젝트만 정한 순서로 나온다', async ({ page }) => {
      await page.goto('./')
      await expect(page.getByRole('heading', { level: 2, name: '프로젝트', exact: true })).toBeVisible()
      await expect(section(page).getByRole('heading', { level: 3 })).toHaveText(NAMES)
    })

    for (const link of ['프로젝트', '프로젝트 보기']) {
      test(`첫 화면의 "${link}"를 누르면 프로젝트 구역으로 간다`, async ({ page }) => {
        await page.goto('./')
        await expect(section(page)).not.toBeInViewport()
        await page.getByRole('link', { name: link, exact: true }).click()
        await expect(page.getByRole('heading', { level: 2, name: '프로젝트', exact: true })).toBeInViewport()
        await expect(page).toHaveURL(/#projects$/)
      })
    }

    for (const name of NAMES) {
      test(`${name}의 정보, 소개 글, 링크가 보인다`, async ({ page }) => {
        const { lang, status, url } = infoOf(name)
        await page.goto('./')
        const box = article(page, name)
        await expect(box.getByText(`${lang} · ${STATUS[status]}`, { exact: true })).toBeVisible()
        for (const label of ['문제', '결정', '결과']) {
          await expect(item(box, label)).toBeVisible()
          await expect(item(box, label)).toHaveText(/\S/)
        }
        await expect(box.locator('dt', { hasText: '보관한 이유' })).toHaveCount(status === 'archived' ? 1 : 0)
        if (status === 'archived') {
          await expect(item(box, '보관한 이유')).toBeVisible()
          await expect(item(box, '보관한 이유')).toHaveText(/\S/)
        }
        expect(url).toBe(`https://github.com/Pancheble/${name}`)
        const link = box.getByRole('link', { name: `${name} GitHub에서 보기` })
        await expect(link).toHaveAttribute('href', url)
        await expect(link).toHaveCSS('text-decoration-line', 'underline')
      })
    }
  })
}

test('넓은 화면에서는 나란히, 휴대폰 폭에서는 위아래로 쌓인다', async ({ page }) => {
  const boxes = async name => {
    const title = await article(page, name).getByRole('heading', { level: 3 }).boundingBox()
    const story = await item(article(page, name), '문제').boundingBox()
    return { title, story }
  }
  for (const name of NAMES) {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('./')
    const wide = await boxes(name)
    expect(wide.story.x).toBeGreaterThan(wide.title.x + wide.title.width)
    await page.setViewportSize({ width: 390, height: 844 })
    const narrow = await boxes(name)
    expect(narrow.story.x).toBe(narrow.title.x)
    expect(narrow.story.y).toBeGreaterThan(narrow.title.y + narrow.title.height)
  }
})

for (const colorScheme of ['light', 'dark']) {
  test(`${colorScheme}에서 아이콘의 글자가 바탕과 구분되고 흰 상자가 없다`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('./')
    const icons = section(page).locator('article svg')
    await expect(icons).toHaveCount(NAMES.length)
    await expect(icons.locator('rect')).toHaveCount(0)
    const fills = await icons.locator('path').evaluateAll(paths => paths.map(p => getComputedStyle(p).fill))
    const expected = colorScheme === 'light' ? ['rgb(29, 29, 31)', 'rgb(0, 102, 204)'] : ['rgb(245, 245, 247)', 'rgb(41, 151, 255)']
    expect(fills).toEqual(NAMES.flatMap(() => expected))
  })
}

test('프로젝트 정보에서 상태를 바꾸면 프로필과 사이트에 모두 반영된다', async ({ page }, { project }) => {
  test.skip(project.name !== 'pages', '빌드를 새로 하므로 한 위치에서만 본다')
  test.setTimeout(240_000)
  const dir = mkdtempSync(join(tmpdir(), 'projects-test-'))
  try {
    for (const f of ['gen.mjs', 'README.md', 'icons', 'images', 'site/src', 'site/public', 'site/package.json', 'site/astro.config.mjs']) {
      cpSync(join(ROOT, f), join(dir, f), { recursive: true })
    }
    symlinkSync(join(ROOT, 'site/node_modules'), join(dir, 'site/node_modules'))
    // konuri는 보관됨으로, omagari는 진행 중으로 뒤집는다
    const flipped = { konuri: 'archived', omagari: 'active' }
    writeFileSync(join(dir, 'projects.json'), JSON.stringify(projects.map(p => ({ ...p, status: flipped[p.name] ?? p.status }))))

    const run = (args, cwd) => {
      const { GITHUB_TOKEN, GH_USER, ...env } = process.env
      const { status, stderr } = spawnSync(process.execPath, args, { cwd, env, encoding: 'utf8' })
      expect(status, stderr).toBe(0)
    }
    run(['gen.mjs'], dir)
    run([join(ROOT, 'site/node_modules/astro/bin/astro.mjs'), 'build'], join(dir, 'site'))

    // 카드는 보관된 프로젝트에만 Archived 배지를 붙인다. 파일 번호는 projects.json의 순서다
    const card = name => readFileSync(join(dir, `assets/projects-${projects.findIndex(p => p.name === name) + 1}-light.svg`), 'utf8')
    expect(card('konuri')).toContain('Archived')
    expect(card('omagari')).not.toContain('Archived')

    await page.setContent(readFileSync(join(dir, 'site/dist/index.html'), 'utf8'))
    await expect(article(page, 'konuri').getByText('Python · 보관됨', { exact: true })).toBeVisible()
    await expect(article(page, 'omagari').getByText('TypeScript · 진행 중', { exact: true })).toBeVisible()
    await expect(article(page, 'omagari').getByText('보관한 이유')).toHaveCount(0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

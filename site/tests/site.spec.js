// 완성된 사이트를 브라우저로 열어, 방문자에게 보이는 것만 확인한다.
import { test, expect } from '@playwright/test'

const GITHUB = 'https://github.com/Pancheble'

for (const javaScriptEnabled of [true, false]) {
  test.describe(`스크립트 ${javaScriptEnabled ? '켜짐' : '꺼짐'}`, () => {
    test.use({ javaScriptEnabled })

    test('이름, 소개 문장, GitHub 링크가 보인다', async ({ page }) => {
      await page.goto('./')
      await expect(page).toHaveTitle('BaekChan')
      await expect(page.getByRole('heading', { level: 1, name: 'BaekChan', exact: true })).toBeVisible()
      await expect(page.getByText('사람과 AI 에이전트가 함께 일하는 도구를 만듭니다.')).toBeVisible()
      const github = page.getByRole('link', { name: 'GitHub', exact: true })
      await expect(github).toBeVisible()
      await expect(github).toHaveAttribute('href', GITHUB)
    })
  })
}

test('사이트 안의 링크, 글꼴, 그림이 모두 열린다', async ({ page, baseURL }) => {
  const requested = []
  page.on('request', r => requested.push(r.url()))
  await page.goto('./', { waitUntil: 'networkidle' })

  // 화면에 쓰인 글꼴이 실제로 내려받아졌는지
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/["']/g, ''))
  })
  expect(loaded).toContain('Inter Variable')
  expect(loaded).toContain('Pretendard Variable')

  // 지금 화면에 안 쓰인 글꼴 조각까지, 페이지가 가리키는 모든 주소
  const referenced = await page.evaluate(() => {
    const urls = [...document.querySelectorAll('[href], [src]')].map(el => el.href || el.src)
    for (const sheet of document.styleSheets) {
      for (const rule of sheet.cssRules) {
        if (!(rule instanceof CSSFontFaceRule)) continue
        for (const [, url] of rule.style.getPropertyValue('src').matchAll(/url\(["']?([^"')]+)/g)) {
          urls.push(new URL(url, sheet.href ?? document.baseURI).href)
        }
      }
    }
    return urls
  })
  expect(referenced.filter(u => u.includes('.woff2')).length).toBeGreaterThan(0)

  const { origin } = new URL(baseURL)
  // 글꼴이나 스크립트를 바깥에서 받지 않는다
  expect(requested.filter(u => !u.startsWith('data:') && !u.startsWith(origin))).toEqual([])

  const inside = [...new Set([...requested, ...referenced])].map(u => u.split('#')[0]).filter(u => u.startsWith(origin))
  expect(inside.filter(u => !u.startsWith(baseURL))).toEqual([])
  const broken = []
  for (const url of new Set(inside)) {
    const res = await page.request.get(url)
    // 없는 파일 대신 HTML이 돌아오는 것도 깨진 것으로 본다
    const html = res.headers()['content-type']?.includes('text/html')
    if (!res.ok() || (html && /\.\w+$/.test(new URL(url).pathname))) broken.push(`${res.status()} ${url}`)
  }
  expect(broken).toEqual([])
})

// 글자마다 뒤에 깔린 바탕색과의 명암비를 잰다 (WCAG AA)
const contrasts = page =>
  page.evaluate(() => {
    const rgb = color => color.match(/[\d.]+/g).map(Number)
    const luminance = color => {
      const [r, g, b] = rgb(color).map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const background = el => {
      for (; el; el = el.parentElement) {
        const color = getComputedStyle(el).backgroundColor
        if (rgb(color)[3] !== 0) return color
      }
      return 'rgb(255, 255, 255)'
    }
    return [...document.body.querySelectorAll('*')]
      .filter(el => [...el.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.data.trim()))
      .map(el => {
        const [a, b] = [luminance(getComputedStyle(el).color), luminance(background(el))].sort((x, y) => y - x)
        return { text: el.textContent.trim(), ratio: (a + 0.05) / (b + 0.05) }
      })
  })

for (const colorScheme of ['light', 'dark']) {
  test(`${colorScheme}에서 글자를 읽을 수 있다`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('./')
    const [r] = await page.evaluate(() => getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number))
    if (colorScheme === 'light') expect(r).toBeGreaterThan(200)
    else expect(r).toBeLessThan(60)
    const found = await contrasts(page)
    expect(found.length).toBeGreaterThan(0)
    expect(found.filter(({ ratio }) => ratio < 4.5)).toEqual([])
  })
}

for (const width of [320, 390]) {
  test(`폭 ${width}에서 가로로 넘치지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 780 })
    await page.goto('./', { waitUntil: 'networkidle' })
    const overflowing = await page.evaluate(() => {
      const limit = document.documentElement.clientWidth
      const out = [...document.body.querySelectorAll('*')]
        .filter(el => el.getBoundingClientRect().right > limit || el.scrollWidth > limit)
        .map(el => el.tagName)
      if (document.documentElement.scrollWidth > limit) out.push('page')
      return out
    })
    expect(overflowing).toEqual([])
  })
}

test('키보드로 모든 링크에 닿고 지금 위치가 보인다', async ({ page }) => {
  await page.goto('./')
  const links = page.locator('a[href]')
  const count = await links.count()
  expect(count).toBeGreaterThan(0)
  for (let i = 0; i < count; i++) {
    const look = () => links.nth(i).evaluate(el => {
      const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(el)
      return { outlineStyle, width: parseFloat(outlineWidth), outlineColor }
    })
    expect((await look()).outlineStyle).toBe('none')
    await page.keyboard.press('Tab')
    await expect(links.nth(i)).toBeFocused()
    const focused = await look()
    expect(focused.outlineStyle).not.toBe('none')
    expect(focused.width).toBeGreaterThanOrEqual(2)
    expect(focused.outlineColor).not.toBe(await page.evaluate(() => getComputedStyle(document.body).backgroundColor))
  }
})

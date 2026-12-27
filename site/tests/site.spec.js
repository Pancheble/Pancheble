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
      await expect(page.getByText('일하는 방식을 AI로 바꾸는 도구를 만듭니다.')).toBeVisible()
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

// 큰 글자 자리에서 지금 다 나타나 있는 글자. 사라지거나 나타나는 중이면 아직 세지 않는다
const shown = page =>
  page.locator('.headline').evaluate(headline =>
    [...headline.querySelectorAll('.k')]
      .filter(el => getComputedStyle(el).opacity === '1')
      // innerText는 <br>을 줄 바꿈으로 준다
      .map(el => el.innerText.replace(/\s+/g, ' ').trim())
      .join(' '),
  )

const CYCLE = [
  { text: 'BaekChan', ms: 4000 },
  { text: 'Jobless, but AX-ing teams', ms: 2500 },
  { text: 'Jobless, but AX-ing focus', ms: 2500 },
  { text: 'Jobless, but AX-ing clips', ms: 2500 },
  { text: 'Jobless, but AX-ing everything', ms: 2500 },
]

// 시계를 세워 두고 연다. 그 뒤로는 runFor로 보낸 시간만 흐른다
async function openFrozen(page) {
  await page.clock.install({ time: 0 })
  await page.clock.pauseAt(1000)
  await page.goto('./')
}

test('큰 글자가 정한 순서와 시간으로 바뀌고 처음으로 돌아온다', async ({ page }) => {
  await openFrozen(page)
  for (const { text, ms } of [...CYCLE, ...CYCLE.slice(0, 2)]) {
    await expect.poll(() => shown(page)).toBe(text)
    // 머무는 시간이 다 되기 직전까지는 그대로다
    await page.clock.runFor(ms - 1)
    expect(await shown(page)).toBe(text)
    await page.clock.runFor(1)
  }
})

for (const width of [320, 390, 1440]) {
  test(`폭 ${width}에서 글자가 바뀌어도 아래가 밀리지 않고 가로로 넘치지 않는다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 780 })
    await openFrozen(page)
    await page.evaluate(() => document.fonts.ready)
    const measure = () =>
      page.evaluate(() => ({
        intro: document.querySelector('.intro').getBoundingClientRect().top,
        height: document.documentElement.scrollHeight,
        overflow: [...document.body.querySelectorAll('*')]
          .filter(el => el.getBoundingClientRect().right > document.documentElement.clientWidth)
          .map(el => el.textContent.trim()),
        scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }))
    const first = await measure()
    for (const { text, ms } of CYCLE) {
      await expect.poll(() => shown(page)).toBe(text)
      expect(await measure()).toEqual({ ...first, overflow: [], scroll: 0 })
      await page.clock.runFor(ms)
    }
  })
}

test('동작 줄이기를 켜면 이름에 멈춘다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openFrozen(page)
  await page.clock.runFor(60_000)
  expect(await shown(page)).toBe('BaekChan')
})

test('보는 중에 동작 줄이기를 켜면 이름으로 돌아오고, 끄면 다시 돈다', async ({ page }) => {
  await openFrozen(page)
  await page.clock.runFor(4000)
  await expect.poll(() => shown(page)).toBe(CYCLE[1].text)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(() => shown(page)).toBe('BaekChan')
  await page.clock.runFor(60_000)
  expect(await shown(page)).toBe('BaekChan')
  // 설정이 바뀐 것은 페이지에 조금 늦게 닿는다. 화면은 그대로 이름이라, 닿은 것을 따로 기다린 뒤 시계를 돌린다.
  // 페이지보다 늦게 건 listener라 페이지의 것이 먼저 돈다
  await page.evaluate(() => {
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => (window.motionBack = true))
  })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.waitForFunction(() => window.motionBack, null, { polling: 100 })
  await page.clock.runFor(4000)
  await expect.poll(() => shown(page)).toBe(CYCLE[1].text)
})

test.describe('스크립트 꺼짐', () => {
  test.use({ javaScriptEnabled: false })

  test('큰 글자는 이름에 멈춘다', async ({ page }) => {
    await page.goto('./')
    // 페이지의 스크립트만 꺼지고, 여기서 읽는 것은 된다
    expect(await shown(page)).toBe('BaekChan')
  })
})

test('화면 낭독기에는 이름만 제목으로 읽히고 바뀌는 글자는 읽히지 않는다', async ({ page }) => {
  await openFrozen(page)
  for (const { ms } of CYCLE) {
    const read = await page.locator('body').ariaSnapshot()
    expect(read.match(/BaekChan/g)).toHaveLength(1)
    expect(read).toContain('heading "BaekChan" [level=1]')
    expect(read).not.toMatch(/Jobless|AX-ing|teams|focus|clips|everything/)
    expect(read).not.toContain('alert')
    await page.clock.runFor(ms)
  }
  await expect(page.locator('[aria-live]')).toHaveCount(0)
})

for (const [width, height] of [[1440, 900], [390, 844]]) {
  test(`폭 ${width}에서 메뉴는 오른쪽 위, 글자 묶음은 왼쪽 아래다`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('./', { waitUntil: 'networkidle' })
    const box = selector => page.locator(selector).boundingBox()
    const links = await page.locator('nav a').all()
    expect(links).toHaveLength(3)
    const menus = await Promise.all(links.map(link => link.boundingBox()))
    const menu = menus.at(-1)
    const headline = await box('.headline')
    const intro = await box('.intro')
    const row = await box('.intro-row')
    const more = await box('.to-projects')
    const gutter = Math.min(Math.max(24, width * 0.044), 88)
    expect(menu.x + menu.width).toBeCloseTo(width - gutter, 0)
    for (const { y, height } of menus) {
      expect(y).toBeCloseTo(Math.min(Math.max(16, width * 0.022), 44), 0)
      expect(height).toBeGreaterThanOrEqual(44)
    }
    for (const [i, next] of menus.slice(1).entries()) {
      expect(next.x - (menus[i].x + menus[i].width)).toBeCloseTo(Math.min(Math.max(20, width * 0.022), 40), 0)
    }
    expect(intro.x).toBeCloseTo(gutter, 0)
    expect(row.y + row.height).toBeCloseTo(height - gutter, 0)
    // 넓으면 같은 줄 오른쪽 끝, 좁으면 다음 줄 왼쪽
    expect(more.height).toBeGreaterThanOrEqual(44)
    if (width > 1000) {
      expect(more.x + more.width).toBeCloseTo(width - gutter, 0)
      expect(more.y + more.height / 2).toBeCloseTo(intro.y + intro.height / 2, 0)
    } else {
      expect(more.x).toBeCloseTo(gutter, 0)
      expect(more.y - (intro.y + intro.height)).toBeCloseTo(12, 0)
    }
    expect(headline.y - (menu.y + menu.height)).toBeGreaterThanOrEqual(48)
    expect(intro.y).toBeGreaterThan(headline.y + headline.height)
  })
}

// 프로필 생성기 테스트. 토큰 없이 데모 데이터로 돌려 보이는 결과만 확인한다.
// 실행: node --test test/gen.test.mjs
// 생성기는 카드 폴더와 README를 직접 다시 쓰므로, 레포의 복사본을 임시 폴더에서 돌린다.
// 글꼴은 내려받지 못해도 실패하지 않는다. 글꼴이 박혔는지는 확인하지 않는다.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const sha = buf => createHash('sha256').update(buf).digest('hex')

// 레포의 README와 카드 폴더가 바뀌지 않았는지 보려고 해시를 떠 둔다
const snapshotRepo = () => {
  const out = { 'README.md': sha(readFileSync(join(ROOT, 'README.md'))) }
  const assets = join(ROOT, 'assets')
  if (existsSync(assets)) for (const f of readdirSync(assets)) out[`assets/${f}`] = sha(readFileSync(join(assets, f)))
  return out
}

let cached
// 생성기를 복사본에서 한 번만 돌리고 결과를 여러 테스트가 같이 본다
function render() {
  if (cached) return cached
  const before = snapshotRepo()
  const dir = mkdtempSync(join(tmpdir(), 'profile-test-'))
  for (const f of ['gen.mjs', 'projects.json']) cpSync(join(ROOT, f), join(dir, f))
  for (const d of ['images', 'icons']) cpSync(join(ROOT, d), join(dir, d), { recursive: true })
  // 복사본의 README 칸은 비워 둔다. 채워진 것이 생성기가 쓴 결과인지 보려고
  const emptied = readFileSync(join(ROOT, 'README.md'), 'utf8')
    .replace(/(<!-- (banner|projects) -->)[\s\S]*?(<!-- \/\2 -->)/g, '$1\n$3')
  writeFileSync(join(dir, 'README.md'), emptied)
  const env = { ...process.env, BANNER: 'am' } // 오전·오후 그림을 하나로 고정
  delete env.GITHUB_TOKEN
  delete env.GH_USER
  const run = spawnSync(process.execPath, ['gen.mjs'], { cwd: dir, env, encoding: 'utf8', timeout: 180_000 })
  cached = {
    dir, run, before,
    readme: readFileSync(join(dir, 'README.md'), 'utf8'),
    assets: existsSync(join(dir, 'assets')) ? readdirSync(join(dir, 'assets')) : [],
  }
  return cached
}

// README에서 <!-- name --> … <!-- /name --> 사이 내용
const block = (md, name) => {
  const m = md.match(new RegExp(`<!-- ${name} -->([\\s\\S]*?)<!-- /${name} -->`))
  return m ? m[1] : null
}
const read = (dir, rel) => readFileSync(join(dir, rel), 'utf8')

test('데모 데이터로 오류 없이 끝난다', () => {
  const { run } = render()
  assert.equal(run.status, 0, run.stderr)
  assert.match(run.stdout, /demo data/)
})

test('카드마다 라이트와 다크가 한 쌍씩 있고, 다크는 라이트와 다르다', () => {
  const { dir, assets } = render()
  const svgs = assets.filter(f => f.endsWith('.svg'))
  assert.ok(svgs.length >= 2, '카드가 하나도 안 나왔다')
  const names = new Set(svgs.map(f => f.replace(/-(light|dark)\.svg$/, '')))
  for (const name of names) {
    const light = `assets/${name}-light.svg`, dark = `assets/${name}-dark.svg`
    assert.ok(assets.includes(`${name}-light.svg`), `${name}: 라이트가 없다`)
    assert.ok(assets.includes(`${name}-dark.svg`), `${name}: 다크가 없다`)
    const l = read(dir, light), d = read(dir, dark)
    assert.match(l, /^<svg[\s>]/, `${light}: svg가 아니다`)
    assert.match(d, /^<svg[\s>]/, `${dark}: svg가 아니다`)
    assert.notEqual(sha(l), sha(d), `${name}: 다크가 라이트와 같다`)
  }
  // 카드 이름은 헤더, 통계, 시간대, 프로젝트 머리말, 프로젝트 줄 순서대로 있어야 한다
  for (const need of ['header', 'stats', 'hours', 'projects-0']) assert.ok(names.has(need), `${need} 카드가 없다`)
})

test('README의 배너와 프로젝트 칸이 채워져 있다', () => {
  const { readme } = render()
  const banner = block(readme, 'banner')
  const projects = block(readme, 'projects')
  assert.ok(banner && banner.trim(), '배너 칸이 비었다')
  assert.match(banner, /assets\/banner-light\.svg/)
  assert.ok(projects && projects.trim(), '프로젝트 칸이 비었다')
  // 프로젝트 줄은 projects-0(머리말)부터 번호가 빠짐없이 이어져야 한다
  const nums = [...projects.matchAll(/assets\/projects-(\d+)-light\.svg/g)].map(m => +m[1])
  assert.ok(nums.length >= 1, '프로젝트 줄이 하나도 없다')
  assert.deepEqual([...new Set(nums)].sort((a, b) => a - b), Array.from({ length: new Set(nums).size }, (_, i) => i),
    '프로젝트 번호가 0부터 이어지지 않는다')
  assert.ok(nums.includes(0), '프로젝트 머리말(projects-0)이 없다')
})

test('README가 가리키는 그림이 모두 있고 비어 있지 않다', () => {
  const { dir, readme } = render()
  const refs = [...readme.matchAll(/(?:src|srcset)="(assets\/[^"]+)"/g)].map(m => m[1])
  assert.ok(refs.length > 0, 'README가 그림을 하나도 가리키지 않는다')
  for (const rel of new Set(refs)) {
    const path = join(dir, rel)
    assert.ok(existsSync(path), `README가 가리키는 ${rel}이 없다`)
    assert.ok(statSync(path).size > 0, `${rel}이 비어 있다`)
  }
})

test('글꼴을 못 받아도 그림에 치환 표시가 남지 않는다', () => {
  // 글꼴 내려받기는 실패해도 경고만 하고 넘어간다. 여기서는 치환 자리가 비어 있는지만 본다
  const { dir, assets } = render()
  for (const f of assets.filter(f => f.endsWith('.svg'))) {
    assert.ok(!read(dir, `assets/${f}`).includes('__FONTS__'), `${f}에 글꼴 자리 표시가 남았다`)
  }
})

test('테스트는 작업 폴더의 카드와 README를 바꾸지 않는다', () => {
  const { before } = render()
  assert.deepEqual(snapshotRepo(), before)
})

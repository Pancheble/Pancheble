import { defineConfig } from '@playwright/test'

// 배포할 결과물을 두 위치에 띄워 같은 테스트를 돌린다. 빌드는 `npm test`가 먼저 한다.
// 두 서버를 같이 띄우려고 --ignore-lock을 쓴다.
// - pages: 지금 주소처럼 /Pancheble/ 아래
// - root: 나중에 도메인을 연결했을 때처럼 맨 위
const targets = [
  { name: 'pages', port: 4331, base: '/Pancheble/', outDir: 'dist' },
  { name: 'root', port: 4332, base: '/', outDir: 'dist-root' },
]

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  projects: targets.map(({ name, port, base }) => ({
    name,
    use: { browserName: 'chromium', baseURL: `http://localhost:${port}${base}` },
  })),
  webServer: targets.map(({ port, base, outDir }) => ({
    command: `npx astro preview --ignore-lock --port ${port} --base ${base} --outDir ${outDir}`,
    url: `http://localhost:${port}${base}`,
    reuseExistingServer: false,
  })),
})

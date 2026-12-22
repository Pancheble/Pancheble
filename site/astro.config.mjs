import { defineConfig } from 'astro/config'

export default defineConfig({
  // 지금 주소는 pancheble.github.io/Pancheble/ (ADR-0001).
  // 배포할 때는 Pages가 알려 주는 위치를 --base로 넘겨 이 값을 덮는다.
  base: '/Pancheble/',
  trailingSlash: 'always',
})

# AGENTS.md

## 프로젝트

GitHub 프로필 첫 화면과 포트폴리오 사이트. `gen.mjs`가 통계, 커밋 시간대, 프로젝트, 배너 카드를 SVG로 그리고, GitHub Actions(`.github/workflows/profile.yml`)가 하루 두 번 다시 그려 `main`에 커밋한다. 사이트는 `site/`의 Astro 페이지이고, `site/`나 `icons/`가 `main`에서 바뀌면 `.github/workflows/site.yml`이 GitHub Pages에 배포한다.

## 기획과 찾기

그릴링, 찾기, 명세는 깔린 스킬(grill-with-docs, grill-me, to-spec, to-tickets)의 방식을 따른다.

## 작업 방식

메인 세션은 구현하지 않는다. 다음 이슈를 고르고, 하위 세션을 띄우고, 결과를 확인한다. 그릴링과 명세처럼 사람과 주고받는 단계는 메인 세션에서 한다.

### 하위 세션

- 이슈마다 새 워크트리에서 연다. 이슈 번호만 넘긴다(맥락은 이슈, 명세, ADR, 이 파일에 있다). PR을 여는 데서 끝난다.
- 메인 세션은 하위 세션의 보고를 믿지 않고 CI 결과와 변경 내용을 직접 확인한다. 직접 확인한 것과 보고로만 들은 것을 나눠 말한다.
- 머지되면 하위 세션, 워크트리, 브랜치를 같이 지운다. 남은 워크트리와 브랜치가 있으면 알린다.
- 카드 디자인처럼 화면을 사람이 확인해야 하는 이슈는 결과만 돌려주는 하위 에이전트가 아니라 말을 걸 수 있는 별도 세션으로 연다.
- 메인 세션도 마일스톤이 끝나거나 길어지면 `/handoff`하고 새로 연다.

### 모델과 effort

띄울 때 이슈의 size 라벨을 보고 지정한다. 지정하지 않으면 메인 세션의 설정을 물려받는다. size 라벨이 없으면 이슈를 읽고 크기를 정해 라벨을 붙인 뒤 띄운다. 애매하면 한 단계 큰 쪽으로 한다.

| 크기 | 어떤 이슈 | 시작 모델 | 시작 effort |
|---|---|---|---|
| size:s | 문서, 설정, 한 파일 안의 분명한 수정 | haiku | medium |
| size:m | 한 구성 요소 안의 기능이나 버그 | sonnet | medium |
| size:l | 계약, 여러 구성 요소에 걸치는 것, 설계 판단이 필요한 것 | 메인 세션과 같은 모델 | 그 모델의 기본값 |

- 올릴지는 객관적 검사로 정한다: 문법 검사, 생성기 실행, 테스트, CI, 이슈의 완료 조건. "됐다"는 말이나 그럴듯해 보이는 변경은 근거가 아니다.
- 검사에 떨어지면 같은 설정으로 다시 하지 않는다. 먼저 effort를 한 칸, 그래도 떨어지면 모델을 한 단계 올려 다시 띄운다. 두 번 올려도 떨어지면 사람에게 알린다(이슈가 잘못 쪼개졌거나 명세가 비어 있을 수 있다).
- PR 본문에 한 줄로 기록한다: 크기, 돌린 모델과 effort, 시도 횟수, 올렸는지.
- 마일스톤이 끝나면 이 기록을 모아 표를 고칠지 제안한다. 바꾸는 것은 사람이 정한다.

### PR을 열기 전에

- `node --check gen.mjs`
- `node gen.mjs`가 오류 없이 끝나는지. 토큰이 없으면 데모 데이터로 그린다.
- 화면이 바뀌면 만들어진 SVG를 라이트와 다크 둘 다 눈으로 본다.
- `node --test test/gen.test.mjs`: 토큰 없이 데모로 돌려 카드의 라이트·다크 쌍, README 칸, 가리키는 그림을 확인한다. 임시 폴더의 복사본에서 돈다

`node gen.mjs`는 `assets/`를 지우고 다시 만들며 README의 `banner`, `projects` 칸을 다시 쓴다. 이 결과는 작업 브랜치에 커밋하지 않는다(자동 커밋과 충돌한다). 레포 밖의 복사본에서 돌리는 것이 가장 안전하다.

사이트가 바뀌면 `site/`에서 돌린다.

- `npm ci`: 처음 한 번. Chromium이 없으면 `npx playwright install chromium`도 한다
- `npm run dev`: `http://localhost:4321/Pancheble/`에 띄워 라이트, 다크, 휴대폰 폭을 눈으로 본다
- `npm test`: `/Pancheble/` 아래와 맨 위 주소로 각각 빌드해 브라우저로 확인한다. 만들어진 파일은 커밋하지 않는다

### 이 레포에서 조심할 것

- `main`은 곧 공개된 프로필이다. 머지는 사람이 하거나, 사람의 확인을 받고 한다.
- `gen.mjs`, `projects.json`, `images/`의 변경이 머지되면 Actions가 바로 다시 그린다. `icons/`만 바꾸면 다음 예약 때 반영된다.
- 공개 레포다. 비밀 값과 개인 정보는 이슈, PR, ADR에도 적지 않는다.

## 다음 할 일 알려 주기

한 단계가 끝나면 보고 마지막에 "다음:"으로 시작하는 줄을 두고, 사람이 할 일과 부를 명령을 그대로 복사해 쓸 수 있게 적는다. 다음 이슈 번호는 추측하지 말고 이슈 목록에서 찾는다. "다음 뭐 해?"라고 물으면 `docs/NEXT.md`와 이슈 상태를 보고 답한다.

| 끝난 것 | 다음 |
|---|---|
| project-bootstrap | Claude Code를 다시 열고 `docs/idea.md`에 다음에 할 일을 몇 줄 쓴 뒤 `/grill-with-docs` |
| /grill-with-docs | 용어집(`GLOSSARY.md`)과 ADR을 확인해 합치기 → `/to-spec` (대화 내용을 명세로 옮기므로 그 전에 `/clear`하지 않는다. 길어졌으면 `/handoff`) |
| /to-spec | 명세 이슈를 읽고 고칠 곳을 말하기 → `/clear` → `/to-tickets #<명세 번호>` |
| /to-tickets | "이슈 #<첫 번호> 하위 세션으로 해 줘" |
| 이슈 구현 | 결과를 확인해 PR 머지 → 하위 세션, 워크트리, 브랜치 지우기 → "이슈 #<다음 ready-for-agent 번호> 하위 세션으로 해 줘" |
| 마일스톤이 끝남 | 모델 표 점검 → `docs/idea.md`에 다음에 할 일 쓰기 → `/grill-with-docs` |
| 세션이 길어짐 | `/handoff` → 새 세션 |

## Git 규칙

| 항목 | 규칙 |
|---|---|
| 접두사 | feat, fix, docs, refactor, test, chore, ci, perf |
| 커밋 제목 | `접두사(범위): 요약`. 범위는 선택(소문자, 숫자, 하이픈). 요약은 한국어, 50자 안쪽, 끝에 마침표 없음. 예: `feat(banner): 오전 그림 교체` |
| 범위 이름 | 구성 요소 이름: `profile`(프로필 카드와 자동 갱신), `site`(포트폴리오 사이트), `projects`(둘이 같이 쓰는 프로젝트 정보). 더 좁게 `banner`처럼 써도 된다 |
| 커밋 본문 | 왜 바꿨는지. 이슈가 있으면 `Refs #이슈` |
| 깨지는 변경 | 제목에 `!`, 본문에 `BREAKING CHANGE:` |
| 브랜치 | `main` 하나. 작업은 `접두사/이슈번호-짧은-영문-설명`. 이슈가 없으면 번호를 뺀다. 클라우드 세션처럼 브랜치가 정해져 있으면 그것을 쓴다 |
| 작업 단위 | 이슈 하나 = 세션 하나 = 브랜치 하나 = PR 하나 |
| 자동 커밋 | Actions의 `update profile cards`는 이 규칙에서 뺀다. `main`에 직접 push한다 |

이 규칙은 앞으로의 것에만 적용한다. 이미 쌓인 커밋은 고치지 않는다.

Git 규칙을 바꾸면 같은 변경에서 `.githooks/commit-msg`와 PR 제목 검사(`.github/workflows/pr-title.yml`)도 새 규칙에서 다시 만들고, 맞는 예와 틀린 예로 확인한다.

이 레포를 새로 클론하면 `git config core.hooksPath .githooks`를 한 번 실행한다. 세션을 시작할 때 이 설정이 꺼져 있으면 켠다.

## GitHub 규칙

| 항목 | 규칙 |
|---|---|
| 합치기 | PR로 `main`에, 스쿼시 머지만. 커밋 제목은 PR 제목, 본문은 PR 본문. 머지하면 브랜치 삭제 |
| PR | 제목은 커밋 제목 형식(Actions가 검사). 본문은 템플릿대로. 작업 중이면 초안 PR |
| 라벨 | `type:*`(접두사마다), `size:s·m·l`, `ready-for-agent`, `area:profile·site·projects`, `stage:1`(한국어판)·`stage:2`(영어판). 마일스톤은 단계마다 하나 |
| 보드 | Todo, In Progress, In Review, Done |
| `main` 브랜치 규칙 | 삭제와 강제 push 금지, 한 줄 기록 |
| 라이선스 | 코드는 MIT. 배너 그림은 제외(`images/README.md`) |

`main`에 PR 필수나 필수 검사를 걸지 않고, 기본 브랜치도 바꾸지 않는다. 자동 갱신의 push가 막히거나 프로필이 다른 브랜치를 보여 주게 된다. 사람과 에이전트는 이 문서의 규칙으로 PR을 거친다.

버전, 태그, 릴리즈는 쓰지 않는다.

## Agent skills

### Issue tracker

GitHub 이슈. See `docs/agents/issue-tracker.md`.

### Domain docs

single-context. See `docs/agents/domain.md`.

# AGENTS.md

## 프로젝트

GitHub 프로필 첫 화면. `gen.mjs`가 통계, 커밋 시간대, 프로젝트, 배너 카드를 SVG로 그리고, GitHub Actions(`.github/workflows/profile.yml`)가 하루 두 번 다시 그려 `main`에 커밋한다.

## 기획과 찾기

그릴링, 찾기, 명세는 깔린 스킬(grill-with-docs, grill-me, to-spec, to-tickets)의 방식을 따른다.

## 작업 방식

- 티켓 하나 = 브랜치 하나 = `main`의 커밋 하나. 같은 세션에서 하고, 티켓이 끝나면 `/clear`, 중간에 길어지면 `/handoff`.
- 합치기 전에 확인한다.
  - `node --check gen.mjs`
  - `node gen.mjs`가 오류 없이 끝나는지. 토큰이 없으면 데모 데이터로 그린다.
  - 화면이 바뀌면 만들어진 SVG를 라이트와 다크 둘 다 눈으로 본다.
  - 테스트가 생기면 테스트도 통과시킨다.
- `node gen.mjs`는 `assets/`를 지우고 다시 만들며 README의 `banner`, `projects` 칸을 다시 쓴다. 이 결과는 작업 브랜치에 커밋하지 않는다(자동 커밋과 충돌한다). 확인이 끝나면 `git restore assets`와 `git clean -n assets`로 되돌릴 것을 보고, README는 직접 고친 부분만 남긴다. 가장 안전한 방법은 레포 밖의 복사본에서 돌리는 것이다.
- `main`에 `gen.mjs`나 `images/`의 변경이 올라가면 Actions가 바로 다시 그린다. `icons/`만 바꾸면 다음 예약 때 반영된다.
- `main`은 곧 공개된 프로필이다. `main`에 push하기 전에 사람에게 결과를 보여 주고 확인을 받는다.
- 공개 레포다. 비밀 값과 개인 정보는 티켓, 명세, ADR에도 적지 않는다.

## 다음 할 일 알려 주기

한 단계가 끝나면 보고 마지막에 "다음:"으로 시작하는 줄을 두고, 사람이 할 일과 부를 명령을 그대로 복사해 쓸 수 있게 적는다. 다음 티켓 번호는 추측하지 말고 `docs/tickets/`에서 찾는다. "다음 뭐 해?"라고 물으면 `docs/NEXT.md`와 티켓 상태를 보고 답한다.

| 끝난 것 | 다음 |
|---|---|
| project-bootstrap | Claude Code를 다시 열고 `docs/idea.md`에 다음에 할 일을 몇 줄 쓴 뒤 `/grill-with-docs` |
| /grill-with-docs | 용어집(`GLOSSARY.md`)과 ADR을 확인해 합치기 → `/to-spec` (대화 내용을 명세로 옮기므로 그 전에 `/clear`하지 않는다. 길어졌으면 `/handoff`) |
| /to-spec | `docs/specs/`의 명세를 읽고 고칠 곳을 말하기 → `/clear` → `/to-tickets docs/specs/<이름>.md` |
| /to-tickets | `/clear` → "티켓 <첫 번호> 해 줘" |
| 티켓 구현 | 결과를 확인해 합치기 → `/clear` → "티켓 <다음에 할 수 있는 번호> 해 줘" |
| 티켓이 다 끝남 | `docs/idea.md`에 다음에 할 일 쓰기 → `/grill-with-docs` |
| 세션이 길어짐 | `/handoff` → 새 세션 |

## Git 규칙

| 항목 | 규칙 |
|---|---|
| 커밋 제목 | 한국어 요약. 접두사 없음, 50자 안쪽, 끝에 마침표 없음. 예: `omagari에 Archived 배지` |
| 커밋 본문 | 필요할 때 왜 바꿨는지. 티켓이 있으면 `Refs 티켓 <번호>` |
| 자동 커밋 | Actions의 `update profile cards`는 이 규칙에서 뺀다 |
| 브랜치 | `main` 하나. 작업은 `<티켓번호>-<짧은-영문-설명>` 브랜치에서 한다. 티켓이 없으면 번호를 뺀다. 클라우드 세션처럼 브랜치가 정해져 있으면 그것을 쓴다 |
| 합치기 | PR 없이 스쿼시로 `main`에 |

이 규칙은 앞으로의 커밋에만 적용한다. 이미 쌓인 기록은 고치지 않는다.

합치는 순서:

1. `git switch main && git pull --ff-only`
2. `git merge --squash <브랜치>`
3. `git commit` (제목은 위 규칙)
4. `git push`. 그사이 자동 커밋이 올라와 거절되면 `git pull --rebase` 뒤 다시 push한다.
5. `git branch -D <브랜치>`. 스쿼시로 합친 브랜치는 `-d`로 지워지지 않는다. 변경이 `main`에 있는지 먼저 확인한다.

Git 규칙을 바꾸면 같은 변경에서 `.githooks/commit-msg`도 새 규칙에서 다시 만들고, 맞는 예와 틀린 예로 확인한다.

이 레포를 새로 클론하면 `git config core.hooksPath .githooks`를 한 번 실행한다. 세션을 시작할 때 이 설정이 꺼져 있으면 켠다.

## GitHub 규칙과 버전 규칙

- GitHub 이슈, PR, 라벨, 보드, 브랜치 규칙은 쓰지 않는다. `main`에 PR 필수 규칙을 걸거나 기본 브랜치를 바꾸면 자동 갱신과 프로필 표시가 깨진다.
- 버전, 태그, 릴리즈는 없다.

## Agent skills

### Issue tracker

`docs/tickets/`의 마크다운. See `docs/agents/issue-tracker.md`.

### Domain docs

single-context. See `docs/agents/domain.md`.

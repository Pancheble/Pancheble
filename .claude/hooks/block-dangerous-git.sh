#!/bin/bash
# mattpocock/skills의 git-guardrails-claude-code를 이 레포에 맞게 고친 것.
# 일반 push는 허용하고 강제 push만 막는다. 스쿼시로 합친 브랜치를 지워야 해서 branch -D도 허용한다.

COMMAND=$(jq -r '.tool_input.command // empty')

# G: git과 그 전역 옵션(-C <경로> 등), A: 같은 명령 안의 앞쪽 인자
G='(^|[^[:alnum:]_-])git([[:space:]]+-[^[:space:]]+([[:space:]]+[^-[:space:]][^[:space:]]*)?)*[[:space:]]+'
A='([^;&|]*[[:space:]])?'
E='([[:space:];&|)]|$)'

DANGEROUS_PATTERNS=(
  "${G}push[[:space:]]+${A}(--force|--mirror|-[a-zA-Z]*f)"
  "${G}push[[:space:]]+${A}[\"']?\+[^[:space:]]"
  "${G}reset[[:space:]]+${A}--hard"
  "${G}clean[[:space:]]+${A}(--force|-[a-zA-Z]*f)"
  "${G}(checkout|restore)[[:space:]]+${A}\./?${E}"
)

for pattern in "${DANGEROUS_PATTERNS[@]}"; do
  if printf '%s\n' "$COMMAND" | grep -qE -e "$pattern"; then
    echo "BLOCKED: '$COMMAND'는 되돌리기 어려운 git 명령이라 막았습니다. 필요하면 사람에게 직접 실행해 달라고 하세요." >&2
    exit 2
  fi
done
exit 0

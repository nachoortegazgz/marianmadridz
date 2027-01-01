#!/usr/bin/env bash
set -euo pipefail

REPO="${GITHUB_REPOSITORY:-nachoortegazgz/marianmadridz}"
RULESET_NAME="Marian Madrid main required quality checks"
MODE="${1:---check}"

if [[ "$MODE" != "--check" && "$MODE" != "--apply" ]]; then
  echo "Usage: bash scripts/github-main-ruleset.sh [--check|--apply]" >&2
  exit 2
fi
command -v gh >/dev/null 2>&1 || { echo "GitHub CLI (gh) is required." >&2; exit 2; }
command -v jq >/dev/null 2>&1 || { echo "jq is required." >&2; exit 2; }
gh auth status >/dev/null

payload="$(cat <<'JSON'
{
  "name": "Marian Madrid main required quality checks",
  "target": "branch",
  "enforcement": "active",
  "conditions": {
    "ref_name": {
      "include": ["refs/heads/main"],
      "exclude": []
    }
  },
  "rules": [
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": true,
        "do_not_enforce_on_create": false,
        "required_status_checks": [
          { "context": "Backend quality gates", "integration_id": 15368 },
          { "context": "platform-guards", "integration_id": 15368 },
          { "context": "Markdown local links", "integration_id": 15368 }
        ]
      }
    },
    { "type": "non_fast_forward" }
  ]
}
JSON
)"

rulesets="$(gh api "repos/$REPO/rulesets?includes_parents=true")"
id="$(jq -r --arg name "$RULESET_NAME" '.[] | select(.name == $name) | .id' <<<"$rulesets" | head -n1)"

if [[ "$MODE" == "--apply" ]]; then
  if [[ -n "$id" ]]; then
    gh api --method PUT "repos/$REPO/rulesets/$id" --input - <<<"$payload" >/dev/null
  else
    gh api --method POST "repos/$REPO/rulesets" --input - <<<"$payload" >/dev/null
  fi
fi

verified="$(gh api "repos/$REPO/rulesets?includes_parents=true")"
jq -e --arg name "$RULESET_NAME" '
  any(.[]; .name == $name and .enforcement == "active"
    and any(.rules[]; .type == "non_fast_forward")
    and any(.rules[]; .type == "required_status_checks"
      and ([.parameters.required_status_checks[].context] | sort)
        == (["Backend quality gates", "platform-guards", "Markdown local links"] | sort)))
' <<<"$verified" >/dev/null || {
  echo "Main ruleset is missing, inactive or does not require the exact three checks." >&2
  exit 1
}
echo "PASS: main ruleset is active; all three quality checks are required; force-push is blocked."

#!/usr/bin/env bash
# Turns one submission issue into a pull request: writes orchestrators/<id>.yml or
# devices/<vendor>-<model>.yml with web/scripts/submission-to-file.mjs, regenerates and validates,
# then pushes the branch submission/issue-<n> (always rebuilt from the default branch, so it never
# conflicts) and opens or updates the pull request. If the issue can't become a valid file, it
# comments on the issue with what to fix instead.
#
# Used by .github/workflows/submission-pr.yml. Needs GH_TOKEN and GITHUB_REPOSITORY (as in Actions),
# a clean checkout with the default branch fetched, and `uv sync` done.
#   build/submission-pr.sh <issue-number>
# Issue text is untrusted: it is only read by submission-to-file.mjs, never by the shell.
set -euo pipefail

NUMBER=$1
[[ "$NUMBER" =~ ^[0-9]+$ ]] || { echo "issue number expected, got '$NUMBER'"; exit 1; }
REPO=$GITHUB_REPOSITORY
BASE=$(gh api "repos/$REPO" --jq .default_branch)
BRANCH="submission/issue-$NUMBER"
TMP=$(mktemp -d)
MARK="<!-- submission-pr -->"

# start from the latest default branch, with nothing left over from a previous issue
git fetch -q origin "$BASE"
git checkout -q -f --detach "origin/$BASE"
git clean -fdq -- orchestrators devices web

gh api "repos/$REPO/issues/$NUMBER" > "$TMP/issue.json"
if [ "$(jq -r '.state' "$TMP/issue.json")" != "open" ] || [ "$(jq -r '.pull_request != null' "$TMP/issue.json")" = "true" ]; then
  echo "#$NUMBER is not an open issue"; exit 0
fi
node web/scripts/submission-to-file.mjs "$TMP/issue.json" --write > "$TMP/s.json"
cat "$TMP/s.json"
KIND=$(jq -r '.kind // ""' "$TMP/s.json")
[ -n "$KIND" ] || { echo "#$NUMBER is not a submission form issue"; exit 0; }
problems() { jq --argjson p "$1" '.problems = $p' "$TMP/s.json" > "$TMP/s2.json" && mv "$TMP/s2.json" "$TMP/s.json"; }

PR=""
if [ "$(jq -r '.written' "$TMP/s.json")" = "true" ]; then
  if ! { uv run python build/score_device.py && uv run python build/build_web.py \
         && uv run python build/score_device.py --check && uv run python build/build_web.py --check; } > "$TMP/build.log" 2>&1; then
    cat "$TMP/build.log"
    problems "$(jq -Rs '["The file did not pass validation:\n```\n" + .[-3000:] + "\n```"]' "$TMP/build.log")"
  else
    NAME=$(jq -r '.name' "$TMP/s.json"); FILE=$(jq -r '.path' "$TMP/s.json")
    VERB=Add; [ "$(jq -r '.exists' "$TMP/s.json")" = "true" ] && VERB=Update
    TITLE="$VERB $KIND: $NAME (#$NUMBER)"
    git add -A -- orchestrators devices web
    if git diff --cached --quiet; then
      problems "$(jq -n --arg f "$FILE" '["This is identical to `" + $f + "`, which is already on the website."]')"
    else
      git -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" \
        commit -q -m "$TITLE" -m "Generated from issue #$NUMBER by .github/workflows/submission-pr.yml."
      # push only when the result differs from what the branch already has
      if git fetch -q origin "$BRANCH" 2>/dev/null && git diff --quiet FETCH_HEAD HEAD; then
        echo "$BRANCH is up to date"
      else
        git push -q --force origin "HEAD:refs/heads/$BRANCH"
      fi
      {
        echo "Adds \`$FILE\` from submission #$NUMBER, plus the regenerated web data."
        echo
        if [ "$VERB" = Update ]; then echo "**This replaces an existing entry.** Check the diff for what changes."; echo; fi
        echo "Closes #$NUMBER"
        echo
        echo "**Review:** merge to accept (the entry appears on the website), or close to reject (the issue closes too)."
        echo "CI on pull requests opened by GitHub Actions waits for a maintainer: click **Approve workflows to run** below. (The file already passed the validators before this pull request was opened.)"
        echo "- Is it in scope (for orchestrators, the paper's inclusion criteria)?"
        echo "- Are the details and links right? If not, ask the submitter to edit #$NUMBER, or edit it yourself."
        echo "- \`verified\` stays \`false\` unless a maintainer has checked the entry independently."
        echo
        echo "This branch is generated: it is rebuilt from #$NUMBER whenever the issue is edited or \`$BASE\` changes, so commits pushed here are replaced. Change the issue instead."
      } > "$TMP/body.md"
      PR=$(gh pr list -R "$REPO" --head "$BRANCH" --state open --json number --jq '.[0].number')
      if [ -n "$PR" ]; then
        gh pr edit "$PR" -R "$REPO" --title "$TITLE" --body-file "$TMP/body.md" >/dev/null
      else
        gh pr create -R "$REPO" --base "$BASE" --head "$BRANCH" --title "$TITLE" --body-file "$TMP/body.md"
        PR=$(gh pr list -R "$REPO" --head "$BRANCH" --state open --json number --jq '.[0].number')
      fi
    fi
  fi
fi

{
  echo "$MARK"
  if [ -n "$PR" ]; then
    echo "Thanks! This submission is now pull request #$PR. A maintainer will review it; once it is merged, the entry appears on the website."
    echo
    echo "To change anything, edit this issue and the pull request is updated."
  else
    echo "Thanks! This submission can't be turned into a pull request yet:"
    echo
    jq -r '.problems[] | "- " + .' "$TMP/s.json"
    echo
    echo "Please edit this issue to fix these; it is checked again after every edit."
  fi
} > "$TMP/comment.md"
ID=$(gh api "repos/$REPO/issues/$NUMBER/comments" --paginate \
  --jq ".[] | select(.user.login == \"github-actions[bot]\" and (.body | startswith(\"$MARK\"))) | .id" | head -1)
if [ -z "$ID" ]; then
  gh issue comment "$NUMBER" -R "$REPO" --body-file "$TMP/comment.md" >/dev/null
elif [ "$(gh api "repos/$REPO/issues/comments/$ID" --jq .body)" != "$(cat "$TMP/comment.md")" ]; then
  gh api -X PATCH "repos/$REPO/issues/comments/$ID" -F "body=@$TMP/comment.md" >/dev/null
fi

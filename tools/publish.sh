#!/bin/sh
# The public duowave-packages from this working copy: HEAD's tree only (git archive — nothing uncommitted, no history),
# checked for anything private (the gateway's scripts/release/check-private.mjs with the household's list) and for a
# catalog that builds, laid over the public clone and committed there as «DuoWave <hello@duowave.ai>» in UTC. The
# working history, its author and time zone stay here. It never pushes: pushing is the owner's step, from the owner's
# own terminal (the public clone's pre-push asks for «да»).
#
#   tools/publish.sh <public clone folder>                 commit HEAD's tree there
#   MESSAGE="…" tools/publish.sh <public clone folder>     with this message instead of «Каталог DuoWave»
#   MERGE="1 4" tools/publish.sh <public clone folder>     and take in these pull requests of the public catalog
#   CHECK_PRIVATE=<…/check-private.mjs> tools/publish.sh …  the check elsewhere than ../voice-gateway-server
#
# A pull request of the public catalog is first ported here — its commits with their authors (`git am`), our changes
# on top as commits of their own — and comes out with the next publish, as the gateway's scripts/release/publish.sh
# does it. MERGE makes that publish a merge commit: its first parent is the public main, the others are the pull
# requests' heads, its tree is ours as always. The contributors' commits stay in the public history under their names,
# their authors are credited with Co-authored-by, GitHub marks the pull requests merged once main is pushed, and
# nothing of the working history goes out. The heads are fetched into refs/remotes/origin/pull/<n>: already public,
# the public clone's pre-push leaves them be (`--not --remotes`) and checks only our commit and its tree.
set -eu
ROOT=$(git rev-parse --show-toplevel)
PUBLIC=${1:?usage: tools/publish.sh <public clone folder>}
CHECK=${CHECK_PRIVATE:-$ROOT/../voice-gateway-server/scripts/release/check-private.mjs}
[ -f "$CHECK" ] || { echo "no check for anything private at $CHECK: set CHECK_PRIVATE" >&2; exit 1; }
if [ -d "$PUBLIC/.git" ]; then
    [ -z "$(git -C "$PUBLIC" status --porcelain)" ] || { echo "$PUBLIC has changes of its own: commit or drop them" >&2; exit 1; }
else
    mkdir -p "$PUBLIC"
    git -C "$PUBLIC" init -q -b main
fi

# The pull requests to take in: fetched before anything changes, so a wrong number stops the publish untouched.
HEADS=
for pull in ${MERGE:-}; do
    case "$pull" in *[!0-9]*) echo "MERGE: «$pull» is not a pull request number" >&2; exit 1 ;; esac
    git -C "$PUBLIC" rev-parse -q --verify HEAD >/dev/null || { echo "MERGE: the public catalog has no history yet" >&2; exit 1; }
    git -C "$PUBLIC" fetch -q origin "+refs/pull/$pull/head:refs/remotes/origin/pull/$pull" \
        || { echo "MERGE: could not fetch pull request #$pull" >&2; exit 1; }
    head=$(git -C "$PUBLIC" rev-parse "refs/remotes/origin/pull/$pull")
    if git -C "$PUBLIC" merge-base --is-ancestor "$head" HEAD; then
        echo "MERGE: #$pull is already in the public main, skipped"
        continue
    fi
    git -C "$PUBLIC" merge-base HEAD "$head" >/dev/null || { echo "MERGE: #$pull has no history in common with main" >&2; exit 1; }
    HEADS="$HEADS $pull:$head"
done

TREE=$(mktemp -d)
git -C "$ROOT" archive HEAD | tar -x -C "$TREE"
node "$CHECK" --dir "$TREE"
node "$TREE/tools/build.mjs" --check
rsync -a --checksum --delete --exclude /.git "$TREE/" "$PUBLIC/"   # by content: a same-size file with the same second would be skipped
cd "$PUBLIC"
git add -A
if [ -n "$HEADS" ]; then
    # One merge commit: our tree, the public main and the pull requests as parents, their authors credited.
    message=${MESSAGE:-Каталог DuoWave}
    parents="-p HEAD"
    taken=
    credits=
    for entry in $HEADS; do
        pull=${entry%%:*}
        head=${entry#*:}
        parents="$parents -p $head"
        taken="$taken
Takes in #$pull: $(git log -1 --format=%s "$head")"
        # A pull request ported with changes of ours: its files as they come out differ from its head.
        changed=$(git diff --name-only "$head" --cached -- $(git diff --name-only "$(git merge-base HEAD "$head")" "$head") || true)
        [ -z "$changed" ] || echo "note: #$pull comes out with changes of ours in: $(echo $changed)"
        credits="$credits
$(git log --format='Co-authored-by: %an <%ae>' "HEAD..$head")"
    done
    credits=$(printf '%s\n' "$credits" | grep -v '^$' | grep -v 'DuoWave <hello@duowave.ai>' | awk '!seen[$0]++')
    body="$message
$taken"
    [ -z "$credits" ] || body="$body

$credits"
    commit=$(printf '%s\n' "$body" | TZ=UTC GIT_AUTHOR_NAME=DuoWave GIT_AUTHOR_EMAIL=hello@duowave.ai \
        GIT_COMMITTER_NAME=DuoWave GIT_COMMITTER_EMAIL=hello@duowave.ai git commit-tree "$(git write-tree)" $parents)
    git update-ref -m "publish.sh: $message" HEAD "$commit"
    echo "committed: $(git log --oneline -1) (merges$(for entry in $HEADS; do printf ' #%s' "${entry%%:*}"; done))"
elif git diff --cached --quiet; then
    echo "nothing changed since the last publish"
else
    TZ=UTC GIT_AUTHOR_NAME=DuoWave GIT_AUTHOR_EMAIL=hello@duowave.ai GIT_COMMITTER_NAME=DuoWave \
        GIT_COMMITTER_EMAIL=hello@duowave.ai git commit -q -m "${MESSAGE:-Каталог DuoWave}"
    echo "committed: $(git log --oneline -1)"
fi
echo
echo "to publish (the owner's step):"
echo "  git -C $PUBLIC push origin main"

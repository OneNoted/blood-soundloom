#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
root=$PWD
folder=$(mktemp -d)
trap 'rm -rf "$folder"' EXIT
mkdir "$folder/bin"
ln -s "$root/build/soundloom" "$folder/bin/soundloom"
PATH=$folder/bin:$PATH

blocks() {
    awk -v kind="$2" -v folder="$3" '
        /^```/ { if (open) { close(file); open = 0 } else { open = 1; count++; file = sprintf("%s/%03d", folder, count); fresh = 1 } next }
        open && fresh { fresh = 0; session = /^\$ / }
        open && ((kind == "session") == session) { print > (file "." kind) }
    ' "$1"
}

run_page() {
    page=$1
    place=$folder/$(echo "$page" | tr / -)
    mkdir -p "$place/blocks" "$place/work"
    cp -R "$root/examples" "$place/work/examples"
    awk '/^```text$/ { open = !found; next } /^```$/ { if (open) found = 1; open = 0 } open' "$page" > "$place/work/duet.staff"
    blocks "$page" script "$place/blocks"
    blocks "$page" session "$place/blocks"
    cd "$place/work"
    for block in "$place"/blocks/*; do
        case $block in
            *.script)
                grep -qE '^(soundloom|cat|cmp) ' "$block" || continue
                { echo 'soundloom() { command soundloom "$@" || [ $? = 4 ]; }'; cat "$block"; } > "$block.run"
                sh -eu "$block.run" > "$block.out" 2>&1 || { echo "$page: a command fails"; cat "$block" "$block.out"; exit 1; }
                ;;
            *.session)
                while IFS= read -r line; do
                    case $line in
                        '$ '*) printf '%s\n' "$line"; sh -c "${line#\$ }" 2>/dev/null || true ;;
                    esac
                done < "$block" > "$block.out"
                diff "$block" "$block.out" || { echo "$page: a session prints something else"; exit 1; }
                ;;
        esac
    done
    cd "$root"
    echo "ok $page"
}

for page in README.md docs/*.md examples/night-ferry/README.md; do run_page "$page"; done

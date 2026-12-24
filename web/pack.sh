#!/bin/sh
set -eu
[ "$1" = --check ] || library=$(realpath "$1")
cd "$(dirname "$0")"

scripts() {
    page=$1
    shift
    sed 's/^export //' engine.js
    cat dom.js
    for name in "$@"; do cat "$page/$name.js"; done
}

examples() {
    while IFS='|' read -r name file; do
        printf '<script type="text/plain" class="example" data-name="%s">\n' "$name"
        cat "../examples/staff/$file"
        printf '</script>\n'
    done <<LIST
Glass House|glass-house.staff
Workshop · Lantern Waltz|lantern-draft.staff
Lantern Waltz|lantern-waltz.staff
Copper Steps|copper-steps.staff
Blue Hour|blue-hour.staff
Late Light|late-light.staff
High Wire|high-wire.staff
Sunroom|sunroom.staff
Cloister template|cloister.choir
Exercise · Pitch and meter|unrehearsed.staff
Exercise · Voice leading|open-fifths.staff
LIST
}

page() {
    constant=$1
    folder=$2
    shift 2
    printf '\nconst %s: str = r###"' "$constant"
    while IFS= read -r line; do
        case $line in
            @STYLE@) cat "$folder/$folder.css" ;;
            @SCRIPTS@) scripts "$folder" "$@" ;;
            @EXAMPLES@) examples ;;
            *) printf '%s\n' "$line" ;;
        esac
    done < "$folder/index.html"
    printf '"###\n'
}

pages() {
    page STUDIO studio engine editor roll keyboard sampler start
    page ARRANGER arranger engine transport timeline editor
    page REHEARSAL rehearsal engine player editor keys workshop start
}

if [ "$1" = --check ]; then
    [ "$(pages | cksum)" = "$(tail -n +4 ../cli/pages.blood | cksum)" ] && exit
    echo "cli/pages.blood is older than web/ or examples/staff/, run: mise run pack" >&2
    exit 1
fi
printf 'namespace soundloom.cli\n\nconst ENGINE: str = "%s"\n' "$(gzip -9 -n < "$library" | base64 | tr -d '\n')"
pages

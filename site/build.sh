#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
out=build/site
work=build/pages
home=https://onenoted.github.io/blood-soundloom/
source=https://github.com/OneNoted/blood-soundloom
rm -rf "$out" "$work"
mkdir -p "$out/tunes" "$out/editor" "$out/studio" "$out/arranger" "$work"

soundloom() { build/soundloom "$@"; }

draw() { soundloom convert "$1" "$work/drawing.html" --replace > "$work/log"; }

print_drawing() {
    sed -nE "s/.*<svg width='0'.*<\/defs><\/svg>(.*)<footer>.*/\1/p" "$work/drawing.html"
}

print_shapes() { sed -nE "s/.*(<svg width='0'.*<\/defs><\/svg>).*/\1/p" "$work/drawing.html"; }

print_score() {
    print_drawing | sed -E \
        -e "s/M110 (-[0-9]+) H[0-9]+/M-4000 \1 H9000/g" \
        -e "s/(<path class='terminal' d='M)([0-9]+)( 0v-40'\/>)/\1\2\3<circle cx='\2' cy='-15' r='2.6' transform='translate(-13)'\/><circle cx='\2' cy='-25' r='2.6' transform='translate(-13)'\/>/g"
}

print_field() {
    printf '<label class="field%s" data-line="%s"%s><span class="words" aria-hidden="true">%s</span><input type="text" value="%s" aria-label="%s" spellcheck="false" autocomplete="off" autocapitalize="off"></label>\n' "$1" "$2" "$3" "$5" "$5" "$4"
}

print_fields() {
    kind=$1
    line=0
    index=-1
    while IFS= read -r text; do
        line=$((line + 1))
        case $text in
            part\ *)
                index=$((index + 1))
                bar=0
                name=${text#part }
                name=${name%% *}
                [ "$kind" = lines ] && print_field " member" "$line" " data-index=\"$index\"" "Part $name" "$text"
                ;;
            \|\ *)
                bar=$((bar + 1))
                [ "$kind" = lines ] && print_field " bar" "$line" " data-index=\"$index\" style=\"--from: $(edge "$bar"); --to: $(edge $((bar + 1)))\"" "$name, bar $bar" "${text#| }"
                ;;
            *) [ "$kind" = prelude ] && print_field "" "$line" "" "Line $line" "$text" ;;
        esac
    done < "$2"
    true
}

edge() { sed -n "$1p" "$work/edges"; }

print_sign() {
    printf 'tempo 60\nkey C major\nmeter 8/4\npattern home E4:12 G4:12 C5\npart A 4 C3 C6 organ 30\n| %s %s\n' "$1" "$2" > "$work/sign.staff"
    draw "$work/sign.staff"
    printf '<li>'
    print_drawing | sed -E \
        -e "s/<title>[^<]*<\/title>//g" \
        -e "s/ data-(name|note|key|velocity|pattern|line|column|start|end|held|connect|rest-line|rest-column|tick|length|until|frame|x)='[^']*'//g" \
        -e "s/viewBox='[^']*'/viewBox='168 0 250 108' aria-hidden='true'/"
    printf '<code>%s</code><p>%s</p></li>\n' "$1" "$3"
}

print_signs() {
    while IFS='|' read -r sign rest words; do print_sign "$sign" "$rest" "$words"; done <<'LIST'
G4|-:168|A quarter note, one beat long
G4:12 A4:12|-:168|Two eighths, half a beat each
C4+E4+G4|-:168|A chord of up to eight notes
-:36 G4:12|-:144|Silence for a beat and a half
C5 ~:12|-:156|A note held for half a beat more
?C#5|-:168|Not in the key, and meant to be
G4!40|-:168|The same note at 40 percent
@home|-:144|A phrase that you gave this name
LIST
}

print_head() {
    path=$1
    title=$2
    description=$3
    cat <<HEAD
<title>$title</title>
<meta name="description" content="$description">
<link rel="canonical" href="$home$path">
<meta name="theme-color" content="#142629">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Soundloom">
<meta property="og:title" content="$title">
<meta property="og:description" content="$description">
<meta property="og:url" content="$home$path">
<meta property="og:image" content="${home}card.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Two staves of sheet music, each above a coloured band with the line of text that writes it">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="$4icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="$4touch.png">
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      "@id": "$home#program",
      "name": "Soundloom",
      "url": "$home$path",
      "image": "${home}card.png",
      "description": "$description",
      "applicationCategory": "MultimediaApplication",
      "operatingSystem": "Linux, macOS, any browser with WebAssembly",
      "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" }
    },
    {
      "@type": "SoftwareSourceCode",
      "name": "Soundloom source code",
      "codeRepository": "$source",
      "programmingLanguage": "Blood",
      "targetProduct": { "@id": "$home#program" }
    }
  ]
}
</script>
HEAD
}

print_kilobytes() { printf '%s' "$((($(gzip -9 -n < "$1" | wc -c) + 512) / 1024))"; }

print_megabytes() { printf '%s.%s' "$(($(wc -c < "$1") / 1000000))" "$(($(wc -c < "$1") % 1000000 / 100000))"; }

write_tool() {
    name=$1
    soundloom page "$2" "$work/$name.html" --replace > "$work/log"
    print_head "$name/" "$3" "$4" ../ > "$work/head"
    sed -e "/^<title>.*<\/title>$/{r $work/head" -e "d}" "$work/$name.html" > "$out/$name/index.html"
}

write_tool editor examples/staff/glass-house.staff \
    "Score editor: write, check and rehearse sheet music" \
    "Edit a score as text or on the staff, hear repairs for its mistakes, change its key, and practise it slower or part by part. Works offline."
write_tool studio examples/low-tide.slt \
    "Studio: a step sequencer with samples in your browser" \
    "Eight lanes, sixteen steps, ten voices. Paint a beat, record from your keyboard, load a sample, and save WAV or MIDI. No account, no upload."
write_tool arranger examples/night-ferry/night-ferry.mix \
    "Arranger: a multitrack audio timeline in your browser" \
    "Move, trim and fade clips on six tracks, draw volume curves, and save the mix or single stems as WAV. A finished song is loaded for you."

cp site/tunes/*.staff "$out/tunes/"
cp site/style.css site/loom.js site/loop.js site/score.js site/link.js web/engine.js "$out/"
cp site/ojuju.woff2 site/icon.svg site/touch.png site/card.png site/*.webp site/sitemap.xml "$out/"
cp build/soundloom.wasm "$out/soundloom.wasm"

tune=site/tunes/glass-house.staff
draw "$tune"
print_score > "$work/score"
print_shapes > "$work/shapes"
{ echo 176; grep -oE "class='boundary' data-x='[0-9]+" "$work/score" | grep -oE "[0-9]+$"; } > "$work/edges"

print_steps() {
    soundloom render site/bells.loom "$work/bells.wav" --replace | sed "s#$work/##"
}

fill_page() {
    while IFS= read -r row; do
        case $row in
            @HEAD@) print_head "" "Soundloom: write sheet music as text and hear it play" "Type notes in your browser and see them engraved, checked and played at once. Save sheet music, WAV, MIDI or MusicXML. Free, and nothing is uploaded." "" ;;
            @PRELUDE@) print_fields prelude "$tune" ;;
            @LINES@) print_fields lines "$tune" ;;
            @BANDS@) printf '<div class="band" data-index="0"></div><div class="band" data-index="1"></div>\n' ;;
            @SHAPES@) cat "$work/shapes" ;;
            @SCORE@) cat "$work/score" ;;
            @SIGNS@) print_signs ;;
            @CHECK@) (cd examples/staff && ../../build/soundloom check lantern-draft.staff 2>/dev/null || true) | sed -n '1,3p' ;;
            @SUGGEST@*)
                (cd examples/staff && ../../build/soundloom suggest lantern-draft.staff 1) | head -4
                printf '%s\n' "${row#@SUGGEST@}"
                ;;
            @BELLS@) cat site/bells.loom ;;
            @RENDER@) print_steps ;;
            @LEVELS@*)
                (cd "$work" && ../soundloom levels bells.wav)
                printf '%s\n' "${row#@LEVELS@}"
                ;;
            *@WASM@*) printf '%s\n' "$row" | sed "s/@WASM@/$(print_kilobytes build/soundloom.wasm)/" ;;
            *@ARRANGER@*) printf '%s\n' "$row" | sed "s/@ARRANGER@/$(print_megabytes "$out/arranger/index.html")/" ;;
            *) printf '%s\n' "$row" ;;
        esac
    done < site/index.html
}

fill_page > "$work/index.html"
mv "$work/index.html" "$out/index.html"
rm -rf "$work"

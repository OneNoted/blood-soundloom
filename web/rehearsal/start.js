const library = new Map(all(document, ".example").map(node => [node.dataset.name, node.textContent.trimStart()]))
const project = new TextDecoder().decode(unpacked($("project").textContent))
const named = $("paper").querySelector("h1").textContent
if (project) library.set(named, project)
const link = new URLSearchParams(location.hash.slice(1))

function linked() {
  if (library.has(link.get("example"))) return link.get("example")
  if (!link.has("score")) return null
  const name = link.get("name") || "Shared score"
  try {
    const bytes = unpacked(link.get("score").replaceAll("-", "+").replaceAll("_", "/"))
    library.set(name, new TextDecoder("utf-8", {fatal: true}).decode(bytes))
    return name
  } catch { return null }
}

const initial = linked() ?? (project ? named : library.keys().next().value)
$("library").replaceChildren(...Array.from(library.keys(), name => new Option(name, name)))
$("library").value = initial
$("library").onchange = () => {
  const name = $("library").value
  if (!accept(library.get(name), name)) $("library").value = title
}
editorVisible(!isPlayer)
accept(library.get(initial), initial)
if (document.body.dataset.part) {
  $("visible").value = document.body.dataset.part
  check(true)
}
if (isPlayer) editorVisible(false)

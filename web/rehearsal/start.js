const library = new Map(all(document, ".example").map(node => [node.dataset.name, node.textContent.trimStart()]))
const project = new TextDecoder().decode(unpacked($("project").textContent))
if (project) library.set(document.title, project)
const initial = project ? document.title : library.keys().next().value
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

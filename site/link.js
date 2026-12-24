export function packed(text) {
  const bytes = Array.from(new TextEncoder().encode(text), byte => String.fromCharCode(byte))
  return btoa(bytes.join("")).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "")
}

export function unpacked(text) {
  try {
    const bytes = Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0))
    return new TextDecoder("utf-8", {fatal: true}).decode(bytes)
  } catch { return null }
}

export const sent = () => {
  const link = new URLSearchParams(location.hash.slice(1))
  return link.has("score") ? {name: link.get("name") ?? "", text: unpacked(link.get("score"))} : null
}

export const address = (name, text) => `#name=${encodeURIComponent(name)}&score=${packed(text)}`

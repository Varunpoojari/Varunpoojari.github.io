// Builds elements from data. Text always goes in as text, never as HTML.
export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, val] of Object.entries(props)) {
    if (val == null || val === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), val);
    else if (k === 'class') n.className = val;
    else n.setAttribute(k, val === true ? '' : val);
  }
  n.append(...kids.flat().filter((x) => x != null && x !== false));
  return n;
}
export async function copy(text, field) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  if (field) { field.focus(); field.select(); }
  return false;
}

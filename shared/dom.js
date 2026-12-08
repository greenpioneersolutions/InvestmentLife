// Update an element so its children match new HTML, reusing the elements that are already there.
// Unlike innerHTML, this keeps open <details>, scroll positions (like the filter chips), focus and
// running animations, so screens that redraw several times a second don't flash or reset.
export function morph(el, html) {
  if (!el) return;
  const t = document.createElement('template');
  t.innerHTML = html;
  syncChildren(el, t.content);
}

function syncChildren(from, to) {
  const a = [...from.childNodes], b = [...to.childNodes];
  b.forEach((n, i) => {
    const o = a[i];
    if (!o) from.appendChild(n);
    else if (o.nodeType === n.nodeType && o.nodeName === n.nodeName) syncNode(o, n);
    else from.replaceChild(n, o);
  });
  for (let i = b.length; i < a.length; i++) a[i].remove();
}

function syncNode(o, n) {
  if (o.nodeType !== 1) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return }
  // A <details> keeps whatever open/closed state the reader gave it.
  const keep = name => name === 'open' && o.tagName === 'DETAILS';
  for (const { name } of [...o.attributes]) if (!n.hasAttribute(name) && !keep(name)) o.removeAttribute(name);
  for (const { name, value } of [...n.attributes]) {
    const old = o.getAttribute(name);
    if (old === value || keep(name)) continue;
    // A running animation keeps its own clock. Changing its delay would make it jump.
    if (name === 'style' && old && old.includes('animation-delay') && value.includes('animation-delay')) continue;
    o.setAttribute(name, value);
  }
  syncChildren(o, n);
  if (o.tagName === 'SELECT' && document.activeElement !== o) {
    // Follow the HTML only when it marks a choice; otherwise keep what the person picked.
    const s = [...o.options].find(x => x.hasAttribute('selected'));
    if (s) o.value = s.value;
  }
}

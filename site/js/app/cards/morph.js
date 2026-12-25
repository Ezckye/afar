// Changes a piece of the page into another, touching only what differs. The rest stays as it is, so nothing blinks, pictures don't
// load again, and whatever is under the mouse or has the keyboard keeps it.
export function morph(root, html) {
  const fresh = document.createElement('template');
  fresh.innerHTML = html;
  match(root, fresh.content);
}
function match(old, fresh) {
  const have = [...old.childNodes],
    want = [...fresh.childNodes];
  want.forEach((b, i) => {
    const a = have[i];
    if (!a) old.append(b);
    else if (a.nodeName !== b.nodeName) a.replaceWith(b);
    else if (a.nodeType === Node.TEXT_NODE) {
      if (a.data !== b.data) a.data = b.data;
    } else if (a.nodeType === Node.ELEMENT_NODE) {
      attributes(a, b);
      match(a, b);
    }
  });
  for (const a of have.slice(want.length)) a.remove();
}
function attributes(a, b) {
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  if (a.type === 'checkbox' || a.type === 'radio') a.checked = b.checked; // what is ticked can drift from what the page says
  if (a.type === 'range' && a !== document.activeElement) a.value = b.value; // and so can a slider
}

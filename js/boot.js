/* Boot: insert HTML partials, then import the app. */

const PARTIAL_PATTERN = /^partials\/[a-z0-9/_-]+\.html$/i;
const partialCache = new Map();

async function resolvePartial(relPath) {
  if (!PARTIAL_PATTERN.test(relPath)) throw new Error(`Invalid partial path: ${relPath}`);

  const response = await fetch(new URL(`../${relPath}`, import.meta.url));
  if (!response.ok) throw new Error(`Could not load ${relPath} (${response.status})`);

  const html = await response.text();
  const doc = new DOMParser().parseFromString(html, 'text/html');

  const nestedSlots = Array.from(doc.querySelectorAll('template[data-include]'));
  for (const slot of nestedSlots) {
    const fragment = await loadPartial(slot.dataset.include);
    slot.replaceWith(fragment);
  }

  const template = document.createElement('template');
  template.content.append(...doc.body.childNodes);
  return template.content;
}

async function loadPartial(relPath) {
  if (!partialCache.has(relPath)) partialCache.set(relPath, resolvePartial(relPath));
  return (await partialCache.get(relPath)).cloneNode(true);
}

async function boot() {
  try {
    const slots = Array.from(document.querySelectorAll('template[data-include]'));
    for (const slot of slots) {
      const fragment = await loadPartial(slot.dataset.include);
      slot.replaceWith(fragment);
    }
    await import('./main.js');
  } catch (error) {
    console.error(error);
    const box = document.getElementById('bootError');
    if (box) {
      box.hidden = false;
      box.textContent = 'LocalKit could not load. Serve this folder over HTTP(S) and reload the page.';
    }
  }
}

boot();

/* Boot: insert HTML partials, apply the requested view, then import the app. */

const PARTIAL_PATTERN = /^partials\/[a-z0-9/_-]+\.html$/i;
const partialCache = new Map();

/* One transient network error should not break the boot. */
async function fetchPartial(relPath) {
  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(new URL(`../${relPath}`, import.meta.url));
      if (response.ok) return response;
      lastError = new Error(`Could not load ${relPath} (${response.status})`);
      if (response.status < 500) break;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 140));
  }
  throw lastError;
}

async function resolvePartial(relPath) {
  if (!PARTIAL_PATTERN.test(relPath)) throw new Error(`Invalid partial path: ${relPath}`);

  const response = await fetchPartial(relPath);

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

/* A real load failure shows one dismissible card inside the workspace. */
function showLoadError(error) {
  if (document.querySelector('.boot-error-card')) return;
  const host = document.getElementById('workspace') || document.body;

  const card = document.createElement('div');
  card.className = 'boot-error-card';
  card.setAttribute('role', 'alert');

  const copy = document.createElement('div');
  copy.className = 'boot-error-copy';
  const title = document.createElement('strong');
  title.textContent = 'LocalKit could not load a file.';
  const detail = document.createElement('p');
  detail.textContent = 'Check your connection and reload the page.';
  const reason = document.createElement('p');
  reason.className = 'boot-error-reason';
  reason.textContent = error instanceof Error ? error.message : String(error || 'Unknown error');
  copy.append(title, detail, reason);

  const dismiss = document.createElement('button');
  dismiss.type = 'button';
  dismiss.className = 'btn btn--small btn--soft';
  dismiss.textContent = 'Dismiss';
  dismiss.addEventListener('click', () => card.remove());

  card.append(copy, dismiss);
  host.prepend(card);
}

async function boot() {
  try {
    /* Load partials with a small worker pool: fast, but gentle on simple local servers. */
    const slots = Array.from(document.querySelectorAll('template[data-include]'));
    const queue = slots.slice();
    const workers = Array.from({ length: Math.min(4, queue.length) }, async () => {
      while (queue.length) {
        const slot = queue.shift();
        const fragment = await loadPartial(slot.dataset.include);
        slot.replaceWith(fragment);
      }
    });
    await Promise.all(workers);

    /* Show the requested view before the app module runs, so the first paint is clean. */
    const { prepareInitialView } = await import('./ui/prepaint.js');
    prepareInitialView();

    await import('./main.js');
  } catch (error) {
    console.error(error);
    showLoadError(error);
  }
}

boot();

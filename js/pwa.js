/* Service worker registration and the browser install prompt. */

import { state } from './state.js';
import { updateSettingsUI } from './features/settings.js';

async function promptInstall() {
  if (!state.installPrompt) return;
  const prompt = state.installPrompt;
  state.installPrompt = null;
  try {
    prompt.prompt();
    await prompt.userChoice;
  } catch (error) {
    /* The browser may dismiss the prompt without a choice. */
  }
  updateSettingsUI();
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(window.location.protocol)) return;
  const start = () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* Offline caching is unavailable, but the local tools still work. */
    });
  };
  /* Partials load asynchronously, so window load may already have fired. */
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}

export { promptInstall, registerServiceWorker };

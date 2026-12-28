(() => {
  'use strict';

  const MAX_BYTES = 40 * 1024 * 1024;
  const MAX_FILES = 40;
  const HOLD_MS = 650;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const FORMAT_ORDER = ['image/webp', 'image/png', 'image/jpeg'];
  const FORMATS = {
    'image/webp': {
      label: 'WebP',
      ext: 'webp',
      badge: 'Small & sharp',
      help: 'Small files with good quality. Keeps transparent areas.'
    },
    'image/png': {
      label: 'PNG',
      ext: 'png',
      badge: 'Lossless',
      help: 'Keeps every pixel. Best for screenshots, graphics, and logo files.'
    },
    'image/jpeg': {
      label: 'JPG',
      ext: 'jpg',
      badge: 'Most compatible',
      help: 'Opens almost anywhere. Transparent areas become white.'
    }
  };

  const THEME_ORDER = ['dark', 'light', 'amoled'];
  const THEME_COLORS = {
    dark: '#0B0B0B',
    light: '#D9D9D9',
    amoled: '#000000'
  };

  const MIME_LABELS = {
    'image/png': 'PNG',
    'image/jpeg': 'JPG',
    'image/webp': 'WebP',
    'image/gif': 'GIF',
    'image/bmp': 'BMP',
    'image/avif': 'AVIF'
  };

  const EXT_LABELS = {
    png: 'PNG',
    jpg: 'JPG',
    jpeg: 'JPG',
    webp: 'WebP',
    gif: 'GIF',
    bmp: 'BMP',
    avif: 'AVIF'
  };

  const SUPPORTED_MIME = new Set(Object.keys(MIME_LABELS));
  const SUPPORTED_EXT = new Set(Object.keys(EXT_LABELS));

  const $ = (id) => document.getElementById(id);

  const dom = {
    html: document.documentElement,
    metaThemeColor: $('metaThemeColor'),
    dropzone: $('dropzone'),
    dropTitle: $('dropTitle'),
    dropSub: $('dropSub'),
    fileInput: $('fileInput'),
    formatGroup: $('formatGroup'),
    formatBadge: $('formatBadge'),
    formatHelp: $('formatHelp'),
    qualityField: $('qualityField'),
    quality: $('quality'),
    qualityValue: $('qualityValue'),
    qualityHelp: $('qualityHelp'),
    queue: $('queue'),
    queueCount: $('queueCount'),
    navQueueCount: $('navQueueCount'),
    queueList: $('queueList'),
    emptyState: $('emptyState'),
    notice: $('notice'),
    clearBtn: $('clearBtn'),
    clearLabel: $('clearLabel'),
    convertBtn: $('convertBtn'),
    convertLabel: $('convertLabel'),
    convertIconUse: $('convertIconUse'),
    actionNote: $('actionNote'),
    themeGroup: $('themeGroup'),
    toast: $('toast'),
    navLinks: Array.from(document.querySelectorAll('.nav-item')),
    formatButtons: Array.from(document.querySelectorAll('button[data-format]')),
    themeButtons: Array.from(document.querySelectorAll('button[data-theme]')),
    sections: [$('converter'), $('queue')]
  };

  const state = {
    jobs: new Map(),
    order: [],
    format: 'image/webp',
    quality: 90,
    converting: false,
    run: null,
    nextId: 1
  };

  let noticeTimer = null;
  let toastTimer = null;
  let holding = false;
  let holdTimer = null;

  /* ---------- Helpers ---------- */

  function icon(name, size = 16) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', `#icon-${name}`);
    svg.appendChild(use);
    return svg;
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) {
      const value = bytes / 1024;
      return `${value < 10 ? value.toFixed(1) : Math.round(value)} KB`;
    }
    const value = bytes / (1024 * 1024);
    return `${value < 10 ? value.toFixed(2) : value.toFixed(1)} MB`;
  }

  function splitName(name) {
    const value = name || '';
    const index = value.lastIndexOf('.');
    if (index <= 0) return { base: value || 'image', ext: '' };
    return { base: value.slice(0, index) || 'image', ext: value.slice(index + 1).toLowerCase() };
  }

  function replaceExtension(name, ext) {
    return `${splitName(name).base}.${ext}`;
  }

  function sourceLabel(file) {
    const type = (file.type || '').toLowerCase();
    if (MIME_LABELS[type]) return MIME_LABELS[type];
    const ext = splitName(file.name || '').ext;
    return EXT_LABELS[ext] || 'Image';
  }

  function isSupportedImage(file) {
    const type = (file.type || '').toLowerCase();
    const ext = splitName(file.name || '').ext;
    return SUPPORTED_MIME.has(type) || SUPPORTED_EXT.has(ext);
  }

  function plural(count, singular, pluralForm) {
    return `${count} ${count === 1 ? singular : pluralForm}`;
  }

  function yieldToBrowser() {
    return new Promise((resolve) => window.setTimeout(resolve, 0));
  }

  function showToast(text) {
    dom.toast.textContent = text;
    dom.toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      dom.toast.classList.remove('is-visible');
    }, 2800);
  }

  function showNotice(text) {
    dom.notice.textContent = text;
    dom.notice.hidden = !text;
    window.clearTimeout(noticeTimer);
    if (text) {
      noticeTimer = window.setTimeout(() => {
        dom.notice.hidden = true;
        dom.notice.textContent = '';
      }, 9000);
    }
  }

  function clearNotice() {
    window.clearTimeout(noticeTimer);
    noticeTimer = null;
    dom.notice.hidden = true;
    dom.notice.textContent = '';
  }

  /* ---------- Controls ---------- */

  function syncControls() {
    const format = FORMATS[state.format];
    const formatIndex = FORMAT_ORDER.indexOf(state.format);
    const isPng = state.format === 'image/png';

    dom.formatGroup.style.setProperty('--seg-index', String(formatIndex));
    dom.formatButtons.forEach((button) => {
      const active = button.dataset.format === state.format;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-checked', String(active));
      button.tabIndex = active ? 0 : -1;
      button.disabled = state.converting;
    });

    dom.formatBadge.textContent = format.badge;
    dom.formatHelp.textContent = format.help;

    dom.quality.disabled = state.converting || isPng;
    dom.qualityField.classList.toggle('is-disabled', isPng);
    dom.qualityValue.textContent = isPng ? 'Lossless' : `${state.quality}%`;
    dom.quality.style.setProperty(
      '--range-progress',
      isPng ? '100%' : `${((state.quality - 40) / 60) * 100}%`
    );

    if (isPng) {
      dom.quality.setAttribute('aria-valuetext', 'Lossless');
      dom.qualityHelp.textContent = 'PNG is lossless, so the quality slider is off. Every pixel is kept.';
    } else {
      dom.quality.removeAttribute('aria-valuetext');
      dom.qualityHelp.textContent = 'Lower values make smaller files. Higher values keep more detail.';
    }

    dom.dropzone.disabled = state.converting;
    dom.dropTitle.textContent = state.converting ? 'Converting images…' : 'Drop images here';
    dom.dropSub.textContent = state.converting
      ? 'Settings are locked until this batch finishes.'
      : 'or pick them from your device. Nothing is uploaded.';
    dom.clearBtn.disabled = state.converting || state.order.length === 0;
  }

  function setFormat(format) {
    if (state.converting || !FORMATS[format] || state.format === format) return;
    state.format = format;
    invalidateOutputs();
    render();
  }

  function invalidateOutputs() {
    for (const job of state.jobs.values()) {
      if (job.output) {
        URL.revokeObjectURL(job.output.url);
        job.output = null;
      }
      if (job.status === 'done' || job.status === 'error') {
        job.status = 'queued';
        job.error = null;
      }
    }
  }

  function setTheme(theme, persist = true) {
    const next = THEME_ORDER.includes(theme) ? theme : 'dark';
    dom.html.classList.add('theme-switching');
    dom.html.dataset.theme = next;

    dom.themeGroup.style.setProperty('--seg-index', String(THEME_ORDER.indexOf(next)));
    dom.themeButtons.forEach((button) => {
      const active = button.dataset.theme === next;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    dom.metaThemeColor.setAttribute('content', THEME_COLORS[next]);

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => dom.html.classList.remove('theme-switching'));
    });

    if (persist) {
      try {
        localStorage.setItem('localkit-theme', next);
      } catch (error) {
        /* Theme still applies for this tab when storage is blocked. */
      }
    }
  }

  function setActiveNav(id) {
    dom.navLinks.forEach((link) => {
      const active = link.dataset.nav === id;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }

  /* ---------- Queue rendering ---------- */

  function buildCard(job) {
    const card = document.createElement('article');
    card.className = 'file-card';
    card.dataset.id = String(job.id);

    const hasDownload = job.status === 'done' && Boolean(job.output);
    if (hasDownload) card.classList.add('has-download');

    const thumb = document.createElement('img');
    thumb.className = 'file-thumb';
    thumb.src = job.thumbUrl;
    thumb.alt = '';
    thumb.draggable = false;
    thumb.addEventListener('error', () => {
      if (!thumb.isConnected) return;
      const fallback = document.createElement('span');
      fallback.className = 'file-thumb file-thumb--fallback';
      fallback.setAttribute('aria-hidden', 'true');
      fallback.append(icon('image', 22));
      thumb.replaceWith(fallback);
    }, { once: true });

    const main = document.createElement('div');
    main.className = 'file-main';

    const titleRow = document.createElement('div');
    titleRow.className = 'file-title-row';

    const name = document.createElement('p');
    name.className = 'file-name';
    name.textContent = job.file.name;
    name.title = job.file.name;

    const pill = document.createElement('span');
    pill.className = `status-pill status--${job.status}`;
    if (job.status === 'queued') {
      pill.textContent = 'Queued';
    } else if (job.status === 'converting') {
      pill.textContent = 'Converting';
    } else if (job.status === 'done') {
      pill.append(icon('check', 12), document.createTextNode('Done'));
    } else {
      pill.append(icon('alert', 12), document.createTextNode('Failed'));
    }

    titleRow.append(name, pill);

    const meta = document.createElement('p');
    meta.className = 'file-meta';
    const source = `${sourceLabel(job.file)} · ${formatBytes(job.file.size)}`;

    if (job.status === 'done' && job.output) {
      const outLabel = FORMATS[job.output.format].label;
      const diff = Math.round((1 - job.output.blob.size / job.file.size) * 100);
      const sizeNote = diff >= 1
        ? `${diff}% smaller`
        : diff <= -1
          ? `${Math.abs(diff)}% larger`
          : 'same size';
      meta.textContent = `${source} → ${outLabel} · ${formatBytes(job.output.blob.size)} · ${sizeNote}`;
    } else if (job.status === 'error') {
      meta.textContent = `${source} — ${job.error || 'Could not convert this file.'}`;
    } else if (job.status === 'converting') {
      meta.textContent = `${source} → ${FORMATS[state.format].label} · working…`;
    } else {
      meta.textContent = `${source} → ${FORMATS[state.format].label}`;
    }

    main.append(titleRow, meta);

    const actions = document.createElement('div');
    actions.className = 'file-actions';

    if (hasDownload) {
      const link = document.createElement('a');
      link.className = 'btn btn--small btn--primary file-download';
      link.href = job.output.url;
      link.download = job.output.name;
      link.title = `Download ${job.output.name}`;
      link.append(icon('download', 15), document.createTextNode('Download'));
      actions.append(link);
    }

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'icon-btn';
    remove.dataset.remove = String(job.id);
    remove.disabled = state.converting;
    remove.title = 'Remove from queue';
    remove.setAttribute('aria-label', `Remove ${job.file.name} from queue`);
    remove.append(icon('x', 17));
    actions.append(remove);

    card.append(thumb, main, actions);
    return card;
  }

  function updateQueue() {
    const jobs = state.order.map((id) => state.jobs.get(id));
    const count = jobs.length;
    const doneCount = jobs.filter((job) => job.status === 'done').length;
    const errorCount = jobs.filter((job) => job.status === 'error').length;
    const pendingCount = jobs.filter((job) => job.status === 'queued' || job.status === 'error').length;

    dom.queueCount.textContent = String(count);
    dom.navQueueCount.textContent = String(count);
    dom.navQueueCount.setAttribute('aria-label', `${plural(count, 'file', 'files')} in queue`);

    const fragment = document.createDocumentFragment();
    jobs.forEach((job) => fragment.appendChild(buildCard(job)));
    dom.queueList.replaceChildren(fragment);

    dom.emptyState.hidden = count > 0;
    dom.clearBtn.hidden = count === 0;

    const button = dom.convertBtn;
    button.setAttribute('aria-busy', 'false');
    button.setAttribute('aria-disabled', 'false');
    button.style.setProperty('--progress', '0%');
    button.classList.remove('is-converting', 'is-done');
    dom.convertIconUse.setAttribute('href', '#icon-arrow-right');

    if (state.converting && state.run) {
      const current = Math.min(state.run.finished + 1, state.run.total);
      button.disabled = false;
      button.setAttribute('aria-disabled', 'true');
      button.setAttribute('aria-busy', 'true');
      button.classList.add('is-converting');
      button.style.setProperty('--progress', `${(state.run.finished / state.run.total) * 100}%`);
      dom.convertLabel.textContent = `Converting ${current} of ${state.run.total}`;
      dom.actionNote.textContent = `Working on file ${current} of ${state.run.total}. Keep this tab open.`;
      return;
    }

    if (count === 0) {
      button.disabled = true;
      dom.convertLabel.textContent = 'Convert images';
      dom.actionNote.textContent = 'Add images to get started.';
      return;
    }

    if (pendingCount === 0) {
      button.disabled = true;
      button.classList.add('is-done');
      dom.convertIconUse.setAttribute('href', '#icon-check');
      dom.convertLabel.textContent = `All ${count} converted`;
      dom.actionNote.textContent = 'Done. Download each file before you close this tab.';
      return;
    }

    button.disabled = false;

    if (errorCount > 0 && pendingCount === errorCount) {
      dom.convertLabel.textContent = `Retry ${plural(errorCount, 'failed file', 'failed files')}`;
      dom.actionNote.textContent = doneCount === 0
        ? 'Could not convert the files in the queue. Try another format or remove them.'
        : `${doneCount} converted, ${errorCount} failed. Download finished files or retry the rest.`;
      return;
    }

    dom.convertLabel.textContent = `Convert ${plural(pendingCount, 'image', 'images')}`;

    if (doneCount > 0) {
      dom.actionNote.textContent = `${doneCount} already converted. ${pendingCount} waiting to convert.`;
    } else {
      dom.actionNote.textContent = `${plural(count, 'image', 'images')} in queue. Press Convert when you are ready.`;
    }
  }

  function render() {
    updateQueue();
    syncControls();
  }

  /* ---------- Adding and removing files ---------- */

  function addFiles(fileList) {
    if (state.converting) return;

    const files = Array.from(fileList || []);
    if (!files.length) return;

    clearNotice();

    let added = 0;
    let unsupported = 0;
    let oversized = 0;
    let overLimit = 0;

    for (const file of files) {
      if (state.order.length + added >= MAX_FILES) {
        overLimit += 1;
        continue;
      }
      if (!isSupportedImage(file)) {
        unsupported += 1;
        continue;
      }
      if (file.size > MAX_BYTES) {
        oversized += 1;
        continue;
      }

      const id = state.nextId++;
      const job = {
        id,
        file,
        thumbUrl: URL.createObjectURL(file),
        status: 'queued',
        error: null,
        output: null
      };
      state.jobs.set(id, job);
      state.order.push(id);
      added += 1;
    }

    const messages = [];
    if (unsupported > 0) {
      messages.push(`${plural(unsupported, 'file was', 'files were')} skipped. Use PNG, JPG, WebP, GIF, BMP, or AVIF images.`);
    }
    if (oversized > 0) {
      messages.push(`${plural(oversized, 'file was', 'files were')} skipped. Each image must be 40 MB or smaller.`);
    }
    if (overLimit > 0) {
      messages.push(`${plural(overLimit, 'file was', 'files were')} skipped. The queue holds up to ${MAX_FILES} images at a time.`);
    }
    if (messages.length) showNotice(messages.join(' '));

    if (added > 0) {
      render();
      showToast(`${plural(added, 'image', 'images')} added to the queue.`);
    } else if (messages.length) {
      showToast('No images were added.');
    }
  }

  function releaseJob(job) {
    URL.revokeObjectURL(job.thumbUrl);
    if (job.output) URL.revokeObjectURL(job.output.url);
  }

  function removeJob(id) {
    if (state.converting) return;
    const job = state.jobs.get(id);
    if (!job) return;
    releaseJob(job);
    state.jobs.delete(id);
    state.order = state.order.filter((item) => item !== id);
    render();
  }

  function clearQueue() {
    if (state.converting || state.order.length === 0) return;
    resetHold();
    for (const job of state.jobs.values()) releaseJob(job);
    state.jobs.clear();
    state.order = [];
    clearNotice();
    render();
    showToast('Queue cleared. Your original files are untouched.');
  }

  /* ---------- Conversion ---------- */

  async function decodeImage(file) {
    if (typeof createImageBitmap === 'function') {
      try {
        return await createImageBitmap(file);
      } catch (error) {
        /* Fall back to an image element for formats this browser can show but not bitmap-decode. */
      }
    }

    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('decode'));
      };
      image.src = url;
    });
  }

  async function convertImage(file, format, quality) {
    const meta = FORMATS[format];
    let decoded = null;
    let canvas = null;

    try {
      decoded = await decodeImage(file);
      const width = decoded.width || decoded.naturalWidth;
      const height = decoded.height || decoded.naturalHeight;
      if (!width || !height) throw new Error('empty');

      canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const context = canvas.getContext('2d');
      if (!context) throw new Error('context');

      if (format === 'image/jpeg') {
        context.fillStyle = '#FFFFFF';
        context.fillRect(0, 0, width, height);
      }

      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(decoded, 0, 0, width, height);

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) resolve(result);
            else reject(new Error('encode'));
          },
          format,
          format === 'image/png' ? undefined : quality
        );
      });

      if (blob.type && blob.type !== format) throw new Error('format');

      return {
        blob,
        format,
        name: replaceExtension(file.name || 'image', meta.ext)
      };
    } finally {
      if (decoded && typeof decoded.close === 'function') decoded.close();
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    }
  }

  function describeError(error, format) {
    if (error && error.message === 'format') {
      return `This browser could not save ${FORMATS[format].label} files. Try PNG or JPG.`;
    }
    return 'Could not read this image. It may be damaged or use an unsupported variant.';
  }

  async function convertAll() {
    if (state.converting) return;

    const targets = state.order
      .map((id) => state.jobs.get(id))
      .filter((job) => job && (job.status === 'queued' || job.status === 'error'));

    if (!targets.length) return;

    for (const job of targets) {
      if (job.status === 'error') {
        job.status = 'queued';
        job.error = null;
      }
    }

    state.converting = true;
    state.run = { total: targets.length, finished: 0 };
    render();
    await yieldToBrowser();

    for (const job of targets) {
      job.status = 'converting';
      job.error = null;
      render();
      await yieldToBrowser();

      try {
        const output = await convertImage(job.file, state.format, state.quality / 100);
        output.url = URL.createObjectURL(output.blob);
        job.output = output;
        job.status = 'done';
      } catch (error) {
        job.status = 'error';
        job.error = describeError(error, state.format);
      }

      state.run.finished += 1;

      if (state.run.finished < state.run.total) {
        render();
        await yieldToBrowser();
      }
    }

    state.converting = false;
    state.run = null;
    render();

    const jobs = state.order.map((id) => state.jobs.get(id));
    const doneCount = jobs.filter((job) => job.status === 'done').length;
    const errorCount = jobs.filter((job) => job.status === 'error').length;

    if (errorCount === 0) {
      showToast(`${plural(doneCount, 'image', 'images')} converted.`);
    } else if (doneCount > 0) {
      showToast(`${doneCount} converted, ${errorCount} failed.`);
    } else {
      showToast('No files were converted. Check the notes in the queue.');
    }
  }

  /* ---------- Hold to confirm (destructive queue clear only) ---------- */

  function resetHold() {
    holding = false;
    if (holdTimer) {
      window.clearTimeout(holdTimer);
      holdTimer = null;
    }
    dom.clearBtn.classList.remove('is-holding');
    dom.clearLabel.textContent = 'Hold to clear';
  }

  function startHold(event) {
    if (state.converting || state.order.length === 0 || holding) return;
    if (event.type === 'pointerdown' && event.button !== 0) return;

    holding = true;
    dom.clearBtn.classList.add('is-holding');
    dom.clearLabel.textContent = 'Keep holding…';

    holdTimer = window.setTimeout(() => {
      holdTimer = null;
      if (!holding) return;
      holding = false;
      dom.clearBtn.classList.remove('is-holding');
      dom.clearLabel.textContent = 'Hold to clear';
      clearQueue();
    }, HOLD_MS);
  }

  function cancelHold() {
    if (!holding) return;
    resetHold();
  }

  /* ---------- Events ---------- */

  dom.dropzone.addEventListener('click', () => {
    if (state.converting) return;
    dom.fileInput.click();
  });

  dom.fileInput.addEventListener('change', () => {
    addFiles(dom.fileInput.files);
    dom.fileInput.value = '';
  });

  ['dragenter', 'dragover'].forEach((type) => {
    dom.dropzone.addEventListener(type, (event) => {
      event.preventDefault();
      if (state.converting) return;
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      dom.dropzone.classList.add('is-dragover');
    });
  });

  dom.dropzone.addEventListener('dragleave', (event) => {
    if (!dom.dropzone.contains(event.relatedTarget)) {
      dom.dropzone.classList.remove('is-dragover');
    }
  });

  dom.dropzone.addEventListener('drop', (event) => {
    event.preventDefault();
    dom.dropzone.classList.remove('is-dragover');
    if (state.converting) return;
    if (event.dataTransfer && event.dataTransfer.files) {
      addFiles(event.dataTransfer.files);
    }
  });

  window.addEventListener('dragover', (event) => event.preventDefault());
  window.addEventListener('drop', (event) => event.preventDefault());

  dom.formatGroup.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-format]');
    if (button) setFormat(button.dataset.format);
  });

  dom.formatGroup.addEventListener('keydown', (event) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
    if (!keys.includes(event.key) || state.converting) return;
    event.preventDefault();

    let index = FORMAT_ORDER.indexOf(state.format);
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      index = (index - 1 + FORMAT_ORDER.length) % FORMAT_ORDER.length;
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      index = (index + 1) % FORMAT_ORDER.length;
    } else if (event.key === 'Home') {
      index = 0;
    } else if (event.key === 'End') {
      index = FORMAT_ORDER.length - 1;
    }

    const nextFormat = FORMAT_ORDER[index];
    setFormat(nextFormat);
    const activeButton = dom.formatButtons.find((button) => button.dataset.format === nextFormat);
    if (activeButton) activeButton.focus();
  });

  dom.quality.addEventListener('input', () => {
    if (state.converting || state.format === 'image/png') return;
    const next = Number(dom.quality.value);
    if (!Number.isFinite(next) || next === state.quality) return;
    state.quality = next;
    invalidateOutputs();
    render();
  });

  dom.queueList.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-remove]');
    if (button) removeJob(Number(button.dataset.remove));
  });

  dom.convertBtn.addEventListener('click', () => {
    convertAll();
  });

  dom.clearBtn.addEventListener('click', (event) => {
    event.preventDefault();
  });

  dom.clearBtn.addEventListener('pointerdown', startHold);
  dom.clearBtn.addEventListener('pointerup', cancelHold);
  dom.clearBtn.addEventListener('pointercancel', cancelHold);
  dom.clearBtn.addEventListener('pointerleave', cancelHold);
  dom.clearBtn.addEventListener('blur', cancelHold);

  dom.clearBtn.addEventListener('keydown', (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (event.repeat) return;
    startHold(event);
  });

  dom.clearBtn.addEventListener('keyup', (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    cancelHold();
  });

  dom.themeButtons.forEach((button) => {
    button.addEventListener('click', () => setTheme(button.dataset.theme));
  });

  dom.navLinks.forEach((link) => {
    link.addEventListener('click', () => setActiveNav(link.dataset.nav));
  });

  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveNav(entry.target.id);
        });
      },
      { rootMargin: '-35% 0px -55% 0px', threshold: 0 }
    );
    dom.sections.forEach((section) => {
      if (section) spy.observe(section);
    });
  }

  /* ---------- Init ---------- */

  setTheme(dom.html.dataset.theme || 'dark', false);
  setActiveNav('converter');
  render();
})();

/* Browser media fallback: read basic metadata and capture video thumbnails. */

function waitFor(target, eventName, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error('timeout'));
    }, timeoutMs);
    const onEvent = () => { cleanup(); resolve(); };
    const onError = () => { cleanup(); reject(new Error('media-error')); };
    function cleanup() {
      window.clearTimeout(timer);
      target.removeEventListener(eventName, onEvent);
      target.removeEventListener('error', onError);
    }
    target.addEventListener(eventName, onEvent, { once: true });
    target.addEventListener('error', onError, { once: true });
  });
}

export async function browserProbe(file, guessVideo) {
  const url = URL.createObjectURL(file);
  const tag = guessVideo ? 'video' : 'audio';
  const el = document.createElement(tag);
  el.preload = 'metadata';
  el.muted = true;
  try {
    el.src = url;
    await waitFor(el, 'loadedmetadata', 7000);
    const duration = Number.isFinite(el.duration) ? el.duration : null;
    const width = tag === 'video' ? (el.videoWidth || null) : null;
    const height = tag === 'video' ? (el.videoHeight || null) : null;
    return {
      duration,
      width,
      height,
      hasVideo: tag === 'video' && Boolean(width && height),
      hasAudio: tag === 'audio' ? true : undefined,
      forceVideo: tag === 'video',
      source: 'browser'
    };
  } catch (error) {
    return null;
  } finally {
    el.removeAttribute('src');
    try { el.load(); } catch (error) { /* Ignore. */ }
    URL.revokeObjectURL(url);
  }
}

export async function captureVideoThumb(file) {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;
  try {
    video.src = url;
    await waitFor(video, 'loadedmetadata', 8000);
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const target = duration > 0 ? Math.min(1, Math.max(0.1, duration * 0.12)) : 0;
    try {
      video.currentTime = target;
      await waitFor(video, 'seeked', 5000);
    } catch (error) {
      /* Some files show a frame without seeking. Try loadeddata instead. */
      if (video.readyState < 2) await waitFor(video, 'loadeddata', 5000);
    }
    if (!video.videoWidth || !video.videoHeight) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 108;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#0B0B0B';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const scale = Math.max(canvas.width / video.videoWidth, canvas.height / video.videoHeight);
    const drawW = video.videoWidth * scale;
    const drawH = video.videoHeight * scale;
    ctx.drawImage(video, (canvas.width - drawW) / 2, (canvas.height - drawH) / 2, drawW, drawH);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.72));
    return blob ? URL.createObjectURL(blob) : null;
  } catch (error) {
    return null;
  } finally {
    video.removeAttribute('src');
    try { video.load(); } catch (error) { /* Ignore. */ }
    URL.revokeObjectURL(url);
  }
}

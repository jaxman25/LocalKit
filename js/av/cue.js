/* Parse CUE sheets into track time ranges for FLAC/WAV splitting. */

function cleanValue(value) {
  let text = (value || '').trim();
  if (text.startsWith('"') && text.endsWith('"') && text.length >= 2) text = text.slice(1, -1);
  return text.trim();
}

export function cueTimeToSeconds(value) {
  const match = /^(\d+):(\d{1,2}):(\d{1,2})(?:\.(\d+))?$/.exec(String(value || '').trim());
  if (!match) return null;
  const minutes = Number(match[1]);
  const seconds = Number(match[2]);
  const frames = Number(match[3]);
  if (seconds > 59 || frames > 74) return null;
  return minutes * 60 + seconds + frames / 75;
}

export function parseCue(text) {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/);
  let file = null;
  let album = '';
  let performer = '';
  const rawTracks = [];
  let current = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || /^REM\b/i.test(line)) continue;

    let match = /^FILE\s+(?:"([^"]+)"|'([^']+)'|(\S+))(?:\s+\S+)?/i.exec(line);
    if (match) {
      if (!file) file = cleanValue(match[1] || match[2] || match[3]);
      continue;
    }

    match = /^TRACK\s+(\d+)\s+AUDIO\b/i.exec(line);
    if (match) {
      current = { number: Number(match[1]), title: '', performer: '', startSec: null };
      rawTracks.push(current);
      continue;
    }

    match = /^TITLE\s+(.*)$/i.exec(line);
    if (match) {
      const value = cleanValue(match[1]);
      if (current) current.title = value;
      else album = value;
      continue;
    }

    match = /^PERFORMER\s+(.*)$/i.exec(line);
    if (match) {
      const value = cleanValue(match[1]);
      if (current) current.performer = value;
      else performer = value;
      continue;
    }

    if (current) {
      match = /^INDEX\s+01\s+(\S+)/i.exec(line);
      if (match) current.startSec = cueTimeToSeconds(match[1]);
    }
  }

  const valid = rawTracks
    .filter((track) => Number.isFinite(track.startSec) && track.startSec >= 0)
    .sort((a, b) => a.startSec - b.startSec);

  const tracks = valid.map((track, index) => {
    const next = valid[index + 1];
    const number = String(track.number || index + 1).padStart(2, '0');
    const title = cleanValue(track.title) || `Track ${number}`;
    const durationSec = next ? Math.max(0, next.startSec - track.startSec) : null;
    return {
      number: track.number || index + 1,
      numberLabel: number,
      title,
      performer: cleanValue(track.performer) || performer,
      startSec: track.startSec,
      durationSec
    };
  });

  return { file, album: cleanValue(album), performer: cleanValue(performer), tracks };
}

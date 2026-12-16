// Mapillary's browser client token from the original Promenade viewer.
const clientToken = 'MLY|9814623925291060|6c1c16c97ef122789a3cd728248ade58';

function photoId(value) {
  value = value.trim();
  if (/^\d+$/.test(value)) return value;
  try {
    const url = new URL(value);
    const id = url.searchParams.get('pKey');
    if (['www.mapillary.com', 'mapillary.com'].includes(url.hostname) && /^\d+$/.test(id)) return id;
  } catch { /* Not a URL */ }
  return '';
}

// Keep only the section the author chose. Never follow nearby streets or
// silently turn around when a series ends.
function itinerary(ids, start, end, reverse) {
  const from = ids.indexOf(start);
  const to = end ? ids.indexOf(end) : reverse ? 0 : ids.length - 1;
  if (from < 0 || to < 0) throw new Error('outside');
  if (from === to) throw new Error('single');
  return from < to ? ids.slice(from, to + 1) : ids.slice(to, from + 1).reverse();
}

async function graph(path, params, signal) {
  const url = new URL('https://graph.mapillary.com/' + path);
  url.search = new URLSearchParams(params);
  const response = await fetch(url, {
    headers: { Authorization: 'OAuth ' + clientToken },
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)])
  });
  if (!response.ok) {
    const {error} = await response.json().catch(() => ({}));
    if (error?.code === 190 || response.status === 401) throw new Error('token');
    if (response.status === 429) throw new Error('limit');
    throw new Error('unavailable');
  }
  return response.json();
}

async function loadItinerary(start, end, reverse, signal) {
  const photo = await graph(start, {fields: 'id,sequence'}, signal);
  const sequence = photo.sequence?.id ?? photo.sequence;
  if (!sequence) throw new Error('single');

  const ids = new Set();
  const params = {sequence_id: sequence};
  while (true) {
    const page = await graph('image_ids', params, signal);
    for (const item of page.data) ids.add(String(item.id));
    if (!page.paging?.next) break;
    const after = page.paging.cursors?.after || new URL(page.paging.next).searchParams.get('after');
    if (!after || after === params.after) throw new Error('unavailable');
    params.after = after;
  }
  return itinerary([...ids], start, end, reverse);
}

const photoFields = 'id,creator,thumb_2048_url,thumb_1024_url,camera_type,width';

async function photoGraph(path, params, signal) {
  try {
    return await graph(path, {...params, fields: photoFields + ',thumb_original_url'}, signal);
  } catch (error) {
    // An unsupported optional field must not prevent the walk from opening.
    if (error.message !== 'unavailable') throw error;
    return graph(path, {...params, fields: photoFields}, signal);
  }
}

// Mapillary can return a batch in any order. Always follow the sequence IDs.
async function photoMetadata(ids, signal) {
  try {
    const {data} = await photoGraph('images', {image_ids: ids.join(',')}, signal);
    return new Map(data.map(item => [String(item.id), item]));
  } catch (error) {
    // Some deployments only support looking up a single image by ID.
    if (error.message === 'unavailable' || error instanceof TypeError) return new Map();
    throw error;
  }
}

async function decodePhoto(src, signal, anonymous) {
  signal.throwIfAborted();
  const image = new Image();
  image.alt = '';
  if (anonymous) image.crossOrigin = 'anonymous';
  const cancel = () => image.removeAttribute('src');
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(18000)]);
  timeout.addEventListener('abort', cancel, {once: true});
  try {
    image.src = src;
    await image.decode();
    return image;
  } catch {
    timeout.throwIfAborted();
    throw new Error('missing');
  } finally {
    timeout.removeEventListener('abort', cancel);
  }
}

// Keep a fixed view along a panoramic sequence. A view near the right edge
// (Machu Picchu) wraps back to the left side of the same photograph.
function fixedView(image, {x = .5, y = .5} = {}, canvas = document.createElement('canvas')) {
  canvas.className = 'forward';
  const w = image.naturalWidth;
  const h = image.naturalHeight;
  canvas.width = Math.round(w / 4);
  canvas.height = Math.round(h / 2.4);
  const left = Math.round(canvas.width / 2 - w * x);
  const top = Math.round(canvas.height / 2 - h * y);
  const context = canvas.getContext('2d');
  context.drawImage(image, left, top);
  if (left > 0) context.drawImage(image, left - w, top);
  if (left + w < canvas.width) context.drawImage(image, left + w, top);
  return canvas;
}

// Only retain the next few decoded images. Loading more distant frames must
// never reorder the walk or prevent the player from retrying a failed frame.
class PhotoBuffer {
  constructor(ids, signal, align, view) {
    this.ids = ids;
    this.signal = signal;
    this.align = align;
    this.view = view;
    this.small = navigator.connection?.saveData || navigator.deviceMemory <= 2;
    this.depth = this.small ? 3 : 6;
    this.frames = new Map();
    this.active = 0;
    this.next = 0;
    this.from = 0;
    this.fill();
  }

  fill() {
    const limit = Math.min(this.from + this.depth, this.ids.length);
    while (!this.signal.aborted && this.active < 3 && this.next < limit) {
      const index = this.next++;
      if (index % this.depth === 0) {
        this.batch = photoMetadata(this.ids.slice(index, index + this.depth), this.signal);
      }
      this.active++;
      const task = this.batch
        .then(batch => this.load(index, batch.get(this.ids[index])))
        .catch(error => ({error}))
        .finally(() => {
          this.active--;
          this.fill();
        });
      // Compare neighbours once both have decoded. This runs after releasing
      // the download slot, so a late photo doesn't hold up the other workers.
      const previous = this.frames.get(index - 1);
      const ready = this.align && previous ? Promise.all([previous, task]).then(([last, photo]) => {
        if (!this.signal.aborted && last.sample && photo.sample) {
          photo.match = matchPhotos(last.sample, photo.sample);
        }
        return photo;
      }) : task;
      this.frames.set(index, ready);
    }
  }

  async load(index, metadata) {
    const id = this.ids[index];
    const data = metadata ?? await photoGraph(id, {}, this.signal);
    const panorama = ['spherical', 'equirectangular'].includes(data.camera_type);
    const small = !panorama && (this.small || innerWidth * devicePixelRatio <= 1024);
    const src = (small && data.thumb_1024_url) || data.thumb_2048_url || data.thumb_1024_url || data.thumb_original_url;
    if (!src) throw new Error('missing');
    let image;
    const sample = this.align;
    try {
      image = await decodePhoto(src, this.signal, sample);
    } catch (error) {
      if (!sample || error.message !== 'missing') throw error;
      // A CDN can allow display without allowing pixel access.
      image = await decodePhoto(src, this.signal, false);
      this.align = false;
    }
    const original = data.thumb_original_url;
    const needsDetail = panorama || image.naturalWidth < innerWidth * devicePixelRatio ||
      image.naturalHeight < innerHeight * devicePixelRatio;
    const canUpgrade = needsDetail && original && original !== src && !navigator.connection?.saveData &&
      (!data.width || data.width > image.naturalWidth);
    const canSample = image.crossOrigin === 'anonymous';
    if (panorama) image = fixedView(image, this.view);
    return {image, id, author: data.creator?.username, panorama, original: canUpgrade ? original : null,
      sample: canSample ? samplePhoto(image) : null};
  }

  // Keep the regular buffer responsive. Decode just one original at a time,
  // prioritising the current view and then the very next step.
  upgrade(frame) {
    if (!frame.original || this.signal.aborted) return;
    if (frame.upgrade) return frame.upgrade;
    frame.controller = new AbortController();
    const signal = AbortSignal.any([this.signal, frame.controller.signal]);
    frame.upgrade = decodePhoto(frame.original, signal, false).then(async original => {
      if (signal.aborted) return;
      const preview = frame.image;
      if (frame.panorama) {
        // A 2048px panorama only yields 512px across the displayed view.
        // Redraw the same canvas so an ongoing dissolve is uninterrupted.
        if (original.naturalWidth > preview.width * 4) fixedView(original, this.view, preview);
      } else if (original.naturalWidth > preview.naturalWidth) {
        await Promise.all(preview.getAnimations().map(animation => animation.finished));
        if (signal.aborted) return;
        preview.replaceWith(original);
        frame.image = original;
      }
    }).catch(() => { /* Keep the decoded preview on failure or cancellation. */ });
    return frame.upgrade;
  }

  async prepareOriginals(frame, index) {
    this.displayed?.controller?.abort();
    this.displayed = frame;
    await this.upgrade(frame);
    if (this.small || this.signal.aborted || this.displayed !== frame) return;
    const next = await this.frames.get(index + 1);
    if (next && this.displayed === frame) await this.upgrade(next);
  }

  async prime(onProgress) {
    const count = Math.min(this.ids.length, 3);
    let ready = 0;
    const initial = Array.from({length: count}, (_, index) =>
      this.frames.get(index).then(frame => {
        if (!frame.error && !this.signal.aborted) onProgress(++ready, count);
        return frame;
      })
    );
    const first = await initial[0];
    if (first.error) throw first.error;
    // Give the next two photos a head start without waiting for a slow outlier.
    await Promise.race([Promise.all(initial), new Promise(resolve => setTimeout(resolve, 1100))]);
  }

  async take(index) {
    this.signal.throwIfAborted();
    const cached = await this.frames.get(index);
    const frame = cached.error ? await this.load(index) : cached;
    this.frames.delete(index);
    this.from = index + 1;
    this.fill();
    this.prepareOriginals(frame, index);
    return frame;
  }
}

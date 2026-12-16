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

async function loadPhoto(id, signal) {
  const data = await graph(id, {
    fields: 'id,creator,thumb_2048_url,thumb_1024_url,camera_type'
  }, signal);
  const src = data.thumb_2048_url || data.thumb_1024_url;
  if (!src) throw new Error('missing');

  const image = new Image();
  image.alt = '';
  image.src = src;
  const cancel = () => image.removeAttribute('src');
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(20000)]);
  timeout.addEventListener('abort', cancel, {once: true});
  try {
    await image.decode();
  } catch {
    throw new Error('missing');
  } finally {
    timeout.removeEventListener('abort', cancel);
  }
  // If the contributor shot a panorama, show just its central forward view.
  if (['spherical', 'equirectangular'].includes(data.camera_type)) image.className = 'forward';
  return { image, id, author: data.creator?.username };
}

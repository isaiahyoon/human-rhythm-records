import './styles.css';
import { album, albums, tracks } from './track.js';

const audio = document.querySelector('#catalog-audio');
const playerDisc = document.querySelector('#turntable-platter');
const playerSleeve = document.querySelector('#player-sleeve-art');
const playerPlatterArt = document.querySelector('#player-platter-art');
const playerTitle = document.querySelector('#player-title');
const playerArtist = document.querySelector('#player-artist');
const playerState = document.querySelector('#player-state');
const playerCaption = document.querySelector('#player-caption');
const playerToggle = document.querySelector('#player-toggle');
const checkoutStatus = document.querySelector('#checkout-status');
const downloadPanel = document.querySelector('#downloads');
const downloadList = document.querySelector('#download-list');
const downloadMessage = document.querySelector('#download-message');
const filterButtons = document.querySelectorAll('[data-filter]');
const playerViewButtons = document.querySelectorAll('[data-player-view]');
const previewButtons = document.querySelectorAll('[data-track-preview]');
const trackBuyButtons = document.querySelectorAll('[data-track-buy]');
const albumBuyButtons = document.querySelectorAll('[data-album-buy]');
const searchInput = document.querySelector('#catalog-search');
const albumCard = document.querySelector('[data-product-kind="album"]');
const singleCard = document.querySelector('[data-product-kind="single"]');
const albumRows = document.querySelectorAll('[data-track-row]');
const emptyMessage = document.querySelector('#catalog-empty');

let currentTrack;
let currentFilter = 'all';
let currentPlayerView = 'platter';

function setCheckoutStatus(message) {
  checkoutStatus.textContent = message;
}

function setPlayerView(view) {
  currentPlayerView = view;
  playerDisc.hidden = view !== 'platter';
  playerSleeve.hidden = view !== 'sleeve';
  playerViewButtons.forEach((button) => {
    const active = button.dataset.playerView === view;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function updatePreviewButtons() {
  const isPlaying = !audio.paused;
  previewButtons.forEach((button) => {
    const selected = currentTrack?.id === button.dataset.trackPreview;
    button.textContent = selected && isPlaying ? 'Pause' : 'Preview';
    button.setAttribute('aria-pressed', String(selected && isPlaying));
    const track = tracks.find((item) => item.id === button.dataset.trackPreview);
    button.setAttribute(
      'aria-label',
      `${selected && isPlaying ? 'Pause' : 'Play'} 30-second preview of ${track.title}`,
    );
  });

  playerToggle.textContent = isPlaying ? 'Pause preview' : 'Play 30-second preview';
  playerToggle.disabled = !currentTrack;
}

function setCurrentTrack(track) {
  audio.pause();
  currentTrack = track;
  audio.src = track.previewUrl;
  audio.load();
  playerTitle.textContent = track.title;
  playerArtist.textContent = `${track.artist.toUpperCase()} · ${track.releaseId === album.id ? album.title.toUpperCase() : 'DIGITAL SINGLE'}`;
  playerPlatterArt.src = track.platterUrl;
  playerPlatterArt.alt = `${track.title} record label artwork.`;
  playerSleeve.src = track.sleeveUrl;
  playerSleeve.alt = `${track.title} sleeve artwork.`;
  playerState.textContent = 'READY TO PREVIEW';
  playerCaption.textContent = `Now on the deck: ${track.title} by ${track.artist}.`;
  playerDisc.classList.remove('is-spinning');
  updatePreviewButtons();
}

async function playTrack(track) {
  if (currentTrack?.id === track.id && !audio.paused) {
    audio.pause();
    return;
  }
  if (currentTrack?.id !== track.id) setCurrentTrack(track);
  try {
    await audio.play();
  } catch (error) {
    console.error(`Could not play the ${track.title} preview:`, error);
    playerCaption.textContent = 'The preview could not be played. Please try again.';
  }
}

previewButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const track = tracks.find((item) => item.id === button.dataset.trackPreview);
    if (track) playTrack(track);
  });
});

audio.addEventListener('play', () => {
  playerDisc.classList.add('is-spinning');
  playerState.textContent = 'PLAYING PREVIEW · 30 SECONDS';
  playerCaption.textContent = `Now playing: ${currentTrack.title} by ${currentTrack.artist}.`;
  updatePreviewButtons();
});
audio.addEventListener('pause', () => {
  playerDisc.classList.remove('is-spinning');
  if (currentTrack && audio.currentTime > 0 && !audio.ended) {
    playerState.textContent = 'PREVIEW PAUSED';
    playerCaption.textContent = `Preview paused: ${currentTrack.title}.`;
  }
  updatePreviewButtons();
});
audio.addEventListener('ended', () => {
  playerDisc.classList.remove('is-spinning');
  playerState.textContent = 'PREVIEW COMPLETE';
  playerCaption.textContent = `That was ${currentTrack.title} by ${currentTrack.artist}.`;
  updatePreviewButtons();
});
audio.addEventListener('error', () => {
  playerDisc.classList.remove('is-spinning');
  playerState.textContent = 'PREVIEW UNAVAILABLE';
  playerCaption.textContent = 'This preview is temporarily unavailable.';
  updatePreviewButtons();
});

playerToggle.addEventListener('click', () => {
  if (!currentTrack) return;
  if (audio.paused) playTrack(currentTrack);
  else audio.pause();
});

playerViewButtons.forEach((button) => {
  button.addEventListener('click', () => setPlayerView(button.dataset.playerView));
});

function filterCatalog() {
  const query = searchInput.value.trim().toLowerCase();
  const albumMatchesFilter = currentFilter === 'all' || currentFilter === 'album';
  const singleMatchesFilter = currentFilter === 'all' || currentFilter === 'single';
  const albumMatchesQuery = !query
    || albumCard.dataset.search.includes(query)
    || [...albumRows].some((row) => row.dataset.search.includes(query));
  const singleMatchesQuery = !query || singleCard.dataset.search.includes(query);
  const showAlbum = albumMatchesFilter && albumMatchesQuery;
  const showSingle = singleMatchesFilter && singleMatchesQuery;

  albumCard.hidden = !showAlbum;
  singleCard.hidden = !showSingle;
  albumRows.forEach((row) => {
    const matchesAlbumTitle = query && albumCard.dataset.search.includes(query);
    row.hidden = Boolean(query && !matchesAlbumTitle && !row.dataset.search.includes(query));
  });
  emptyMessage.hidden = showAlbum || showSingle;
}

searchInput.addEventListener('input', filterCatalog);
filterButtons.forEach((button) => {
  button.addEventListener('click', () => {
    currentFilter = button.dataset.filter;
    filterButtons.forEach((filterButton) => {
      const active = filterButton === button;
      filterButton.classList.toggle('is-active', active);
      filterButton.setAttribute('aria-pressed', String(active));
    });
    filterCatalog();
  });
});

async function startCheckout(button, item, type) {
  button.disabled = true;
  setCheckoutStatus(`Opening secure checkout for ${item.title}…`);
  try {
    const query = new URLSearchParams({ [type]: item.id });
    const response = await fetch(`/api/create-checkout-session?${query}`, { method: 'POST' });
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new Error('Secure checkout is unavailable in this environment.');
    }
    const result = await response.json();
    if (!response.ok || typeof result.url !== 'string') {
      throw new Error(result.error || 'Checkout could not be started.');
    }
    window.location.assign(result.url);
  } catch (error) {
    console.error(`Could not start checkout for ${item.title}:`, error);
    setCheckoutStatus(error.message || 'Checkout is temporarily unavailable. Please try again.');
    button.disabled = false;
  }
}

trackBuyButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const track = tracks.find((item) => item.id === button.dataset.trackBuy);
    if (track) startCheckout(button, track, 'track');
  });
});

albumBuyButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const selectedAlbum = albums.find((item) => item.id === button.dataset.albumBuy);
    if (selectedAlbum) startCheckout(button, selectedAlbum, 'album');
  });
});

window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  const purchaseButtons = [...trackBuyButtons, ...albumBuyButtons];
  if (!purchaseButtons.some((button) => button.disabled)) return;
  purchaseButtons.forEach((button) => {
    button.disabled = false;
  });
  setCheckoutStatus('');
});

function makeDownloadButton(track) {
  const row = document.createElement('li');
  row.className = 'download-row';
  const name = document.createElement('span');
  name.textContent = `${track.title} — ${track.artist}`;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button button-outline download-track-button';
  button.textContent = `Download ${track.title}`;
  button.addEventListener('click', () => downloadTrack(track, button));
  row.append(name, button);
  return row;
}

async function downloadTrack(track, button) {
  const sessionId = new URLSearchParams(window.location.search).get('session_id');
  if (!sessionId) {
    setCheckoutStatus('This download is missing its checkout session. Please use the return link from Stripe.');
    return;
  }

  button.disabled = true;
  setCheckoutStatus(`Verifying your payment for ${track.title}…`);
  try {
    const query = new URLSearchParams({ session_id: sessionId, track: track.id });
    const response = await fetch(`/api/download?${query}`);
    if (!response.ok) {
      if (!response.headers.get('content-type')?.includes('application/json')) {
        throw new Error('Your download could not be verified.');
      }
      const result = await response.json();
      throw new Error(result.error || 'Your download could not be verified.');
    }
    if (response.headers.get('content-type') !== 'audio/mpeg') {
      throw new Error('The server did not return the purchased MP3.');
    }
    const filename = response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/i)?.[1];
    if (!filename) throw new Error('The server did not provide a valid MP3 filename.');

    const file = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = file;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(file), 1000);
    setCheckoutStatus(`${track.title} is downloading.`);
  } catch (error) {
    console.error(`Could not download ${track.title}:`, error);
    setCheckoutStatus(error.message || 'The download is temporarily unavailable. Please try again.');
  } finally {
    button.disabled = false;
  }
}

const params = new URLSearchParams(window.location.search);
if (params.get('purchase') === 'success') {
  const sessionId = params.get('session_id');
  const track = tracks.find((item) => item.id === params.get('track'));
  const purchasedAlbum = albums.find((item) => item.id === params.get('album'));
  const downloadTracks = purchasedAlbum
    ? purchasedAlbum.trackIds.map((id) => tracks.find((item) => item.id === id))
    : track ? [track] : [];

  if (!sessionId || !downloadTracks.length || downloadTracks.some((item) => !item)) {
    setCheckoutStatus('The purchase could not be identified. Please reopen the return link from Stripe.');
  } else {
    downloadPanel.hidden = false;
    downloadMessage.textContent = purchasedAlbum
      ? `${purchasedAlbum.title} is ready. Download each of the five MP3s below.`
      : `${track.title} by ${track.artist} is ready to download.`;
    downloadList.replaceChildren(...downloadTracks.map(makeDownloadButton));
    setCheckoutStatus('Payment received. Verify your purchase to start each download.');
  }
} else if (params.get('purchase') === 'cancelled') {
  setCheckoutStatus('Checkout was cancelled; no payment was taken.');
}

setCurrentTrack(tracks.find((item) => item.id === 'field-pulling-mustard'));
setPlayerView(currentPlayerView);
filterCatalog();

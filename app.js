(function () {
  'use strict';

  var STORAGE_KEYS = { favorites: 'air2-revival-favorites-v1', history: 'air2-revival-history-v1' };
  var MAX_HISTORY = 20;
  var elements = {
    form: document.getElementById('video-form'), input: document.getElementById('video-url'), status: document.getElementById('status'),
    title: document.getElementById('video-title'), player: document.getElementById('player'), placeholder: document.getElementById('player-placeholder'),
    play: document.getElementById('play-button'), pause: document.getElementById('pause-button'), favorite: document.getElementById('favorite-button'),
    favorites: document.getElementById('favorites-list'), history: document.getElementById('history-list'), count: document.getElementById('favorite-count'), clear: document.getElementById('clear-history')
  };
  var player = null;
  var currentId = '';
  var favorites = readList(STORAGE_KEYS.favorites);
  var history = readList(STORAGE_KEYS.history);

  function readList(key) {
    try {
      var value = JSON.parse(window.localStorage.getItem(key) || '[]');
      return Array.isArray(value) ? value.filter(function (item) { return item && typeof item.id === 'string'; }) : [];
    } catch (error) { return []; }
  }

  function save(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); }
    catch (error) { setStatus('Could not save library data on this device.', true); }
  }

  function setStatus(message, isError) {
    elements.status.textContent = message;
    elements.status.className = isError ? 'status error' : 'status';
  }

  function getVideoId(value) {
    var input = value.trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(input)) return input;
    var url;
    try { url = new URL(input); } catch (error) { return null; }
    var host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    var id = '';
    if (host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] || '';
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (url.pathname === '/watch') id = url.searchParams.get('v') || '';
      else {
        var parts = url.pathname.split('/').filter(Boolean);
        if (parts.length >= 2 && ['embed', 'shorts', 'live', 'v'].indexOf(parts[0]) !== -1) id = parts[1];
      }
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  }

  function titleFor(item) { return item.title || 'YouTube video ' + item.id; }

  function renderList(target, items, kind) {
    target.textContent = '';
    if (!items.length) {
      var empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = kind === 'favorite' ? 'Your favorites will show here.' : 'Videos you play will show here.';
      target.appendChild(empty);
      return;
    }
    items.forEach(function (item) {
      var row = document.createElement('div');
      row.className = 'video-row';
      var thumbnailButton = document.createElement('button');
      thumbnailButton.className = 'thumb-button';
      thumbnailButton.type = 'button';
      thumbnailButton.setAttribute('aria-label', 'Play ' + titleFor(item));
      var image = document.createElement('img');
      image.src = 'https://i.ytimg.com/vi/' + encodeURIComponent(item.id) + '/mqdefault.jpg';
      image.alt = '';
      image.loading = 'lazy';
      image.decoding = 'async';
      thumbnailButton.appendChild(image);
      thumbnailButton.addEventListener('click', function () { loadVideo(item.id); });
      var playButton = document.createElement('button');
      playButton.className = 'row-play';
      playButton.type = 'button';
      var title = document.createElement('span');
      title.className = 'row-title';
      title.textContent = titleFor(item);
      var subtitle = document.createElement('span');
      subtitle.className = 'row-subtitle';
      subtitle.textContent = kind === 'favorite' ? 'Favorite' : 'Recently played';
      playButton.appendChild(title);
      playButton.appendChild(subtitle);
      playButton.addEventListener('click', function () { loadVideo(item.id); });
      row.appendChild(thumbnailButton);
      row.appendChild(playButton);
      if (kind === 'favorite') {
        var remove = document.createElement('button');
        remove.className = 'remove-button';
        remove.type = 'button';
        remove.setAttribute('aria-label', 'Remove ' + titleFor(item) + ' from favorites');
        remove.textContent = '×';
        remove.addEventListener('click', function () { toggleFavorite(item.id); });
        row.appendChild(remove);
      }
      target.appendChild(row);
    });
  }

  function renderLibrary() {
    renderList(elements.favorites, favorites, 'favorite');
    renderList(elements.history, history, 'history');
    elements.count.textContent = String(favorites.length);
    elements.clear.disabled = history.length === 0;
    updateFavoriteButton();
  }

  function updateFavoriteButton() {
    var saved = favorites.some(function (item) { return item.id === currentId; });
    elements.favorite.setAttribute('aria-pressed', saved ? 'true' : 'false');
    elements.favorite.setAttribute('aria-label', saved ? 'Remove from favorites' : 'Add to favorites');
    elements.favorite.firstElementChild.textContent = saved ? '★' : '☆';
    elements.favorite.querySelector('.favorite-label').textContent = saved ? 'Favorited' : 'Favorite';
    elements.favorite.disabled = !currentId;
  }

  function rememberVideo(id, videoTitle) {
    var known = history.find(function (item) { return item.id === id; });
    var item = { id: id, title: videoTitle || (known && known.title) || '' };
    history = [item].concat(history.filter(function (entry) { return entry.id !== id; })).slice(0, MAX_HISTORY);
    save(STORAGE_KEYS.history, history);
    renderLibrary();
  }

  function updateCurrentTitle(videoTitle) {
    elements.title.textContent = videoTitle || 'YouTube video ' + currentId;
    var historyItem = history.find(function (item) { return item.id === currentId; });
    if (historyItem && videoTitle && historyItem.title !== videoTitle) {
      historyItem.title = videoTitle;
      save(STORAGE_KEYS.history, history);
      renderLibrary();
    }
    var favoriteItem = favorites.find(function (item) { return item.id === currentId; });
    if (favoriteItem && videoTitle && favoriteItem.title !== videoTitle) {
      favoriteItem.title = videoTitle;
      save(STORAGE_KEYS.favorites, favorites);
      renderLibrary();
    }
  }

  function onPlayerReady(event) {
    elements.play.disabled = false;
    elements.pause.disabled = false;
    elements.placeholder.classList.add('hidden');
    updateCurrentTitle(event.target.getVideoData().title);
    setStatus('Ready to play.');
    event.target.playVideo();
  }

  function onPlayerStateChange(event) {
    if (event.data === window.YT.PlayerState.PLAYING) {
      elements.placeholder.classList.add('hidden');
      var data = event.target.getVideoData();
      updateCurrentTitle(data.title);
      rememberVideo(currentId, data.title);
      setStatus('Playing.');
    } else if (event.data === window.YT.PlayerState.PAUSED) setStatus('Paused.');
    else if (event.data === window.YT.PlayerState.ENDED) setStatus('Video ended.');
    else if (event.data === window.YT.PlayerState.BUFFERING) setStatus('Loading video…');
  }

  function loadVideo(id) {
    currentId = id;
    elements.input.value = 'https://youtu.be/' + id;
    elements.title.textContent = 'Loading video…';
    elements.placeholder.classList.remove('hidden');
    elements.play.disabled = true;
    elements.pause.disabled = true;
    updateFavoriteButton();
    setStatus('Connecting to YouTube…');
    if (player) {
      player.loadVideoById(id);
      return;
    }
    if (!window.YT || !window.YT.Player) {
      setStatus('YouTube player is still loading. Please try again in a moment.', true);
      return;
    }
    player = new window.YT.Player('player', {
      videoId: id,
      playerVars: { playsinline: 1, origin: window.location.origin },
      events: { onReady: onPlayerReady, onStateChange: onPlayerStateChange, onError: function (event) {
        elements.placeholder.classList.remove('hidden');
        setStatus('YouTube could not play this video (error ' + event.data + ').', true);
      } }
    });
  }

  window.onYouTubeIframeAPIReady = function () { setStatus('Paste a YouTube link to get started.'); };
  elements.form.addEventListener('submit', function (event) {
    event.preventDefault();
    var id = getVideoId(elements.input.value);
    if (!id) { setStatus('Enter a valid YouTube URL or 11-character video ID.', true); elements.input.focus(); return; }
    loadVideo(id);
  });
  elements.play.addEventListener('click', function () { if (player) player.playVideo(); });
  elements.pause.addEventListener('click', function () { if (player) player.pauseVideo(); });
  elements.favorite.addEventListener('click', function () { if (currentId) toggleFavorite(currentId); });
  elements.clear.addEventListener('click', function () {
    history = [];
    save(STORAGE_KEYS.history, history);
    renderLibrary();
  });
  function toggleFavorite(id) {
    var existing = favorites.some(function (item) { return item.id === id; });
    favorites = existing ? favorites.filter(function (item) { return item.id !== id; }) : [{ id: id, title: currentId === id ? elements.title.textContent : '' }].concat(favorites);
    save(STORAGE_KEYS.favorites, favorites);
    renderLibrary();
    setStatus(existing ? 'Removed from favorites.' : 'Added to favorites.');
  }

  renderLibrary();
  var apiScript = document.createElement('script');
  apiScript.src = 'https://www.youtube.com/iframe_api';
  apiScript.async = true;
  apiScript.onerror = function () { setStatus('Could not load the YouTube player API. Check your connection.', true); };
  document.head.appendChild(apiScript);

  if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () { /* App remains usable without offline caching. */ });
    });
  }
}());

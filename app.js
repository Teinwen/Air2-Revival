(function () {
  'use strict';

  var KEYS = {
    favorites: 'air2-revival-favorites-v1',
    history: 'air2-revival-history-v1'
  };
  var MAX_FAVORITES = 100;
  var MAX_HISTORY = 30;
  var MAX_TITLE = 200;
  var elements = {
    form: document.getElementById('video-form'),
    input: document.getElementById('video-url'),
    status: document.getElementById('status'),
    title: document.getElementById('video-title'),
    placeholder: document.getElementById('player-placeholder'),
    play: document.getElementById('play-button'),
    pause: document.getElementById('pause-button'),
    favorite: document.getElementById('favorite-button'),
    favorites: document.getElementById('favorites-list'),
    history: document.getElementById('history-list'),
    count: document.getElementById('favorite-count'),
    clear: document.getElementById('clear-history')
  };

  var player = null;
  var playerReady = false;
  var initialId = '';
  var currentId = '';
  var apiReady = false;
  var apiFailed = false;
  var favorites = readList(KEYS.favorites, MAX_FAVORITES);
  var history = readList(KEYS.history, MAX_HISTORY);

  function validId(value) {
    return typeof value === 'string' && /^[A-Za-z0-9_-]{11}$/.test(value);
  }

  function readList(key, limit) {
    try {
      var saved = JSON.parse(window.localStorage.getItem(key) || '[]');
      if (!Array.isArray(saved)) return [];
      var seen = Object.create(null);
      var result = [];
      saved.forEach(function (item) {
        if (!item || !validId(item.id) || seen[item.id]) return;
        seen[item.id] = true;
        result.push({
          id: item.id,
          title: typeof item.title === 'string' ? item.title.trim().slice(0, MAX_TITLE) : ''
        });
      });
      return result.slice(0, limit);
    } catch (error) {
      return [];
    }
  }

  function save(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      setStatus('Could not save library data on this device.', true);
      return false;
    }
  }

  function setStatus(message, isError) {
    elements.status.textContent = message;
    elements.status.className = isError ? 'status error' : 'status';
  }

  function getVideoId(value) {
    var input = value.trim();
    if (validId(input)) return input;

    var url;
    try {
      url = new URL(input);
    } catch (error) {
      return null;
    }

    var host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    var id = '';
    if (host === 'youtu.be') {
      id = url.pathname.split('/').filter(Boolean)[0] || '';
    } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (url.pathname === '/watch') {
        id = url.searchParams.get('v') || '';
      } else {
        var parts = url.pathname.split('/').filter(Boolean);
        if (parts.length >= 2 && ['embed', 'shorts', 'live', 'v'].indexOf(parts[0]) !== -1) {
          id = parts[1];
        }
      }
    }
    return validId(id) ? id : null;
  }

  function itemTitle(item) {
    return item.title || 'YouTube video ' + item.id;
  }

  function makeRow(kind) {
    var row = document.createElement('div');
    row.className = 'video-row';
    row.dataset.key = '';

    var thumb = document.createElement('button');
    thumb.className = 'thumb-button';
    thumb.type = 'button';
    thumb.dataset.action = 'play';
    var image = document.createElement('img');
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    thumb.appendChild(image);

    var play = document.createElement('button');
    play.className = 'row-play';
    play.type = 'button';
    play.dataset.action = 'play';
    var title = document.createElement('span');
    title.className = 'row-title';
    var subtitle = document.createElement('span');
    subtitle.className = 'row-subtitle';
    play.appendChild(title);
    play.appendChild(subtitle);

    var remove = document.createElement('button');
    remove.className = 'remove-button';
    remove.type = 'button';
    remove.dataset.action = kind === 'favorite' ? 'remove-favorite' : 'remove-history';
    remove.textContent = '×';

    row.appendChild(thumb);
    row.appendChild(play);
    row.appendChild(remove);
    return row;
  }

  function renderList(target, items, kind) {
    var oldRows = Object.create(null);
    Array.prototype.forEach.call(target.querySelectorAll('.video-row'), function (row) {
      oldRows[row.dataset.key] = row;
    });

    if (!items.length) {
      target.textContent = '';
      var empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = kind === 'favorite' ?
        'Your favorites will show here.' : 'Videos you play will show here.';
      target.appendChild(empty);
      return;
    }

    var emptyState = target.querySelector('.empty-state');
    if (emptyState) emptyState.remove();

    items.forEach(function (item) {
      var row = oldRows[item.id] || makeRow(kind);
      delete oldRows[item.id];
      row.dataset.key = item.id;

      var title = itemTitle(item);
      var thumb = row.querySelector('.thumb-button');
      var play = row.querySelector('.row-play');
      var remove = row.querySelector('.remove-button');

      thumb.dataset.id = item.id;
      thumb.setAttribute('aria-label', 'Play ' + title);
      thumb.firstElementChild.src =
        'https://i.ytimg.com/vi/' + encodeURIComponent(item.id) + '/mqdefault.jpg';

      play.dataset.id = item.id;
      play.setAttribute('aria-label', 'Play ' + title);
      play.querySelector('.row-title').textContent = title;
      play.querySelector('.row-subtitle').textContent =
        kind === 'favorite' ? 'Favorite' : 'Recently played';

      remove.dataset.id = item.id;
      remove.setAttribute('aria-label', kind === 'favorite' ?
        'Remove ' + title + ' from favorites' : 'Remove ' + title + ' from history');
      target.appendChild(row);
    });

    Object.keys(oldRows).forEach(function (id) {
      oldRows[id].remove();
    });
  }

  function renderLibrary(which) {
    if (!which || which === 'favorites') {
      renderList(elements.favorites, favorites, 'favorite');
    }
    if (!which || which === 'history') {
      renderList(elements.history, history, 'history');
    }
    elements.count.textContent = String(favorites.length);
    elements.clear.disabled = history.length === 0;
    updateFavoriteButton();
  }

  function updateFavoriteButton() {
    var saved = favorites.some(function (item) {
      return item.id === currentId;
    });
    elements.favorite.setAttribute('aria-pressed', saved ? 'true' : 'false');
    elements.favorite.setAttribute('aria-label',
      saved ? 'Remove from favorites' : 'Add to favorites');
    elements.favorite.firstElementChild.textContent = saved ? '★' : '☆';
    elements.favorite.querySelector('.favorite-label').textContent =
      saved ? 'Favorited' : 'Favorite';
    elements.favorite.disabled = !currentId;
  }

  function rememberVideo(id, videoTitle) {
    var old = history.find(function (item) {
      return item.id === id;
    });
    history = [{
      id: id,
      title: (videoTitle || (old && old.title) || '').slice(0, MAX_TITLE)
    }].concat(history.filter(function (item) {
      return item.id !== id;
    })).slice(0, MAX_HISTORY);
    save(KEYS.history, history);
    renderLibrary('history');
  }

  function updateCurrentTitle(videoTitle) {
    elements.title.textContent = videoTitle || 'YouTube video ' + currentId;
    var historyItem = history.find(function (item) {
      return item.id === currentId;
    });
    var favoriteItem = favorites.find(function (item) {
      return item.id === currentId;
    });

    if (historyItem && videoTitle && historyItem.title !== videoTitle) {
      historyItem.title = videoTitle.slice(0, MAX_TITLE);
      save(KEYS.history, history);
      renderLibrary('history');
    }
    if (favoriteItem && videoTitle && favoriteItem.title !== videoTitle) {
      favoriteItem.title = videoTitle.slice(0, MAX_TITLE);
      save(KEYS.favorites, favorites);
      renderLibrary('favorites');
    }
  }

  function setControlsReady(ready) {
    elements.play.disabled = !ready;
    elements.pause.disabled = !ready;
  }

  function playerError(event) {
    elements.placeholder.classList.remove('hidden');
    setControlsReady(playerReady);
    var code = event.data;
    var message = 'YouTube could not play this video (error ' + code + ').';
    if (code === 2) message = 'That YouTube video ID is invalid.';
    else if (code === 5) message = 'YouTube could not play this video in the embedded player.';
    else if (code === 100) message = 'This video is unavailable or private.';
    else if (code === 101 || code === 150) {
      message = 'The owner does not allow this video to play here.';
    } else if (code === 153) {
      message = 'YouTube needs a valid referrer to play this video. Open the app from its normal web address.';
    }
    setStatus(message, true);
  }

  function playerStateChange(event) {
    if (event.data === window.YT.PlayerState.PLAYING) {
      elements.placeholder.classList.add('hidden');
      var data = event.target.getVideoData();
      updateCurrentTitle(data && data.title);
      rememberVideo(currentId, data && data.title);
      setStatus('Playing.');
    } else if (event.data === window.YT.PlayerState.PAUSED) {
      setStatus('Paused.');
    } else if (event.data === window.YT.PlayerState.ENDED) {
      setStatus('Video ended.');
    } else if (event.data === window.YT.PlayerState.BUFFERING) {
      setStatus('Loading video…');
    }
  }

  function playerReadyHandler(event) {
    playerReady = true;
    setControlsReady(true);
    elements.placeholder.classList.add('hidden');
    if (currentId && currentId !== initialId) {
      event.target.loadVideoById(currentId);
    }
    var data = event.target.getVideoData();
    updateCurrentTitle(data && data.title);
    setStatus('Ready to play.');
    event.target.playVideo();
  }

  function startPlayer(id) {
    if (!apiReady || !window.YT || !window.YT.Player) return;
    if (player) {
      if (playerReady) {
        try {
          player.loadVideoById(id);
        } catch (error) {
          setStatus('The player could not load this video. Tap Play to retry.', true);
        }
      }
      return;
    }

    initialId = id;
    try {
      player = new window.YT.Player('player', {
        videoId: id,
        playerVars: { playsinline: 1, origin: window.location.origin },
        events: {
          onReady: playerReadyHandler,
          onStateChange: playerStateChange,
          onError: playerError
        }
      });
    } catch (error) {
      player = null;
      setStatus('YouTube player initialization failed. Check your connection and try again.', true);
    }
  }

  function loadVideo(id) {
    currentId = id;
    elements.input.value = 'https://youtu.be/' + id;
    elements.title.textContent = 'Loading video…';
    elements.placeholder.classList.remove('hidden');
    setControlsReady(false);
    updateFavoriteButton();
    setStatus(apiFailed ?
      'YouTube player API failed to load. Check your connection and try again.' :
      'Connecting to YouTube…');
    if (apiReady) {
      startPlayer(id);
      if (playerReady) setControlsReady(true);
    }
  }

  window.onYouTubeIframeAPIReady = function () {
    apiReady = true;
    apiFailed = false;
    if (currentId) {
      startPlayer(currentId);
      if (playerReady) setControlsReady(true);
    } else {
      setStatus('Paste a YouTube link to get started.');
    }
  };

  elements.form.addEventListener('submit', function (event) {
    event.preventDefault();
    var id = getVideoId(elements.input.value);
    if (!id) {
      setStatus('Enter a valid YouTube URL or 11-character video ID.', true);
      elements.input.focus();
      return;
    }
    loadVideo(id);
  });

  elements.play.addEventListener('click', function () {
    if (player && playerReady) player.playVideo();
  });
  elements.pause.addEventListener('click', function () {
    if (player && playerReady) player.pauseVideo();
  });
  elements.favorite.addEventListener('click', function () {
    if (currentId) toggleFavorite(currentId);
  });

  function listClick(event) {
    var button = event.target.closest('button[data-action]');
    if (!button) return;
    if (button.dataset.action === 'play') {
      loadVideo(button.dataset.id);
    } else if (button.dataset.action === 'remove-favorite') {
      toggleFavorite(button.dataset.id);
    } else {
      removeHistory(button.dataset.id);
    }
  }

  elements.favorites.addEventListener('click', listClick);
  elements.history.addEventListener('click', listClick);
  elements.clear.addEventListener('click', function () {
    history = [];
    save(KEYS.history, history);
    renderLibrary('history');
  });

  function toggleFavorite(id) {
    var exists = favorites.some(function (item) {
      return item.id === id;
    });
    favorites = exists ?
      favorites.filter(function (item) { return item.id !== id; }) :
      [{
        id: id,
        title: currentId === id ?
          elements.title.textContent.slice(0, MAX_TITLE) : ''
      }].concat(favorites).slice(0, MAX_FAVORITES);
    save(KEYS.favorites, favorites);
    renderLibrary('favorites');
    setStatus(exists ? 'Removed from favorites.' : 'Added to favorites.');
  }

  function removeHistory(id) {
    history = history.filter(function (item) {
      return item.id !== id;
    });
    save(KEYS.history, history);
    renderLibrary('history');
    setStatus('Removed from recently played.');
  }

  renderLibrary();

  var apiScript = document.createElement('script');
  apiScript.src = 'https://www.youtube.com/iframe_api';
  apiScript.async = true;
  apiScript.onerror = function () {
    apiFailed = true;
    setStatus('Could not load the YouTube player API. Check your connection.', true);
  };
  document.head.appendChild(apiScript);

  if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }
}());

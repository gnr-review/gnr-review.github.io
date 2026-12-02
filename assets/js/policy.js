(() => {
  'use strict';
  const root = document.querySelector('[data-policy]');
  if (!root) return;
  const toggle = root.querySelector('[data-policy-play]');
  const toggleLabel = root.querySelector('[data-policy-play-label]');
  const robot = root.querySelector('[data-policy-robot]');
  const grid = root.querySelector('[data-policy-grid]');
  const full = root.querySelector('[data-policy-full]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const asset = path => {
    const hash = (window.GNR_ASSET_V || {})[path];
    return hash ? path + '?v=' + hash : path;
  };
  let userPaused = false;
  let manualPlay = false;
  const video = document.createElement('video');
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = 'none';
  video.className = 'policy__source';
  video.dataset.src = 'assets/policy/shape-insertion.mp4';
  video.setAttribute('aria-hidden', 'true');
  robot.append(video);
  const views = [
    {id: 'top', label: 'Top view', source: [0, 0, 640, 304]},
    {id: 'side', label: 'Side view', source: [640, 0, 640, 304]},
    {id: 'wrist-1', label: 'Wrist view 1', source: [80, 304, 480, 304]},
    {id: 'wrist-2', label: 'Wrist view 2', source: [720, 304, 480, 304]},
  ];
  views.forEach((view, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'policy__camera';
    button.dataset.view = view.id;
    button.setAttribute('aria-label', 'Show ' + view.label + ' in the main panel');
    button.setAttribute('aria-pressed', String(index === 0));
    const poster = document.createElement('img');
    poster.alt = '';
    poster.loading = 'lazy';
    poster.decoding = 'async';
    poster.src = asset('assets/policy/' + view.id + '.jpg');
    const canvas = document.createElement('canvas');
    canvas.width = view.source[2];
    canvas.height = view.source[3];
    canvas.setAttribute('aria-hidden', 'true');
    view.context = canvas.getContext('2d', {alpha: false});
    const label = document.createElement('span');
    label.className = 'policy__label';
    label.textContent = view.label.replace('Wrist view', 'Wrist');
    button.append(poster, canvas, label);
    grid.append(button);
    button.addEventListener('click', () => {
      const first = grid.firstElementChild;
      if (first === button) return;
      button.replaceWith(first);
      grid.prepend(button);
      first.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-pressed', 'true');
      button.focus({preventScroll: true});
    });
  });
  const draw = () => {
    if (video.readyState < 2) return;
    for (const {source, context} of views) {
      if (context) context.drawImage(video, ...source, 0, 0, source[2], source[3]);
    }
    robot.classList.add('is-drawn');
  };
  let frame = null;
  const supportsFrames = typeof video.requestVideoFrameCallback === 'function';
  const cancelFrame = () => {
    if (frame === null) return;
    if (supportsFrames) video.cancelVideoFrameCallback(frame);
    else cancelAnimationFrame(frame);
    frame = null;
  };
  const paint = () => {
    frame = null;
    draw();
    if (!video.paused) requestFrame();
  };
  function requestFrame() {
    if (frame !== null) return;
    frame = supportsFrames ? video.requestVideoFrameCallback(paint) : requestAnimationFrame(paint);
  }
  const streams = Array.from(root.querySelectorAll('[data-policy-step]')).map(step => ({
    step,
    video: step.querySelector('video'),
    error: step.querySelector('.policy__error'),
    visible: false,
    starting: false,
  }));
  function updateControls() {
    const playing = streams.some(stream => !stream.video.paused);
    root.classList.toggle('is-playing', playing);
    toggleLabel.textContent = playing ? 'Pause demos' : 'Play demos';
    toggle.setAttribute('aria-label', (playing ? 'Pause' : 'Play') + ' all pipeline demonstrations');
  }
  async function start(stream) {
    const v = stream.video;
    if (stream.starting || (!v.paused && !v.error)) return;
    stream.starting = true;
    stream.error.hidden = true;
    try {
      if (!v.getAttribute('src') || v.error) {
        v.src = asset(v.dataset.src);
        v.load();
      }
      await v.play();
    } catch (error) {
      if (manualPlay && error.name !== 'AbortError' && error.name !== 'NotAllowedError') stream.error.hidden = false;
    } finally {
      stream.starting = false;
      updateControls();
    }
  }
  function visibility() {
    const automatic = !reduced.matches && !(navigator.connection && navigator.connection.saveData);
    streams.forEach(stream => {
      if (stream.visible && !document.hidden && !userPaused && (manualPlay || automatic)) start(stream);
      else stream.video.pause();
    });
    updateControls();
  }
  streams.forEach(stream => {
    stream.video.muted = true;
    stream.video.addEventListener('playing', updateControls);
    stream.video.addEventListener('pause', updateControls);
    stream.video.addEventListener('error', () => {stream.error.hidden = false;});
  });
  video.addEventListener('loadeddata', draw);
  video.addEventListener('seeked', draw);
  video.addEventListener('playing', requestFrame);
  video.addEventListener('pause', () => {cancelFrame(); draw();});
  toggle.addEventListener('click', () => {
    if (streams.some(stream => !stream.video.paused)) {
      userPaused = true;
      manualPlay = false;
    } else {
      userPaused = false;
      manualPlay = true;
    }
    visibility();
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const stream = streams.find(s => s.step === entry.target);
        stream.visible = entry.isIntersecting && entry.intersectionRatio >= 0.2;
      });
      visibility();
    }, {threshold: 0.2});
    streams.forEach(stream => observer.observe(stream.step));
  } else {
    streams.forEach(stream => {stream.visible = true;});
    visibility();
  }
  document.addEventListener('visibilitychange', visibility);
  reduced.addEventListener('change', visibility);
  if (document.fullscreenEnabled && robot.requestFullscreen) {
    full.hidden = false;
    full.addEventListener('click', () => {
      const action = document.fullscreenElement === robot ? document.exitFullscreen() : robot.requestFullscreen();
      action.catch(() => {});
    });
    document.addEventListener('fullscreenchange', () => {
      full.setAttribute('aria-label', document.fullscreenElement === robot ? 'Exit full screen' : 'Expand the real robot camera views');
    });
  }
})();

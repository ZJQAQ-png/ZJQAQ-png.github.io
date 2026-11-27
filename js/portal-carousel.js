/* Workspace cards drift by one position every eight seconds while idle. */
(function (root) {
  'use strict';
  const MS_PER_CARD = 8000;
  function wrapIndex(index, count) {
    return count > 0 ? ((index % count) + count) % count : 0;
  }
  function init() {
    const ring = document.getElementById('dept-grid');
    const stage = document.querySelector('.carousel3d');
    if (!ring || !stage) return null;
    const carousel = document.getElementById('dept-carousel');
    const all = [...ring.querySelectorAll('.workspace-card')];
    const sideLinks = document.querySelectorAll('[data-side-key]');
    const prev = document.querySelector('.carousel__nav--prev');
    const next = document.querySelector('.carousel__nav--next');
    const playback = document.getElementById('carousel-playback');
    const status = document.getElementById('carousel-status');
    const bg = document.getElementById('carousel3d-bg');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let cards = all, center = 0, target = null, frame = 0, lastTime = null;
    let inView = false, hovering = false, searching = false;
    let paused = false, autoplay = false, touch = null, tappedCard = null;
    let pointerDown = false, suppressClickUntil = 0;

    function offsetFromCenter(index) {
      const offset = index - center;
      // Search results keep their ordinary left-to-right order.
      if (searching || cards.length < 3) return offset;
      return wrapIndex(offset + cards.length / 2, cards.length) - cards.length / 2;
    }

    function layout() {
      const index = wrapIndex(Math.round(center), cards.length);
      const active = cards[index];
      const gap = Math.min(250, stage.clientWidth * 0.6);
      cards.forEach((card, i) => {
        const off = offsetFromCenter(i), distance = Math.abs(off);
        card.style.transform = `translate(-50%, -50%) translateX(${(off * gap).toFixed(1)}px) rotateY(${(off * -32).toFixed(1)}deg) translateZ(${(-distance * 200).toFixed(1)}px) scale(${Math.max(0.5, 1 - distance * 0.12).toFixed(3)})`;
        card.style.opacity = distance > 3.5 ? '0' : Math.max(0, 1 - distance * 0.3).toFixed(2);
        card.style.zIndex = String(100 - Math.round(distance));
        card.inert = Number(card.style.opacity) === 0;
        card.style.pointerEvents = card.inert ? 'none' : 'auto';
        card.classList.toggle('is-active', card === active);
      });
      if (bg && cards.length) bg.style.transform = `translateX(${(-30 * Math.sin(center * 2 * Math.PI / cards.length)).toFixed(1)}px)`;
      const label = active ? `${active.querySelector('h3').textContent} · ${index + 1} / ${cards.length}` : '没有匹配的工作台';
      if (status.textContent !== label) {
        status.textContent = label;
        sideLinks.forEach(link => link.classList.toggle('is-active', link.dataset.sideKey === active?.dataset.key));
      }
    }

    function animate(now) {
      const elapsed = lastTime === null ? 0 : Math.min(now - lastTime, 100);
      lastTime = now;
      if (target !== null) {
        center += (target - center) * (1 - Math.exp(-elapsed / 100));
        if (Math.abs(target - center) < 0.001) {
          center = wrapIndex(target, cards.length);
          target = null;
        }
      } else {
        center = wrapIndex(center + elapsed / MS_PER_CARD, cards.length);
      }
      layout();
      frame = target !== null || autoplay ? requestAnimationFrame(animate) : 0;
    }

    function syncMotion() {
      const visible = inView && !document.hidden;
      const canPlay = cards.length > 1 && !searching && !reduce.matches;
      const keyboardFocus = carousel.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
      autoplay = visible && canPlay && !paused && !hovering && !keyboardFocus && !pointerDown;
      playback.hidden = !canPlay;
      status.setAttribute('aria-live', autoplay ? 'off' : 'polite');
      if (visible && (autoplay || target !== null)) {
        if (!frame) {
          lastTime = null;
          frame = requestAnimationFrame(animate);
        }
      } else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    }
    function goTo(value, immediate = false) {
      const index = wrapIndex(value, cards.length);
      if (reduce.matches || immediate) {
        center = index;
        target = null;
        layout();
      } else {
        target = center + offsetFromCenter(index);
      }
      syncMotion();
    }
    function step(direction) { goTo(Math.round(target ?? center) + direction); }
    function goToKey(key, immediate = false) {
      const index = cards.findIndex(card => card.dataset.key === key);
      if (index >= 0) goTo(index, immediate);
    }
    function refresh(isSearching = false) {
      searching = isSearching;
      cards = all.filter(card => !card.hidden);
      all.forEach(card => { card.inert = card.hidden; card.classList.remove('is-active'); });
      prev.disabled = next.disabled = cards.length <= 1;
      goTo(0, true);
    }
    prev.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    playback.addEventListener('click', () => {
      paused = !paused;
      playback.textContent = paused ? '继续滚动' : '暂停滚动';
      syncMotion();
    });
    carousel.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'touch') { hovering = true; syncMotion(); }
    });
    carousel.addEventListener('pointerleave', event => {
      if (event.pointerType !== 'touch') { hovering = false; syncMotion(); }
    });
    carousel.addEventListener('keydown', syncMotion);
    carousel.addEventListener('focusin', syncMotion);
    carousel.addEventListener('focusout', () => queueMicrotask(syncMotion));
    stage.addEventListener('keydown', event => {
      tappedCard = null;
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      let index = Math.round(target ?? center);
      if (event.key === 'Home') index = 0;
      else if (event.key === 'End') index = cards.length - 1;
      else index += event.key === 'ArrowRight' ? 1 : -1;
      goTo(index, true);
      cards[wrapIndex(index, cards.length)]?.focus({ preventScroll: true });
    });
    ring.addEventListener('focusin', event => {
      const card = event.target.closest('.workspace-card');
      // Touch browsers can focus the link after pointerup, before dispatching its click.
      if (card && !pointerDown && card !== tappedCard && event.target.matches(':focus-visible')) {
        goToKey(card.dataset.key, true);
      }
    });
    stage.addEventListener('click', event => {
      tappedCard = null;
      if (performance.now() < suppressClickUntil) {
        event.preventDefault(); event.stopImmediatePropagation(); return;
      }
    }, true);
    stage.addEventListener('pointerdown', event => {
      suppressClickUntil = 0; // A fresh tap must never inherit suppression from the previous swipe.
      pointerDown = true;
      // Freeze in-flight movement before mouse focus can move a card underneath the pointer.
      target = null;
      syncMotion();
      if (event.pointerType === 'mouse') return;
      tappedCard = event.target.closest('.workspace-card');
      touch = { id: event.pointerId, x: event.clientX, y: event.clientY };
    });
    window.addEventListener('pointerup', event => {
      pointerDown = false;
      syncMotion();
      if (!touch || event.pointerId !== touch.id) return;
      const dx = event.clientX - touch.x, dy = event.clientY - touch.y;
      touch = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
        tappedCard = null;
        suppressClickUntil = performance.now() + 500;
        step(dx < 0 ? 1 : -1);
      }
    });
    function releasePointer() { touch = null; tappedCard = null; pointerDown = false; syncMotion(); }
    window.addEventListener('pointercancel', releasePointer);
    window.addEventListener('blur', releasePointer);
    document.addEventListener('visibilitychange', syncMotion);
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncMotion();
    }).observe(stage);
    new ResizeObserver(layout).observe(stage);
    reduce.addEventListener('change', () => goTo(Math.round(target ?? center), true));
    refresh();
    return { goToKey, refresh };
  }
  const api = { init, wrapIndex };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PortalCarousel = api;
})(typeof window !== 'undefined' ? window : globalThis);

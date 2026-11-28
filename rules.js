(() => {
  'use strict';

  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');
  const toastEl = document.getElementById('toast');
  const readingBar = document.getElementById('readingBar');

  /* =========================================================
     Toast / clipboard
     ========================================================= */

  let toastTimer = 0;

  function showToast(message) {
    if (!toastEl) return;
    window.clearTimeout(toastTimer);
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    toastTimer = window.setTimeout(() => toastEl.classList.remove('is-visible'), 2200);
  }

  function fallbackCopy(text) {
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.left = '-9999px';
    field.style.top = '0';
    document.body.appendChild(field);
    field.select();

    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch (error) {
      copied = false;
    }

    field.remove();
    return copied;
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (error) {
      // Use the legacy path on file:// and restricted clipboard contexts.
    }
    return fallbackCopy(text);
  }

  document.querySelectorAll('[data-copy]').forEach(button => {
    button.addEventListener('click', async () => {
      const value = button.dataset.copy;
      const copied = await copyText(value);
      const label = button.querySelector('span');
      const original = label ? label.textContent : '';

      if (copied) {
        showToast(`已复制：${value}`);
        if (label) {
          label.textContent = '已复制';
          window.setTimeout(() => {
            label.textContent = original;
          }, 1600);
        }
      } else {
        showToast(`号码：${value}`);
      }
    });
  });

  /* =========================================================
     Reading progress / section index
     ========================================================= */

  const navLinks = Array.from(document.querySelectorAll('.brief-nav-list a'));
  const sections = navLinks
    .map(link => document.querySelector(link.getAttribute('href')))
    .filter(Boolean);

  let scrollFrame = 0;

  function setActiveSection(section) {
    if (!section) return;
    navLinks.forEach(link => {
      const active = link.getAttribute('href') === `#${section.id}`;
      link.classList.toggle('is-active', active);
      if (active) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function updateScrollState() {
    const scrollTop = window.scrollY || window.pageYOffset;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const progress = max > 0 ? Math.min(1, Math.max(0, scrollTop / max)) : 0;

    if (readingBar) {
      readingBar.style.transform = `scaleX(${progress.toFixed(4)})`;
    }

    if (!sections.length) return;

    const marker = scrollTop + Math.min(window.innerHeight * 0.32, 250);
    let current = sections[0];

    for (const section of sections) {
      const top = section.getBoundingClientRect().top + scrollTop;
      if (top <= marker) current = section;
    }

    if (scrollTop + window.innerHeight >= document.documentElement.scrollHeight - 5) {
      current = sections[sections.length - 1];
    }

    setActiveSection(current);
  }

  function scheduleScrollState() {
    if (scrollFrame) return;
    scrollFrame = window.requestAnimationFrame(() => {
      scrollFrame = 0;
      updateScrollState();
    });
  }

  window.addEventListener('scroll', scheduleScrollState, { passive: true });
  window.addEventListener('resize', scheduleScrollState, { passive: true });

  navLinks.forEach(link => {
    link.addEventListener('click', () => {
      const section = document.querySelector(link.getAttribute('href'));
      if (section) setActiveSection(section);
    });
  });

  /* =========================================================
     Starfield
     ========================================================= */

  function initStarfield() {
    const canvas = document.getElementById('starfield');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let stars = [];
    let shootingStar = null;
    let nextShootingStar = 0;
    let lastTime = 0;
    let pointerX = 0;
    let pointerY = 0;
    let targetPointerX = 0;
    let targetPointerY = 0;

    const starColors = ['#d9f8ff', '#ffffff', '#9feaff', '#ffc7e3', '#b7b1ff'];

    function makeStars() {
      const count = Math.max(70, Math.min(180, Math.round((width * height) / 12500)));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 0.25 + Math.random() * 1.05,
        alpha: 0.16 + Math.random() * 0.54,
        phase: Math.random() * Math.PI * 2,
        pulse: 0.25 + Math.random() * 0.85,
        drift: 0.016 + Math.random() * 0.05,
        depth: 0.2 + Math.random() * 0.8,
        color: starColors[Math.floor(Math.random() * starColors.length)]
      }));
    }

    function renderStatic() {
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      for (const star of stars) {
        ctx.globalAlpha = star.alpha;
        ctx.fillStyle = star.color;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      makeStars();
      nextShootingStar = performance.now() + 2800 + Math.random() * 4200;

      if (REDUCED_MOTION.matches) renderStatic();
    }

    function drawShootingStar(now) {
      if (!shootingStar && now > nextShootingStar) {
        const fromLeft = Math.random() > 0.45;
        shootingStar = {
          x: fromLeft ? -80 : width + 80,
          y: height * (0.12 + Math.random() * 0.45),
          vx: fromLeft ? 5.5 + Math.random() * 2.5 : -(5.5 + Math.random() * 2.5),
          vy: 1.4 + Math.random() * 1.4,
          life: 1,
          length: 90 + Math.random() * 90
        };
      }

      if (!shootingStar) return;

      const shot = shootingStar;
      const tailX = shot.x - shot.vx * (shot.length / 7);
      const tailY = shot.y - shot.vy * (shot.length / 7);
      const gradient = ctx.createLinearGradient(tailX, tailY, shot.x, shot.y);
      gradient.addColorStop(0, 'rgba(157, 236, 255, 0)');
      gradient.addColorStop(0.72, 'rgba(157, 236, 255, 0.34)');
      gradient.addColorStop(1, 'rgba(255, 255, 255, 0.9)');

      ctx.globalAlpha = shot.life;
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(shot.x, shot.y);
      ctx.stroke();

      shot.x += shot.vx;
      shot.y += shot.vy;
      shot.life -= 0.009;

      if (shot.life <= 0 || shot.x < -220 || shot.x > width + 220 || shot.y > height + 120) {
        shootingStar = null;
        nextShootingStar = now + 5000 + Math.random() * 7000;
      }
    }

    function frame(now) {
      const delta = lastTime ? Math.min(32, now - lastTime) : 16;
      lastTime = now;

      pointerX += (targetPointerX - pointerX) * 0.035;
      pointerY += (targetPointerY - pointerY) * 0.035;

      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      for (const star of stars) {
        star.y += star.drift * (delta / 16);
        if (star.y > height + 3) {
          star.y = -3;
          star.x = Math.random() * width;
        }

        const twinkle = 0.58 + Math.sin(now * 0.00055 * star.pulse + star.phase) * 0.42;
        const px = star.x + pointerX * star.depth;
        const py = star.y + pointerY * star.depth;

        ctx.globalAlpha = Math.max(0.04, star.alpha * twinkle);
        ctx.fillStyle = star.color;
        ctx.beginPath();
        ctx.arc(px, py, star.radius, 0, Math.PI * 2);
        ctx.fill();

        if (star.radius > 0.95) {
          ctx.globalAlpha = Math.max(0.02, star.alpha * twinkle * 0.22);
          ctx.beginPath();
          ctx.arc(px, py, star.radius * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      drawShootingStar(now);

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      window.requestAnimationFrame(frame);
    }

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', event => {
      targetPointerX = (event.clientX / Math.max(1, width) - 0.5) * 16;
      targetPointerY = (event.clientY / Math.max(1, height) - 0.5) * 10;
    }, { passive: true });

    resize();

    if (!REDUCED_MOTION.matches) {
      window.requestAnimationFrame(frame);
    }
  }

  /* =========================================================
     Boot
     ========================================================= */

  const configReady = window.LuConfig ? window.LuConfig.load() : Promise.resolve(null);

  updateScrollState();
  initStarfield();
  window.addEventListener('load', updateScrollState, { once: true });
  configReady.then(updateScrollState).catch(() => {});
})();

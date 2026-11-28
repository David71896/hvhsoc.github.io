(() => {
  'use strict';

  const STORAGE_TEXT = 'luhvh.config.text';
  const STORAGE_LABEL = 'luhvh.config.label';
  const DEFAULT_PLAYER_NAME = 'None';

  const state = {
    values: Object.create(null),
    source: 'default',
    label: '默认配置',
    text: ''
  };

  function parseIni(text) {
    const values = Object.create(null);
    let section = '';

    for (const rawLine of String(text).split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith(';') || line.startsWith('#')) continue;

      if (line.startsWith('[') && line.endsWith(']')) {
        section = line.slice(1, -1).trim().toLowerCase();
        continue;
      }

      const separator = line.indexOf('=');
      if (separator === -1) continue;

      const key = line.slice(0, separator).trim().toLowerCase();
      const value = line.slice(separator + 1).trim();
      if (!key) continue;

      values[section ? `${section}.${key}` : key] = value;
    }

    return values;
  }

  function has(key) {
    return Object.prototype.hasOwnProperty.call(state.values, key);
  }

  function get(key, fallback = '') {
    return has(key) ? state.values[key] : fallback;
  }

  function normalizePlayerName(value) {
    let name = String(value ?? '').trim();

    if ((name.startsWith('"') && name.endsWith('"')) || (name.startsWith("'") && name.endsWith("'"))) {
      name = name.slice(1, -1).trim();
    }

    return name.replace(/\s+/g, ' ') || DEFAULT_PLAYER_NAME;
  }

  function getPlayerName(slot) {
    const aliases = [
      `players.${slot.key}`,
      `players.${slot.id.toLowerCase()}`,
      `names.${slot.key}`,
      slot.key,
      slot.id.toLowerCase()
    ];

    for (const key of aliases) {
      if (has(key)) return normalizePlayerName(state.values[key]);
    }

    return DEFAULT_PLAYER_NAME;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderInline(value) {
    return escapeHtml(value).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  }

  function applyDom() {
    document.querySelectorAll('[data-config]').forEach(element => {
      const key = element.getAttribute('data-config');
      if (has(key)) element.textContent = state.values[key];
    });

    document.querySelectorAll('[data-config-rich]').forEach(element => {
      const key = element.getAttribute('data-config-rich');
      if (has(key)) element.innerHTML = renderInline(state.values[key]);
    });

    document.querySelectorAll('[data-config-href]').forEach(element => {
      const key = element.getAttribute('data-config-href');
      if (has(key)) element.setAttribute('href', state.values[key]);
    });

    document.querySelectorAll('[data-config-aria]').forEach(element => {
      const key = element.getAttribute('data-config-aria');
      if (has(key)) element.setAttribute('aria-label', state.values[key]);
    });

    document.querySelectorAll('[data-config-copy]').forEach(element => {
      const key = element.getAttribute('data-config-copy');
      if (has(key)) element.setAttribute('data-copy', state.values[key]);
    });
  }

  function saveCached(text, label) {
    try {
      window.localStorage.setItem(STORAGE_TEXT, text);
      window.localStorage.setItem(STORAGE_LABEL, label || '本地 INI');
    } catch (error) {
      // Storage can be unavailable in privacy modes; in-memory config still works.
    }
  }

  function applyText(text, options = {}) {
    const {
      source = 'manual',
      label = '自定义 INI',
      persist = false
    } = options;

    state.text = String(text || '');
    state.values = parseIni(state.text);
    state.source = source;
    state.label = label;

    if (persist) saveCached(state.text, state.label);

    applyDom();
    return state;
  }

  async function load() {
    let text = '';
    let source = 'default';
    let label = '默认配置';

    if (window.location.protocol !== 'file:') {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? window.setTimeout(() => controller.abort(), 2800) : 0;

      try {
        const response = await fetch(`config.ini?t=${Date.now()}`, {
          cache: 'no-store',
          signal: controller ? controller.signal : undefined
        });

        if (response.ok) {
          text = await response.text();
          source = 'server';
          label = 'config.ini';
        }
      } catch (error) {
        // Fall through to the local cache / defaults.
      } finally {
        if (timer) window.clearTimeout(timer);
      }
    }

    if (!text) {
      try {
        text = window.localStorage.getItem(STORAGE_TEXT) || '';
        if (text) {
          source = 'cache';
          label = window.localStorage.getItem(STORAGE_LABEL) || '本地 INI';
        }
      } catch (error) {
        text = '';
      }
    }

    if (text) {
      applyText(text, { source, label, persist: false });
    } else {
      state.text = '';
      state.values = Object.create(null);
      state.source = 'default';
      state.label = '默认配置';
      applyDom();
    }

    return state;
  }

  async function loadFile(file) {
    if (!file) return state;
    const text = await file.text();
    return applyText(text, {
      source: 'file',
      label: file.name || '本地 INI',
      persist: true
    });
  }

  window.LuConfig = {
    load,
    loadFile,
    applyText,
    get,
    has,
    getPlayerName,
    state,
    parseIni
  };
})();

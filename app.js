(() => {
  'use strict';

  /* =========================================================
     Data
     ========================================================= */

  const DEFAULT_PLAYER_NAME = 'None';

  /**
   * Player IDs are stable identity keys. Display names come from config.ini,
   * so duplicate or blank names can never break winner resolution.
   */
  const PLAYER_SLOTS = [
    { id: 'L1', key: 'left_1', side: 'left', seed: 1 },
    { id: 'L2', key: 'left_2', side: 'left', seed: 2 },
    { id: 'L3', key: 'left_3', side: 'left', seed: 3 },
    { id: 'L4', key: 'left_4', side: 'left', seed: 4 },
    { id: 'L5', key: 'left_5', side: 'left', seed: 5 },
    { id: 'L6', key: 'left_6', side: 'left', seed: 6 },
    { id: 'L7', key: 'left_7', side: 'left', seed: 7 },
    { id: 'L8', key: 'left_8', side: 'left', seed: 8 },
    { id: 'R1', key: 'right_1', side: 'right', seed: 9 },
    { id: 'R2', key: 'right_2', side: 'right', seed: 10 },
    { id: 'R3', key: 'right_3', side: 'right', seed: 11 },
    { id: 'R4', key: 'right_4', side: 'right', seed: 12 },
    { id: 'R5', key: 'right_5', side: 'right', seed: 13 },
    { id: 'R6', key: 'right_6', side: 'right', seed: 14 },
    { id: 'R7', key: 'right_7', side: 'right', seed: 15 },
    { id: 'R8', key: 'right_8', side: 'right', seed: 16 }
  ];

  const ROSTER = Object.create(null);
  PLAYER_SLOTS.forEach(slot => {
    ROSTER[slot.id] = {
      id: slot.id,
      name: DEFAULT_PLAYER_NAME,
      seed: slot.seed,
      side: slot.side
    };
  });

  /**
   * 15 matches:
   * 8 qualifier openers + 4 qualifier group finals + 2 semifinals + 1 final.
   * Every right-hand source feeds a target through `next`.
   */
  const MATCHES = [
    { id: 'L-A-1', stage: 'r1', side: 'left',  group: 'A', code: 'A-01', format: 'BO3', players: ['L1', 'L2'], next: 'L-A-F' },
    { id: 'L-A-2', stage: 'r1', side: 'left',  group: 'A', code: 'A-02', format: 'BO3', players: ['L3', 'L4'], next: 'L-A-F' },
    { id: 'L-B-1', stage: 'r1', side: 'left',  group: 'B', code: 'B-01', format: 'BO3', players: ['L5', 'L6'], next: 'L-B-F' },
    { id: 'L-B-2', stage: 'r1', side: 'left',  group: 'B', code: 'B-02', format: 'BO3', players: ['L7', 'L8'], next: 'L-B-F' },

    { id: 'L-A-F', stage: 'r2', side: 'left',  group: 'A', code: 'A-F',  format: 'BO3', sources: ['L-A-1', 'L-A-2'], next: 'L-SF' },
    { id: 'L-B-F', stage: 'r2', side: 'left',  group: 'B', code: 'B-F',  format: 'BO3', sources: ['L-B-1', 'L-B-2'], next: 'L-SF' },
    { id: 'L-SF',  stage: 'sf', side: 'left',  group: 'L', code: 'SF-01', format: '1v1', sources: ['L-A-F', 'L-B-F'], next: 'FINAL' },

    { id: 'R-C-1', stage: 'r1', side: 'right', group: 'C', code: 'C-01', format: 'BO3', players: ['R1', 'R2'], next: 'R-C-F' },
    { id: 'R-C-2', stage: 'r1', side: 'right', group: 'C', code: 'C-02', format: 'BO3', players: ['R3', 'R4'], next: 'R-C-F' },
    { id: 'R-D-1', stage: 'r1', side: 'right', group: 'D', code: 'D-01', format: 'BO3', players: ['R5', 'R6'], next: 'R-D-F' },
    { id: 'R-D-2', stage: 'r1', side: 'right', group: 'D', code: 'D-02', format: 'BO3', players: ['R7', 'R8'], next: 'R-D-F' },

    { id: 'R-C-F', stage: 'r2', side: 'right', group: 'C', code: 'C-F',  format: 'BO3', sources: ['R-C-1', 'R-C-2'], next: 'R-SF' },
    { id: 'R-D-F', stage: 'r2', side: 'right', group: 'D', code: 'D-F',  format: 'BO3', sources: ['R-D-1', 'R-D-2'], next: 'R-SF' },
    { id: 'R-SF',  stage: 'sf', side: 'right', group: 'R', code: 'SF-02', format: '1v1', sources: ['R-C-F', 'R-D-F'], next: 'FINAL' },

    { id: 'FINAL', stage: 'final', side: 'center', group: 'F', code: 'GRAND FINAL', format: 'BO1', sources: ['L-SF', 'R-SF'], next: null }
  ];

  const MATCH_BY_ID = new Map(MATCHES.map(m => [m.id, m]));

  const COLUMNS = [
    { key: 'left-r1',  side: 'left',  stage: 'r1',    label: '海选 · R1',  en: 'QUALIFIER',    filter: m => m.side === 'left'  && m.stage === 'r1' },
    { key: 'left-r2',  side: 'left',  stage: 'r2',    label: '海选 · 组决', en: 'GROUP FINAL',  filter: m => m.side === 'left'  && m.stage === 'r2' },
    { key: 'left-sf',  side: 'left',  stage: 'sf',    label: '半决赛',      en: 'SEMIFINAL · 1v1', filter: m => m.side === 'left' && m.stage === 'sf' },
    { key: 'final',    side: 'center', stage: 'final', label: '决赛',       en: 'GRAND FINAL · BO1', filter: m => m.stage === 'final' },
    { key: 'right-sf', side: 'right', stage: 'sf',    label: '半决赛',      en: 'SEMIFINAL · 1v1', filter: m => m.side === 'right' && m.stage === 'sf' },
    { key: 'right-r2', side: 'right', stage: 'r2',    label: '海选 · 组决', en: 'GROUP FINAL',  filter: m => m.side === 'right' && m.stage === 'r2' },
    { key: 'right-r1', side: 'right', stage: 'r1',    label: '海选 · R1',  en: 'QUALIFIER',    filter: m => m.side === 'right' && m.stage === 'r1' }
  ];

  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');
  const DEBUG_INI = new URLSearchParams(window.location.search).get('debug') === '67ini';

  if (DEBUG_INI) document.documentElement.classList.add('debug-ini');

  /* =========================================================
     DOM handles
     ========================================================= */

  const columnsEl = document.getElementById('columns');
  const roundLabelsEl = document.getElementById('roundLabels');
  const bracketScrollEl = document.getElementById('bracketScroll');
  const bracketCanvasEl = document.getElementById('bracketCanvas');
  const bracketShellEl = document.querySelector('.bracket-shell');
  const linksEl = document.getElementById('links');
  const progressRailEl = document.getElementById('progressRail');
  const progressCountEl = document.getElementById('progressCount');
  const demoBtn = document.getElementById('demoBtn');
  const resetBtn = document.getElementById('resetBtn');
  const configBtn = document.getElementById('configBtn');
  const configFile = document.getElementById('configFile');
  const configStateEl = document.getElementById('configState');
  const configStateText = document.getElementById('configStateText');
  const championEl = document.getElementById('champion');
  const championNameEl = document.getElementById('championName');
  const qualifierWinnersEl = document.getElementById('qualifierWinners');
  const semifinalWinnersEl = document.getElementById('semifinalWinners');
  const finalWinnerEl = document.getElementById('finalWinner');
  const copyBtn = document.getElementById('copyBtn');
  const toastEl = document.getElementById('toast');
  const confettiLayer = document.getElementById('confettiLayer');
  const mobileBracketNav = document.getElementById('mobileBracketNav');

  const cardById = new Map();
  const slotByKey = new Map();
  const linkByMatch = new Map();

  let championShown = null;
  let toastTimer = 0;
  let linkFrame = 0;
  let demoTimer = 0;
  let demoRunning = false;
  let demoToken = 0;
  let centeredOnce = false;

  const liveRegion = document.createElement('div');
  liveRegion.className = 'sr-only';
  liveRegion.setAttribute('aria-live', 'polite');
  liveRegion.setAttribute('aria-atomic', 'true');
  document.body.appendChild(liveRegion);

  /* =========================================================
     Bracket model helpers
     ========================================================= */

  const padSeed = seed => String(seed).padStart(2, '0');

  function updateConfigState(label, loaded) {
    if (!configStateEl) return;
    configStateEl.classList.toggle('is-loaded', Boolean(loaded));
    if (configStateText) configStateText.textContent = `名单：${label}`;
  }

  function syncRosterFromConfig() {
    if (!window.LuConfig) return 0;

    let configured = 0;
    PLAYER_SLOTS.forEach(slot => {
      const name = window.LuConfig.getPlayerName(slot);
      ROSTER[slot.id].name = name;
      if (name !== DEFAULT_PLAYER_NAME) configured += 1;
    });

    refreshBracket();
    return configured;
  }

  async function loadPlayerConfig() {
    if (!window.LuConfig) {
      updateConfigState('默认 None', false);
      return;
    }

    const state = await window.LuConfig.load();
    syncRosterFromConfig();

    const label = state.source === 'server'
      ? 'config.ini'
      : state.source === 'default'
        ? '默认 None'
        : state.label;

    updateConfigState(label, state.source !== 'default');
  }

  async function loadConfigFile(file) {
    if (!file) return;

    try {
      if (!window.LuConfig) throw new Error('Config loader unavailable');
      const state = await window.LuConfig.loadFile(file);
      syncRosterFromConfig();
      resetBracket(false);
      updateConfigState(state.label, true);
      showToast(`已载入配置：${file.name || 'config.ini'}`);
      announce(`已载入 ${file.name || 'config.ini'} 配置`);
    } catch (error) {
      showToast('INI 文件读取失败');
    }
  }

  function resolveSlot(match, index) {
    if (match.players) {
      const key = match.players[index];
      return key ? ROSTER[key] : null;
    }
    const source = MATCH_BY_ID.get(match.sources[index]);
    return source ? resolveWinner(source) : null;
  }

  function resolveWinner(match) {
    if (!match || !match.winner) return null;
    const a = resolveSlot(match, 0);
    if (a && a.id === match.winner) return a;
    const b = resolveSlot(match, 1);
    if (b && b.id === match.winner) return b;
    return null;
  }

  function normalizeWinners() {
    let changed = true;
    let guard = 0;

    while (changed && guard < MATCHES.length + 2) {
      changed = false;
      guard += 1;

      for (const match of MATCHES) {
        if (!match.winner) continue;
        const a = resolveSlot(match, 0);
        const b = resolveSlot(match, 1);
        const stillValid = (a && a.id === match.winner) || (b && b.id === match.winner);
        if (!stillValid) {
          match.winner = null;
          changed = true;
        }
      }
    }
  }

  function decidedCount() {
    return MATCHES.reduce((total, match) => total + (resolveWinner(match) ? 1 : 0), 0);
  }

  function stageLabel(match) {
    return {
      r1: '海选第一轮',
      r2: '海选组决赛',
      sf: '半决赛',
      final: '决赛'
    }[match.stage] || '比赛';
  }

  /* =========================================================
     Build bracket DOM
     ========================================================= */

  function buildRoundLabels() {
    const fragment = document.createDocumentFragment();

    COLUMNS.forEach(col => {
      const label = document.createElement('span');
      label.className = 'round-label' + (col.stage === 'final' ? ' round-label--final' : '');
      label.innerHTML = `<span>${col.label}</span><em>${col.en}</em>`;
      fragment.appendChild(label);
    });

    roundLabelsEl.replaceChildren(fragment);
  }

  function buildColumns() {
    let cardIndex = 0;

    COLUMNS.forEach(col => {
      const round = document.createElement('div');
      round.className = `round round--${col.stage}`;
      round.dataset.side = col.side;

      MATCHES.filter(col.filter).forEach(match => {
        const card = createMatchCard(match, cardIndex);
        cardIndex += 1;
        round.appendChild(card);
      });

      columnsEl.appendChild(round);
    });
  }

  function createMatchCard(match, cardIndex) {
    const card = document.createElement('article');
    card.className = `match match--${match.stage}`;
    card.dataset.id = match.id;
    card.dataset.side = match.side;
    card.style.setProperty('--i', String(cardIndex));

    const head = document.createElement('div');
    head.className = 'match-head';

    const code = document.createElement('span');
    code.className = 'match-code';
    code.textContent = match.code;

    const format = document.createElement('span');
    format.className = 'match-format';
    format.textContent = match.format;

    head.append(code, format);

    const slots = document.createElement('div');
    slots.className = 'slots';

    for (let i = 0; i < 2; i += 1) {
      const slot = document.createElement('div');
      slot.className = 'slot';
      slot.dataset.slot = String(i);
      slot.dataset.player = '';

      const seed = document.createElement('span');
      seed.className = 'seed';
      seed.textContent = '—';

      const name = document.createElement('span');
      name.className = 'slot-name';
      name.textContent = 'TBD';

      const mark = document.createElement('span');
      mark.className = 'slot-mark';
      mark.setAttribute('aria-hidden', 'true');

      slot.append(seed, name, mark);
      slots.appendChild(slot);
      slotByKey.set(`${match.id}:${i}`, slot);
    }

    card.append(head, slots);
    cardById.set(match.id, card);
    return card;
  }

  /* =========================================================
     Refresh UI
     ========================================================= */

  function refreshBracket(pick) {
    normalizeWinners();

    MATCHES.forEach(refreshCard);
    updateProgress();
    updateChampion();
    updateResultSummary();
    refreshLinks();

    if (pick) markPick(pick.id, pick.slot);
  }

  function refreshCard(match) {
    const card = cardById.get(match.id);
    if (!card) return;

    const a = resolveSlot(match, 0);
    const b = resolveSlot(match, 1);
    const winner = resolveWinner(match);
    const players = [a, b];

    for (let i = 0; i < 2; i += 1) {
      const slot = slotByKey.get(`${match.id}:${i}`);
      const player = players[i];
      const seedEl = slot.querySelector('.seed');
      const nameEl = slot.querySelector('.slot-name');
      const isWinner = Boolean(winner && player && winner.id === player.id);
      const isLoser = Boolean(winner && player && winner.id !== player.id);

      slot.classList.toggle('is-empty', !player);
      slot.classList.toggle('is-winner', isWinner);
      slot.classList.toggle('is-loser', isLoser);
      slot.dataset.player = player ? player.id : '';

      if (player) {
        seedEl.textContent = padSeed(player.seed);
        nameEl.textContent = player.name;
        slot.tabIndex = 0;
        slot.setAttribute(
          'aria-label',
          `${player.name}，${padSeed(player.seed)}号种子${isWinner ? '，已晋级' : ''}`
        );
        slot.title = isWinner
          ? `${player.name} · 已晋级`
          : `${player.name} · ${padSeed(player.seed)}号种子`;
      } else {
        seedEl.textContent = '—';
        nameEl.textContent = 'TBD';
        slot.removeAttribute('tabindex');
        slot.removeAttribute('aria-label');
        slot.title = '待定';
      }
    }

    card.classList.toggle('is-decided', Boolean(winner));
    card.dataset.winner = winner ? winner.name : '';
    card.setAttribute(
      'aria-label',
      `${stageLabel(match)} ${match.code}，${a ? a.name : '待定'} 对阵 ${b ? b.name : '待定'}`
    );
  }

  function markPick(matchId, slotIndex) {
    const button = slotByKey.get(`${matchId}:${slotIndex}`);
    if (!button) return;

    button.classList.remove('just-picked');
    void button.offsetWidth;
    button.classList.add('just-picked');
    window.setTimeout(() => button.classList.remove('just-picked'), 560);
  }

  function buildProgressRail() {
    const fragment = document.createDocumentFragment();

    MATCHES.forEach(match => {
      const segment = document.createElement('span');
      segment.dataset.side = match.side;
      segment.dataset.match = match.id;
      fragment.appendChild(segment);
    });

    progressRailEl.replaceChildren(fragment);
  }

  function updateProgress() {
    const total = MATCHES.length;
    const count = decidedCount();

    progressCountEl.innerHTML = `${String(count).padStart(2, '0')}<small>/${total}</small>`;

    MATCHES.forEach((match, index) => {
      const segment = progressRailEl.children[index];
      if (segment) {
        segment.classList.toggle('is-filled', Boolean(resolveWinner(match)));
      }
    });
  }

  function setWinnerSummary(element, matchIds, configKey) {
    if (!element) return;

    const configured = window.LuConfig ? window.LuConfig.get(configKey, '').trim() : '';
    const usesAuto = !configured || configured.toLowerCase() === 'auto' || configured === '自动';
    let text = configured;

    if (usesAuto) {
      const winners = matchIds.map(id => resolveWinner(MATCH_BY_ID.get(id)));
      const decided = winners.filter(Boolean);

      if (!decided.length) {
        text = '待定';
      } else if (decided.length === winners.length && decided.every(player => player.name === DEFAULT_PLAYER_NAME)) {
        text = DEFAULT_PLAYER_NAME;
      } else {
        text = winners.map(player => (player ? player.name : '待定')).join(' / ');
      }
    }

    element.textContent = text;
    element.title = text;
  }

  function updateResultSummary() {
    setWinnerSummary(
      qualifierWinnersEl,
      ['L-A-F', 'L-B-F', 'R-C-F', 'R-D-F'],
      'winners.qualifier'
    );
    setWinnerSummary(
      semifinalWinnersEl,
      ['L-SF', 'R-SF'],
      'winners.semifinal'
    );
    setWinnerSummary(
      finalWinnerEl,
      ['FINAL'],
      'winners.final'
    );
  }

  function updateChampion() {
    const finalMatch = MATCH_BY_ID.get('FINAL');
    const winner = resolveWinner(finalMatch);

    if (!winner) {
      if (championShown !== null) {
        championShown = null;
        championEl.hidden = true;
        championEl.classList.remove('is-visible');
        confettiLayer.replaceChildren();
      }
      return;
    }

    if (championShown === winner.id) return;

    championShown = winner.id;
    championNameEl.textContent = winner.name;
    championEl.hidden = false;
    championEl.classList.add('is-visible');
    announce(`冠军诞生：${winner.name}`);
    burstConfetti();

    if (window.matchMedia('(max-width: 760px)').matches && bracketScrollEl.scrollWidth > bracketScrollEl.clientWidth + 4) {
      window.setTimeout(() => jumpBracket('final'), 420);
    }
  }

  function refreshLinks() {
    linkByMatch.forEach((group, matchId) => {
      const match = MATCH_BY_ID.get(matchId);
      group.classList.toggle('is-active', Boolean(match && resolveWinner(match)));
    });
  }

  /* =========================================================
     SVG bracket connectors
     ========================================================= */

  function buildConnectorPath(x1, y1, x2, y2) {
    const goingRight = x2 >= x1;
    const dx = Math.abs(x2 - x1);
    const dy = Math.abs(y2 - y1);

    if (dy < 1) {
      return `M ${x1.toFixed(2)} ${y1.toFixed(2)} H ${x2.toFixed(2)}`;
    }

    const mid = x1 + (goingRight ? 1 : -1) * Math.max(10, dx * 0.5);
    const radius = Math.min(8, dy / 2, dx / 2);
    const direction = y2 > y1 ? 1 : -1;
    const firstEnd = mid - (goingRight ? radius : -radius);
    const secondStart = mid + (goingRight ? radius : -radius);

    return [
      `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
      `H ${firstEnd.toFixed(2)}`,
      `Q ${mid.toFixed(2)} ${y1.toFixed(2)} ${mid.toFixed(2)} ${(y1 + direction * radius).toFixed(2)}`,
      `V ${(y2 - direction * radius).toFixed(2)}`,
      `Q ${mid.toFixed(2)} ${y2.toFixed(2)} ${secondStart.toFixed(2)} ${y2.toFixed(2)}`,
      `H ${x2.toFixed(2)}`
    ].join(' ');
  }

  function drawLinks() {
    if (!columnsEl.children.length) return;

    const canvasRect = bracketCanvasEl.getBoundingClientRect();
    const width = bracketCanvasEl.clientWidth;
    const height = bracketCanvasEl.clientHeight;

    if (!width || !height) return;

    linksEl.setAttribute('viewBox', `0 0 ${width} ${height}`);
    linksEl.setAttribute('width', String(width));
    linksEl.setAttribute('height', String(height));

    const fragment = document.createDocumentFragment();
    linkByMatch.clear();
    let linkIndex = 0;

    for (const match of MATCHES) {
      if (!match.next) continue;

      const sourceCard = cardById.get(match.id);
      const targetCard = cardById.get(match.next);
      if (!sourceCard || !targetCard) continue;

      const sourceRect = sourceCard.getBoundingClientRect();
      const targetRect = targetCard.getBoundingClientRect();
      const sourceCenterX = sourceRect.left + sourceRect.width / 2;
      const targetCenterX = targetRect.left + targetRect.width / 2;
      const goingRight = targetCenterX >= sourceCenterX;

      const x1 = (goingRight ? sourceRect.right : sourceRect.left) - canvasRect.left;
      const x2 = (goingRight ? targetRect.left : targetRect.right) - canvasRect.left;
      const y1 = sourceRect.top + sourceRect.height / 2 - canvasRect.top;
      const y2 = targetRect.top + targetRect.height / 2 - canvasRect.top;
      const pathData = buildConnectorPath(x1, y1, x2, y2);

      const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      group.setAttribute('class', `link link--${match.next === 'FINAL' ? 'final' : match.side}`);
      group.dataset.from = match.id;

      const base = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      base.setAttribute('class', 'link-base');
      base.setAttribute('d', pathData);
      base.style.setProperty('--link-i', String(linkIndex));

      const glow = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      glow.setAttribute('class', 'link-glow');
      glow.setAttribute('d', pathData);

      group.append(base, glow);
      fragment.appendChild(group);
      linkByMatch.set(match.id, group);
      linkIndex += 1;
    }

    linksEl.replaceChildren(fragment);
    refreshLinks();
  }

  function scheduleLinkDraw() {
    window.cancelAnimationFrame(linkFrame);
    linkFrame = window.requestAnimationFrame(drawLinks);
  }

  function updateScrollableState() {
    if (!bracketShellEl) return;
    const scrollable = bracketScrollEl.scrollWidth > bracketScrollEl.clientWidth + 4;
    bracketShellEl.classList.toggle('is-scrollable', scrollable);
  }

  function finalScrollLeft() {
    const finalCard = cardById.get('FINAL');
    if (!finalCard) return 0;

    const scrollRect = bracketScrollEl.getBoundingClientRect();
    const cardRect = finalCard.getBoundingClientRect();
    const max = bracketScrollEl.scrollWidth - bracketScrollEl.clientWidth;
    const offset = cardRect.left + cardRect.width / 2 - scrollRect.left - scrollRect.width / 2;
    return Math.max(0, Math.min(max, bracketScrollEl.scrollLeft + offset));
  }

  function setMobileNav(target) {
    if (!mobileBracketNav) return;
    mobileBracketNav.querySelectorAll('button').forEach(button => {
      button.classList.toggle('is-active', button.dataset.jump === target);
    });
  }

  function jumpBracket(target) {
    const max = bracketScrollEl.scrollWidth - bracketScrollEl.clientWidth;
    if (max <= 0) return;

    let left = finalScrollLeft();
    if (target === 'start') left = 0;
    if (target === 'end') left = max;

    centeredOnce = true;
    setMobileNav(target);
    bracketScrollEl.scrollTo({
      left,
      behavior: REDUCED_MOTION.matches ? 'auto' : 'smooth'
    });
  }

  function centerBracket() {
    if (centeredOnce) return;
    if (bracketScrollEl.scrollWidth <= bracketScrollEl.clientWidth + 24) return;

    bracketScrollEl.scrollLeft = finalScrollLeft();
    centeredOnce = true;
    setMobileNav('final');
  }

  function inferMobileNav() {
    const max = bracketScrollEl.scrollWidth - bracketScrollEl.clientWidth;
    if (max <= 0) return;

    const position = bracketScrollEl.scrollLeft;
    if (position < max * 0.25) {
      setMobileNav('start');
    } else if (position > max * 0.75) {
      setMobileNav('end');
    } else {
      setMobileNav('final');
    }
  }

  /* =========================================================
     Reset / INI-only result playback
     ========================================================= */

  function clearBracket() {
    MATCHES.forEach(match => {
      match.winner = null;
    });
    championShown = null;
    championEl.hidden = true;
    championEl.classList.remove('is-visible');
    confettiLayer.replaceChildren();
    refreshBracket();
  }

  function setDemoButton(running) {
    if (!demoBtn) return;
    const label = demoBtn.querySelector('span');
    demoBtn.disabled = running;
    demoBtn.classList.toggle('is-running', running);
    if (label) label.textContent = running ? '演示中' : '演示赛果';
    demoBtn.setAttribute('aria-label', running ? '正在演示 INI 赛果' : '按 config.ini 配置演示赛果');
  }

  function cancelDemo() {
    demoToken += 1;
    window.clearTimeout(demoTimer);
    demoTimer = 0;
    demoRunning = false;
    setDemoButton(false);
  }

  function demoValueFor(match) {
    if (!window.LuConfig) return '';

    const keys = [
      `demo.${match.code.toLowerCase()}`,
      `demo.${match.id.toLowerCase()}`
    ];

    const rawValue = keys
      .map(key => window.LuConfig.get(key, '').trim())
      .find(value => value) || '';

    if (!rawValue || rawValue.toLowerCase() === 'auto') return '';
    return rawValue.replace(/^["']|["']$/g, '').trim();
  }

  function hasDemoConfiguration() {
    return MATCHES.some(match => Boolean(demoValueFor(match)));
  }

  function resolveDemoWinner(match) {
    const raw = demoValueFor(match);
    if (!raw) return null;

    const a = resolveSlot(match, 0);
    const b = resolveSlot(match, 1);
    if (!a || !b) return null;

    const value = raw.toLowerCase();
    const slot = PLAYER_SLOTS.find(item =>
      item.key.toLowerCase() === value || item.id.toLowerCase() === value
    );

    if (slot) {
      if (a.id === slot.id) return { player: a, index: 0 };
      if (b.id === slot.id) return { player: b, index: 1 };
    }

    if (a.name.toLowerCase() === value) return { player: a, index: 0 };
    if (b.name.toLowerCase() === value) return { player: b, index: 1 };

    return null;
  }

  function startDemo() {
    if (demoRunning) return;

    if (!hasDemoConfiguration()) {
      showToast('config.ini 尚未配置演示胜者');
      announce('config.ini 尚未配置演示胜者，演示已取消');
      return;
    }

    clearBracket();
    demoToken += 1;
    const token = demoToken;
    demoRunning = true;
    setDemoButton(true);
    announce('开始按 INI 配置演示赛果');

    const stageOrder = { r1: 0, r2: 1, sf: 2, final: 3 };
    const orderedMatches = MATCHES
      .map((match, index) => ({ match, index }))
      .sort((left, right) => {
        const stageDiff = (stageOrder[left.match.stage] || 0) - (stageOrder[right.match.stage] || 0);
        return stageDiff || left.index - right.index;
      })
      .map(item => item.match);

    let cursor = 0;
    let applied = 0;

    const step = () => {
      if (token !== demoToken) return;

      if (cursor >= orderedMatches.length) {
        demoRunning = false;
        setDemoButton(false);
        const champion = resolveWinner(MATCH_BY_ID.get('FINAL'));
        const message = applied > 0
          ? `INI 赛果演示完毕 · ${applied}/15 场`
          : 'INI 赛果无法执行，请检查选手名或槽位';

        showToast(message);
        announce(champion ? `${message}，冠军 ${champion.name}` : message);
        return;
      }

      const match = orderedMatches[cursor];
      cursor += 1;

      if (!demoValueFor(match)) {
        demoTimer = window.setTimeout(step, 35);
        return;
      }

      const pick = resolveDemoWinner(match);

      if (pick) {
        match.winner = pick.player.id;
        normalizeWinners();
        refreshBracket({ id: match.id, slot: pick.index });
        applied += 1;
        demoTimer = window.setTimeout(step, 350);
      } else {
        demoTimer = window.setTimeout(step, 70);
      }
    };

    step();
  }

  function resetBracket(showMessage = true) {
    cancelDemo();
    clearBracket();
    announce('赛程已重置');
    if (showMessage) showToast('赛程已重置');
  }

  demoBtn.addEventListener('click', startDemo);
  resetBtn.addEventListener('click', () => resetBracket(true));

  /* =========================================================
     Toast / copy / announcement
     ========================================================= */

  function showToast(message) {
    window.clearTimeout(toastTimer);
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    toastTimer = window.setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 2200);
  }

  function announce(message) {
    liveRegion.textContent = '';
    window.setTimeout(() => {
      liveRegion.textContent = message;
    }, 20);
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

  async function copyGroupNumber() {
    const value = copyBtn.dataset.copy || '1135816845';

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
        showToast('QQ群号已复制');
        return;
      }
    } catch (error) {
      // Fall through to the legacy path for file:// and restricted contexts.
    }

    if (fallbackCopy(value)) {
      showToast('QQ群号已复制');
    } else {
      showToast('群号：1135816845');
    }
  }

  copyBtn.addEventListener('click', copyGroupNumber);

  /* =========================================================
     Confetti
     ========================================================= */

  function burstConfetti() {
    if (REDUCED_MOTION.matches) return;

    const colors = ['#ffd27a', '#f3a83e', '#3ddcff', '#8e7bff', '#ff54b5', '#f5fbff'];

    for (let i = 0; i < 34; i += 1) {
      const piece = document.createElement('i');
      const angle = (Math.PI * 2 * i) / 34 + Math.random() * 0.45;
      const distance = 90 + Math.random() * 300;

      piece.className = 'confetti';
      piece.style.background = colors[i % colors.length];
      piece.style.width = `${3 + Math.random() * 4}px`;
      piece.style.height = `${6 + Math.random() * 7}px`;
      piece.style.setProperty('--x', `${Math.cos(angle) * distance}px`);
      piece.style.setProperty('--y', `${Math.sin(angle) * distance + 100}px`);
      piece.style.setProperty('--r', `${Math.random() * 900 - 450}deg`);
      piece.style.setProperty('--delay', `${Math.random() * 0.12}s`);
      piece.style.opacity = '0';

      confettiLayer.appendChild(piece);
      window.setTimeout(() => piece.remove(), 2300);
    }
  }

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
      const count = Math.max(80, Math.min(190, Math.round((width * height) / 11500)));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 0.25 + Math.random() * 1.05,
        alpha: 0.16 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        pulse: 0.25 + Math.random() * 0.85,
        drift: 0.018 + Math.random() * 0.055,
        depth: 0.2 + Math.random() * 0.8,
        color: starColors[Math.floor(Math.random() * starColors.length)]
      }));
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
      nextShootingStar = performance.now() + 2600 + Math.random() * 4200;

      if (REDUCED_MOTION.matches) {
        renderStatic();
      }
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
      gradient.addColorStop(0.72, 'rgba(157, 236, 255, 0.35)');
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

  function init() {
    buildRoundLabels();
    buildColumns();
    buildProgressRail();
    refreshBracket();
    drawLinks();
    updateScrollableState();

    window.requestAnimationFrame(() => {
      document.body.classList.remove('is-loading');
      updateScrollableState();

      if (window.matchMedia('(max-width: 760px)').matches) {
        bracketScrollEl.scrollLeft = 0;
        centeredOnce = true;
        setMobileNav('start');
      } else {
        centerBracket();
      }
    });

    window.setTimeout(() => {
      drawLinks();
      centerBracket();
    }, 1500);

    bracketCanvasEl.addEventListener('animationend', event => {
      if (event.animationName === 'bracketReveal') drawLinks();
    });

    window.addEventListener('load', () => {
      drawLinks();
      window.setTimeout(centerBracket, 80);
    }, { once: true });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(drawLinks).catch(() => {});
    }

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(scheduleLinkDraw);
      observer.observe(bracketCanvasEl);
    } else {
      window.addEventListener('resize', scheduleLinkDraw, { passive: true });
    }

    window.addEventListener('resize', () => {
      updateScrollableState();
      scheduleLinkDraw();
    }, { passive: true });

    if (mobileBracketNav) {
      mobileBracketNav.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        jumpBracket(button.dataset.jump);
      });
    }

    let navFrame = 0;
    bracketScrollEl.addEventListener('scroll', () => {
      if (navFrame) return;
      navFrame = window.requestAnimationFrame(() => {
        navFrame = 0;
        inferMobileNav();
      });
    }, { passive: true });

    REDUCED_MOTION.addEventListener?.('change', scheduleLinkDraw);

    if (configBtn && configFile) {
      configBtn.addEventListener('click', () => configFile.click());
      configFile.addEventListener('change', async () => {
        const [file] = configFile.files || [];
        await loadConfigFile(file);
        configFile.value = '';
      });
    }

    loadPlayerConfig();
    initStarfield();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();

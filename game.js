/* game.js
 * 헤이맨을 찾아라! - 메인 게임 로직
 * - 화면을 JS에서 동적으로 생성(HTML 의존 최소화)
 * - data.js(ESM)에서 데이터 import
 */

import {
  ASSETS,
  MEMBERS,
  LOCATIONS,
  ENCOUNTER_WEIGHTS,
  BATTLE,
  COUNTERS,
  MOVES,
  EXPLORE_RULES,
} from "./data.js";

/* =========================
   Utils
========================= */
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

function preloadImages(paths = []) {
  paths.forEach((src) => {
    const img = new Image();
    img.src = src;
  });
}

function weightedPick(entries) {
  // entries: Array<{id, w}>
  const total = entries.reduce((s, e) => s + e.w, 0);
  if (total <= 0) return null;
  let r = Math.random() * total;
  for (const e of entries) {
    r -= e.w;
    if (r <= 0) return e.id;
  }
  return entries[entries.length - 1]?.id ?? null;
}

function pickMovesForTurn(memberId) {
  const pool = MOVES[memberId];
  const good = pool.filter((m) => m.preference === "love" || m.preference === "like");
  const bad = pool.filter((m) => m.preference === "dislike" || m.preference === "hate");
  const neutral = pool.filter((m) => m.preference === "neutral");

  const picks = [];

  // 규칙: good 1개 이상
  if (BATTLE.offerGuarantee.atLeastOneGood && good.length > 0) {
    picks.push(good[Math.floor(Math.random() * good.length)]);
  }

  // 규칙: bad 1개 이상
  if (BATTLE.offerGuarantee.atLeastOneBad && bad.length > 0) {
    let b;
    do {
      b = bad[Math.floor(Math.random() * bad.length)];
    } while (picks.includes(b) && bad.length > 1);
    picks.push(b);
  }

  // 나머지 채우기(중복 없이)
  const rest = pool.filter((m) => !picks.includes(m));
  while (picks.length < BATTLE.offerPerTurn && rest.length > 0) {
    const idx = Math.floor(Math.random() * rest.length);
    picks.push(rest.splice(idx, 1)[0]);
  }

  // 혹시 3개 다 good 또는 3개 다 bad로 우연히 구성되는 걸 방지
  const allGood = picks.every((m) => m.preference === "love" || m.preference === "like");
  const allBad = picks.every((m) => m.preference === "dislike" || m.preference === "hate");

  if (BATTLE.offerGuarantee.neverAllGood && allGood && bad.length > 0) {
    // 마지막 하나를 bad로 교체
    picks[picks.length - 1] = bad[Math.floor(Math.random() * bad.length)];
  }
  if (BATTLE.offerGuarantee.neverAllBad && allBad && good.length > 0) {
    // 마지막 하나를 good으로 교체
    picks[picks.length - 1] = good[Math.floor(Math.random() * good.length)];
  }

  // 표시용으로 섞기
  for (let i = picks.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [picks[i], picks[j]] = [picks[j], picks[i]];
  }

  return picks;
}

/* =========================
   Audio (옵션)
   - 브라우저 정책상 첫 사용자 입력 후 재생 가능
========================= */
const AudioBus = (() => {
  let unlocked = false;

  // 파일 경로는 네가 assets/audio 쪽에 맞춰 바꿔도 됨
  const sounds = {
    click: new Audio("assets/audio/sfx_click.mp3"),
    encounter: new Audio("assets/audio/sfx_encounter.mp3"),
    win: new Audio("assets/audio/sfx_win.mp3"),
    lose: new Audio("assets/audio/sfx_lose.mp3"),
    bgm: new Audio("assets/audio/bgm_main.mp3"),
  };

  // 기본 설정
  sounds.bgm.loop = true;
  sounds.bgm.volume = 0.4;
  sounds.click.volume = 0.7;
  sounds.encounter.volume = 0.7;
  sounds.win.volume = 0.8;
  sounds.lose.volume = 0.8;

  function unlock() {
    if (unlocked) return;
    unlocked = true;

    // iOS/모바일에서 unlock 위해 아주 짧게 play/pause
    Object.values(sounds).forEach((a) => {
      try {
        a.play().then(() => a.pause()).catch(() => {});
      } catch {}
    });
  }

  function play(name) {
    if (!unlocked) return;
    const a = sounds[name];
    if (!a) return;
    try {
      a.currentTime = 0;
      a.play().catch(() => {});
    } catch {}
  }

  function bgmStart() {
    if (!unlocked) return;
    try {
      sounds.bgm.play().catch(() => {});
    } catch {}
  }

  function bgmStop() {
    try {
      sounds.bgm.pause();
      sounds.bgm.currentTime = 0;
    } catch {}
  }

  return { unlock, play, bgmStart, bgmStop, get unlocked() { return unlocked; } };
})();

/* =========================
   Game State
========================= */
const State = {
  screen: "title", // title | map | shop | battle | ending | gameover
  playerHp: BATTLE.playerHpStart,

  // 멤버 포획 여부
  captured: {
    doyoung: false,
    isem: false,
    terry: false,
    suho: false,
  },

  // 방문 잠금(기본: 방문 후 재진입 불가)
  lockedLocations: new Set(), // locationId

  // 방금 들어갔던 가게(멤버 도망 시 1곳만 막기용)
  lastEnteredLocationId: null,

  // 현재 상점/멤버
  currentLocationId: null,
  currentMemberId: null,

  // 배틀 중 호감도
  affection: BATTLE.affectionStart,
};

/* =========================
   UI Builder
========================= */
const root = document.createElement("div");
root.id = "app";
document.body.appendChild(root);

// 최소 스타일(네 style.css가 있어도 충돌 거의 없게 아주 기본만)
const baseStyle = document.createElement("style");
baseStyle.textContent = `
  html, body { height: 100%; margin: 0; }
  body { background: #111; font-family: system-ui, -apple-system, "Noto Sans KR", sans-serif; }
  #app { height: 100%; display: flex; align-items: center; justify-content: center; }
  .screen { width: min(420px, 100vw); height: 100vh; max-height: 900px; position: relative; overflow: hidden; background: #000; }
  .full { position:absolute; inset:0; }
  .center { display:flex; align-items:center; justify-content:center; }
  .btn { user-select:none; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.08); color:#fff; padding: 14px 14px; border-radius: 12px; text-align:center; font-weight: 700; cursor:pointer; }
  .btn:active { transform: translateY(1px) scale(0.99); }
  .btn[disabled] { opacity:0.45; pointer-events:none; }
  .toast { position:absolute; left:50%; bottom: 20px; transform: translateX(-50%); background: rgba(0,0,0,0.75); color:#fff; padding: 10px 12px; border-radius: 10px; font-size: 14px; max-width: 90%; text-align:center; }
  .fade { animation: fadeIn 180ms ease-out; }
  @keyframes fadeIn { from {opacity:0; transform: translate(-50%, 6px);} to {opacity:1; transform: translate(-50%, 0);} }
`;
document.head.appendChild(baseStyle);

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

function clearRoot() {
  root.innerHTML = "";
}

function showToast(screenEl, msg) {
  const t = el("div", "toast fade", msg);
  screenEl.appendChild(t);
  setTimeout(() => t.remove(), 1400);
}

/* =========================
   Render: Title
========================= */
function renderTitle() {
  State.screen = "title";
  clearRoot();

  const screen = el("div", "screen");
  root.appendChild(screen);

  // 배경
  const bg = el("div", "full");
  bg.style.background = "#000";
  screen.appendChild(bg);

  // 타이틀 이미지
  const titleImg = new Image();
  titleImg.src = ASSETS.ui.title;
  titleImg.className = "full";
  titleImg.style.objectFit = "contain";
  titleImg.style.padding = "22px 16px";
  screen.appendChild(titleImg);

  // START 버튼
  const startBtn = el("div", "btn", "START");
  startBtn.style.position = "absolute";
  startBtn.style.left = "50%";
  startBtn.style.bottom = "18%";
  startBtn.style.transform = "translateX(-50%)";
  startBtn.style.width = "70%";
  startBtn.style.maxWidth = "320px";
  screen.appendChild(startBtn);

  // 첫 클릭으로 오디오 unlock + BGM 시작 + 컷씬(간단) 후 맵
  const start = () => {
    AudioBus.unlock();
    AudioBus.play("click");
    AudioBus.bgmStart();
    renderOpeningCutscene(() => renderMap());
  };

  // “첫화면에서 뭐든 클릭하면” 정책 대응: 화면 어디든 클릭 시 unlock 가능
  screen.addEventListener("pointerdown", () => AudioBus.unlock(), { once: true });
  startBtn.addEventListener("click", start);
}

/* =========================
   Opening Cutscene (간단 버전)
========================= */
function renderOpeningCutscene(next) {
  State.screen = "cutscene";
  clearRoot();

  const screen = el("div", "screen");
  root.appendChild(screen);

  const layer = el("div", "full center");
  layer.style.background = "#000";
  layer.style.color = "#fff";
  layer.style.flexDirection = "column";
  layer.style.padding = "24px";
  layer.style.gap = "12px";
  screen.appendChild(layer);

  const t1 = el("div", "", "공연 10분 전…");
  t1.style.fontSize = "20px";
  t1.style.fontWeight = "800";

  const t2 = el("div", "", "헤이맨 멤버들이 사라졌다!");
  t2.style.fontSize = "18px";
  t2.style.opacity = "0.95";

  const t3 = el("div", "", "직접 찾아서 공연을 성사시키자.");
  t3.style.fontSize = "16px";
  t3.style.opacity = "0.85";

  layer.append(t1, t2, t3);

  setTimeout(() => next(), 900);
}

/* =========================
   Render: Map
========================= */
function renderMap() {
  State.screen = "map";
  clearRoot();

  const screen = el("div", "screen");
  root.appendChild(screen);

  // 배경 맵
  const bg = new Image();
  bg.src = ASSETS.map.bg;
  bg.className = "full";
  bg.style.objectFit = "cover";
  screen.appendChild(bg);

  // 상단 상태 표시(포획 현황 + HP)
  const hud = el("div", "");
  hud.style.position = "absolute";
  hud.style.left = "12px";
  hud.style.right = "12px";
  hud.style.top = "12px";
  hud.style.display = "flex";
  hud.style.justifyContent = "space-between";
  hud.style.gap = "10px";
  screen.appendChild(hud);

  const hpBox = el("div", "");
  hpBox.style.padding = "10px 12px";
  hpBox.style.background = "rgba(0,0,0,0.55)";
  hpBox.style.border = "1px solid rgba(255,255,255,0.18)";
  hpBox.style.borderRadius = "12px";
  hpBox.style.color = "#fff";
  hpBox.style.fontWeight = "800";
  hpBox.textContent = `HP ${State.playerHp}%`;
  hud.appendChild(hpBox);

  const capBox = el("div", "");
  capBox.style.padding = "10px 12px";
  capBox.style.background = "rgba(0,0,0,0.55)";
  capBox.style.border = "1px solid rgba(255,255,255,0.18)";
  capBox.style.borderRadius = "12px";
  capBox.style.color = "#fff";
  capBox.style.fontWeight = "800";
  capBox.style.textAlign = "right";
  const capturedCount = Object.values(State.captured).filter(Boolean).length;
  capBox.textContent = `포획 ${capturedCount}/4`;
  hud.appendChild(capBox);

  // 상점 아이콘들을 그리드로 배치(HTML 없이도 돌아가게)
  const grid = el("div", "");
  grid.style.position = "absolute";
  grid.style.left = "12px";
  grid.style.right = "12px";
  grid.style.bottom = "12px";
  grid.style.top = "70px";
  grid.style.display = "grid";
  grid.style.gridTemplateColumns = "repeat(3, 1fr)";
  grid.style.gridAutoRows = "1fr";
  grid.style.gap = "10px";
  screen.appendChild(grid);

  // 공연장(venu)는 항상 보이되, 클릭 시 조건 분기
  // 나머지는 방문 잠금 규칙 적용
  LOCATIONS.forEach((loc) => {
    const card = el("div", "btn");
    card.style.display = "flex";
    card.style.flexDirection = "column";
    card.style.alignItems = "center";
    card.style.justifyContent = "center";
    card.style.gap = "8px";
    card.style.padding = "10px";
    card.style.height = "100%";

    const img = new Image();
    img.src = ASSETS.map.shops[loc.assetKey];
    img.style.width = "100%";
    img.style.maxWidth = "120px";
    img.style.maxHeight = "90px";
    img.style.objectFit = "contain";

    const label = el("div", "", loc.label);
    label.style.fontSize = "13px";
    label.style.opacity = "0.95";

    card.append(img, label);

    // 잠금 표시(venu 제외)
    const isLocked = State.lockedLocations.has(loc.id) && loc.type !== "venue";
    if (isLocked) {
      card.style.opacity = "0.35";
    }

    card.addEventListener("click", () => {
      AudioBus.play("click");

      // 공연장 처리
      if (loc.type === "venue") {
        const allCaptured = Object.values(State.captured).every(Boolean);
        if (!allCaptured) {
          showToast(screen, EXPLORE_RULES.venueMessage);
          return;
        }
        renderEnding();
        return;
      }

      // 잠금 처리
      if (State.lockedLocations.has(loc.id)) {
        showToast(screen, "여기는 아무도 없다.");
        return;
      }

      State.currentLocationId = loc.id;
      State.lastEnteredLocationId = loc.id;

      renderShop(loc.id);
    });

    grid.appendChild(card);
  });
}

/* =========================
   Render: Shop (조우 판정)
========================= */
function renderShop(locationId) {
  State.screen = "shop";
  clearRoot();

  const screen = el("div", "screen");
  root.appendChild(screen);

  // 배경 (맵배경 흐리게)
  const bg = new Image();
  bg.src = ASSETS.map.bg;
  bg.className = "full";
  bg.style.objectFit = "cover";
  bg.style.filter = "blur(3px) brightness(0.7)";
  screen.appendChild(bg);

  const panel = el("div", "");
  panel.style.position = "absolute";
  panel.style.left = "12px";
  panel.style.right = "12px";
  panel.style.top = "12px";
  panel.style.bottom = "12px";
  panel.style.background = "rgba(0,0,0,0.55)";
  panel.style.border = "1px solid rgba(255,255,255,0.18)";
  panel.style.borderRadius = "14px";
  panel.style.padding = "14px";
  panel.style.display = "flex";
  panel.style.flexDirection = "column";
  panel.style.gap = "10px";
  screen.appendChild(panel);

  const loc = LOCATIONS.find((l) => l.id === locationId);
  const title = el("div", "", loc ? loc.label : locationId);
  title.style.color = "#fff";
  title.style.fontWeight = "900";
  title.style.fontSize = "18px";
  panel.appendChild(title);

  // 상점 이미지
  const shopImg = new Image();
  shopImg.src = ASSETS.map.shops[loc.assetKey];
  shopImg.style.width = "100%";
  shopImg.style.height = "180px";
  shopImg.style.objectFit = "contain";
  panel.appendChild(shopImg);

  // 로그 텍스트
  const log = el("div", "");
  log.style.color = "#fff";
  log.style.fontSize = "15px";
  log.style.lineHeight = "1.45";
  log.style.flex = "1";
  log.style.display = "flex";
  log.style.alignItems = "center";
  log.style.justifyContent = "center";
  log.style.textAlign = "center";
  panel.appendChild(log);

  // 버튼 영역
  const actions = el("div", "");
  actions.style.display = "flex";
  actions.style.gap = "10px";
  panel.appendChild(actions);

  const backBtn = el("div", "btn", "나가기");
  backBtn.style.flex = "1";
  actions.appendChild(backBtn);

  // 방문 처리: 기본적으로 방문 후 잠금(재진입 불가)
  State.lockedLocations.add(locationId);

  // 조우 판정
  const memberId = decideEncounterMember(locationId);

  if (!memberId) {
    log.textContent = "여기엔 아무도 없다.";
    backBtn.addEventListener("click", () => renderMap());
    return;
  }

  // 멤버 발견
  const memberName = MEMBERS[memberId].name;
  log.textContent = `${memberName}을 발견했다!`;

  // 조우 사운드
  AudioBus.play("encounter");

  const fightBtn = el("div", "btn", "다가가기");
  fightBtn.style.flex = "1";
  actions.appendChild(fightBtn);

  backBtn.addEventListener("click", () => renderMap());
  fightBtn.addEventListener("click", () => {
    AudioBus.play("click");
    renderEncounterCutscene(memberId, () => renderBattle(memberId));
  });
}

function decideEncounterMember(locationId) {
  // 이미 포획된 멤버는 제외하고 가중치 추첨
  const weights = ENCOUNTER_WEIGHTS[locationId] || {};
  const candidates = Object.keys(MEMBERS)
    .filter((mid) => !State.captured[mid])
    .map((mid) => ({ id: mid, w: weights[mid] ?? 0 }))
    .filter((e) => e.w > 0);

  return weightedPick(candidates);
}

/* =========================
   Encounter Cutscene (전투 진입 여운)
========================= */
function renderEncounterCutscene(memberId, next) {
  State.screen = "cutscene";
  clearRoot();

  const screen = el("div", "screen");
  root.appendChild(screen);

  const layer = el("div", "full center");
  layer.style.background = "#000";
  layer.style.color = "#fff";
  layer.style.flexDirection = "column";
  layer.style.gap = "12px";
  layer.style.padding = "24px";
  screen.appendChild(layer);

  const name = MEMBERS[memberId].name;
  const t1 = el("div", "", `${name}과 눈이 마주쳤다…`);
  t1.style.fontSize = "20px";
  t1.style.fontWeight = "900";

  const t2 = el("div", "", "지금 데려가지 않으면 공연은 끝장이다!");
  t2.style.opacity = "0.9";

  layer.append(t1, t2);

  setTimeout(() => next(), 850);
}

/* =========================
   Render: Battle
========================= */
function renderBattle(memberId) {
  State.screen = "battle";
  State.currentMemberId = memberId;
  State.affection = BATTLE.affectionStart; // 매 전투 시작값

  clearRoot();
  const screen = el("div", "screen");
  root.appendChild(screen);

  // 배경: 상점 이미지 살짝 흐리게
  const loc = LOCATIONS.find((l) => l.id === State.currentLocationId);
  const bg = new Image();
  bg.src = ASSETS.map.shops[loc.assetKey];
  bg.className = "full";
  bg.style.objectFit = "cover";
  bg.style.filter = "blur(6px) brightness(0.5)";
  bg.style.transform = "scale(1.05)";
  screen.appendChild(bg);

  // 상단 멤버 스탠딩
  const stand = new Image();
  const idleKey = MEMBERS[memberId].idleKey;
  stand.src = ASSETS.members[idleKey];
  stand.style.position = "absolute";
  stand.style.left = "50%";
  stand.style.top = "6%";
  stand.style.transform = "translateX(-50%)";
  stand.style.width = "70%";
  stand.style.maxWidth = "320px";
  stand.style.height = "40%";
  stand.style.objectFit = "contain";
  screen.appendChild(stand);

  // 게이지 패널
  const gaugePanel = el("div", "");
  gaugePanel.style.position = "absolute";
  gaugePanel.style.left = "12px";
  gaugePanel.style.right = "12px";
  gaugePanel.style.top = "48%";
  gaugePanel.style.padding = "12px";
  gaugePanel.style.borderRadius = "14px";
  gaugePanel.style.background = "rgba(0,0,0,0.60)";
  gaugePanel.style.border = "1px solid rgba(255,255,255,0.18)";
  screen.appendChild(gaugePanel);

  const memberGaugeText = el("div", "", "");
  memberGaugeText.style.color = "#fff";
  memberGaugeText.style.fontWeight = "900";
  memberGaugeText.style.marginBottom = "8px";

  const playerGaugeText = el("div", "", "");
  playerGaugeText.style.color = "#fff";
  playerGaugeText.style.fontWeight = "900";

  gaugePanel.append(memberGaugeText, playerGaugeText);

  // 로그(2줄 고정)
  const logBox = el("div", "");
  logBox.style.position = "absolute";
  logBox.style.left = "12px";
  logBox.style.right = "12px";
  logBox.style.top = "60%";
  logBox.style.height = "70px";
  logBox.style.padding = "12px";
  logBox.style.borderRadius = "14px";
  logBox.style.background = "rgba(0,0,0,0.60)";
  logBox.style.border = "1px solid rgba(255,255,255,0.18)";
  logBox.style.display = "flex";
  logBox.style.flexDirection = "column";
  logBox.style.justifyContent = "space-between";
  screen.appendChild(logBox);

  const log1 = el("div", "", `${MEMBERS[memberId].name}에게 다가갔다.`);
  log1.style.color = "#fff";
  log1.style.fontWeight = "800";

  const log2 = el("div", "", "어떤 행동을 할까?");
  log2.style.color = "rgba(255,255,255,0.85)";
  log2.style.fontWeight = "700";

  logBox.append(log1, log2);

  // 기술 버튼 3줄
  const btnArea = el("div", "");
  btnArea.style.position = "absolute";
  btnArea.style.left = "12px";
  btnArea.style.right = "12px";
  btnArea.style.bottom = "12px";
  btnArea.style.display = "flex";
  btnArea.style.flexDirection = "column";
  btnArea.style.gap = "10px";
  screen.appendChild(btnArea);

  const btns = [el("button", "btn"), el("button", "btn"), el("button", "btn")];
  btns.forEach((b) => {
    b.style.width = "100%";
    b.style.border = "none";
  });
  btnArea.append(...btns);

  function setButtonsEnabled(on) {
    btns.forEach((b) => (b.disabled = !on));
  }

  function updateGauges() {
    memberGaugeText.textContent = `호감도 ${State.affection}%`;
    playerGaugeText.textContent = `HP ${State.playerHp}%`;
  }

  function nextTurn() {
    updateGauges();

    const offers = pickMovesForTurn(memberId);
    offers.forEach((move, i) => {
      const b = btns[i];
      b.textContent = move.name;
      b.onclick = () => onPick(move, b);
    });
    setButtonsEnabled(true);
  }

  function onPick(move, buttonEl) {
    AudioBus.play("click");
    setButtonsEnabled(false);

    // 버튼 눌림 애니메이션(간단)
    buttonEl.style.transform = "translateY(1px) scale(0.99)";
    setTimeout(() => (buttonEl.style.transform = ""), 90);

    // 1) 선택 메시지
    log1.textContent = move.msg;

    // 2) 호감도 변화
    const delta = BATTLE.affectionDeltaByPreference[move.preference] ?? 0;
    State.affection = clamp(State.affection + delta, BATTLE.affectionMin, 999);

    // 3) 반격(비선호/매우비선호)
    const willCounter = BATTLE.counterOn.has(move.preference);
    if (willCounter) {
      setTimeout(() => {
        log2.textContent = COUNTERS[memberId];
        State.playerHp = clamp(State.playerHp - BATTLE.counterDamage, BATTLE.playerHpMin, BATTLE.playerHpMax);
        updateGauges();
        setTimeout(() => endTurnCheck(), 350);
      }, 420);
    } else {
      log2.textContent = "…";
      updateGauges();
      setTimeout(() => endTurnCheck(), 420);
    }
  }

  function endTurnCheck() {
    // 우선순위:
    // 1) 호감도 >= 100 => 포획
    if (State.affection >= BATTLE.affectionMax) {
      State.captured[memberId] = true;
      AudioBus.play("win");
      renderBattleEndCutscene("win", memberId, () => renderMap());
      return;
    }

    // 2) 호감도 <= 0 => 멤버 도망(리셋 규칙)
    if (State.affection <= BATTLE.affectionMin) {
      AudioBus.play("lose");
      applyEscapeReset(memberId);
      renderBattleEndCutscene("escape", memberId, () => renderMap());
      return;
    }

    // 3) 플레이어 HP <= 0 => 게임 오버
    if (State.playerHp <= BATTLE.playerHpMin) {
      AudioBus.play("lose");
      renderGameOver();
      return;
    }

    // 다음 턴
    log2.textContent = "어떤 행동을 할까?";
    nextTurn();
  }

  // 전투 시작: 버튼 0.5초 뒤 활성
  updateGauges();
  setButtonsEnabled(false);
  setTimeout(() => nextTurn(), 400);
}

function applyEscapeReset(memberId) {
  // 멤버 도망 시:
  // - 직전에 들어갔던 가게는 “00은 다른 곳으로 도망갔다.” 메시지로 막기(다음 클릭에서)
  // - 그 1곳 제외 나머지 가게는 다시 들어갈 수 있도록 잠금 리셋
  if (!EXPLORE_RULES.onMemberEscape?.resetAllExceptLast) return;

  const last = State.lastEnteredLocationId;

  // 잠금 전체 해제 후 last만 남김
  State.lockedLocations = new Set();
  if (last) State.lockedLocations.add(last);

  // 다음에 last 클릭하면 메시지 출력되게 하기 위해 “특수 플래그” 저장
  State._escapeBlock = {
    locationId: last,
    message: (EXPLORE_RULES.onMemberEscape.blockLastLocationMessage || "00은 다른 곳으로 도망갔다.")
      .replace("00", MEMBERS[memberId].name),
  };

  // map 화면에서 처리할 수 있도록 renderMap에서 훅을 넣어주는 게 이상적이지만,
  // 지금은 간단히: map에서 “잠긴 가게 클릭 시” 메시지가 "여기는 아무도 없다."로 뜨는 상태.
  // -> index/style 완성 단계에서 map 클릭 처리에 escapeBlock 메시지를 우선 적용하도록 개선하면 됨.
}

/* =========================
   Battle End Cutscene
========================= */
function renderBattleEndCutscene(result, memberId, next) {
  State.screen = "cutscene";
  clearRoot();

  const screen = el("div", "screen");
  root.appendChild(screen);

  const layer = el("div", "full center");
  layer.style.background = "#000";
  layer.style.color = "#fff";
  layer.style.flexDirection = "column";
  layer.style.gap = "14px";
  layer.style.padding = "24px";
  screen.appendChild(layer);

  const name = MEMBERS[memberId].name;

  const title = el("div", "", "");
  title.style.fontSize = "20px";
  title.style.fontWeight = "900";

  const desc = el("div", "", "");
  desc.style.opacity = "0.9";

  if (result === "win") {
    title.textContent = `${name}의 마음을 얻었다!`;
    desc.textContent = "공연장으로 함께 이동했다…";
  } else if (result === "escape") {
    title.textContent = `${name}은 자리를 떠났다…`;
    desc.textContent = "다른 곳에서 다시 찾아야 한다.";
  }

  layer.append(title, desc);

  setTimeout(() => next(), 900);
}

/* =========================
   Ending / GameOver
========================= */
function renderEnding() {
  State.screen = "ending";
  clearRoot();

  const screen = el("div", "screen");
  root.appendChild(screen);

  const layer = el("div", "full center");
  layer.style.background = "#000";
  layer.style.color = "#fff";
  layer.style.flexDirection = "column";
  layer.style.gap = "12px";
  layer.style.padding = "24px";
  screen.appendChild(layer);

  const t1 = el("div", "", "와! 공연이 시작됐다!");
  t1.style.fontSize = "22px";
  t1.style.fontWeight = "900";

  const t2 = el("div", "", "재미있게 놀아야지!");
  t2.style.opacity = "0.9";

  const btn = el("div", "btn", "처음으로");
  btn.style.marginTop = "14px";
  btn.style.width = "70%";
  btn.style.maxWidth = "320px";
  btn.addEventListener("click", () => {
    AudioBus.play("click");
    resetGame();
    renderTitle();
  });

  layer.append(t1, t2, btn);
}

function renderGameOver() {
  State.screen = "gameover";
  clearRoot();

  const screen = el("div", "screen");
  root.appendChild(screen);

  const layer = el("div", "full center");
  layer.style.background = "#000";
  layer.style.color = "#fff";
  layer.style.flexDirection = "column";
  layer.style.gap = "12px";
  layer.style.padding = "24px";
  screen.appendChild(layer);

  const t1 = el("div", "", "GAME OVER");
  t1.style.fontSize = "26px";
  t1.style.fontWeight = "900";

  const t2 = el("div", "", "관객이 지쳐버렸다…");
  t2.style.opacity = "0.9";

  const btn = el("div", "btn", "다시하기");
  btn.style.marginTop = "14px";
  btn.style.width = "70%";
  btn.style.maxWidth = "320px";
  btn.addEventListener("click", () => {
    AudioBus.play("click");
    resetGame();
    renderTitle();
  });

  layer.append(t1, t2, btn);
}

function resetGame() {
  State.playerHp = BATTLE.playerHpStart;
  State.captured = { doyoung: false, isem: false, terry: false, suho: false };
  State.lockedLocations = new Set();
  State.lastEnteredLocationId = null;
  State.currentLocationId = null;
  State.currentMemberId = null;
  State.affection = BATTLE.affectionStart;
}

/* =========================
   Init
========================= */
(function init() {
  // 이미지 프리로드(체감 좋아짐)
  const imgs = [
    ASSETS.ui.title,
    ASSETS.map.bg,
    ...Object.values(ASSETS.map.shops),
    ...Object.values(ASSETS.members),
  ];
  preloadImages(imgs);

  // 첫 진입
  renderTitle();
})();

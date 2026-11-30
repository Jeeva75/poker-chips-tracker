const STARTING_COINS = 1000;
const REFILL_AMOUNT = 1000;
const SB_LOCKED_AMOUNT = 10;
const BB_LOCKED_AMOUNT = 20;
const MIN_PLAYERS = 2;
const MAX_PLAYERS = 10;

const BETTING_STAGES = [
  { name: "Betting 1/4 • Pre-Flop", hint: "2 hole cards dealt" },
  { name: "Betting 2/4 • Flop", hint: "Open first 3 community cards" },
  { name: "Betting 3/4 • Turn", hint: "Open 4th community card" },
  { name: "Betting 4/4 • River", hint: "Open 5th card • Final betting" }
];

const state = {
  slotCount: 4,
  slots: Array.from({ length: 10 }, (_, idx) => ({
    slotNumber: idx + 1,
    name: "",
    locked: false
  })),
  players: [],
  roundNumber: 1,
  sbAmount: SB_LOCKED_AMOUNT,
  bbAmount: BB_LOCKED_AMOUNT,
  pot: 0,
  currentBet: 0,
  minRaiseIncrement: BB_LOCKED_AMOUNT,
  sbIndex: 0,
  bbIndex: 1,
  turnIndex: 0,
  stageIndex: 0,
  handCompleted: false,
  selectedWinnerId: null,
  pendingRefillPlayerId: null,
  pendingLeavePlayerId: null,
  nextRoundTimer: null,
  logs: []
};

const el = {
  themeSelect: document.getElementById("themeSelect"),
  setupScreen: document.getElementById("setupScreen"),
  gameScreen: document.getElementById("gameScreen"),
  slotsGrid: document.getElementById("slotsGrid"),
  addSlotBtn: document.getElementById("addSlotBtn"),
  startGameBtn: document.getElementById("startGameBtn"),
  roundNumberBadge: document.getElementById("roundNumberBadge"),
  potAmount: document.getElementById("potAmount"),
  stageBadge: document.getElementById("stageBadge"),
  stageHint: document.getElementById("stageHint"),
  currentTurnName: document.getElementById("currentTurnName"),
  currentBetInfo: document.getElementById("currentBetInfo"),
  addNewPlayerBtn: document.getElementById("addNewPlayerBtn"),
  resetRoundBtn: document.getElementById("resetRoundBtn"),
  playersBoard: document.getElementById("playersBoard"),
  controlPlayerName: document.getElementById("controlPlayerName"),
  foldBtn: document.getElementById("foldBtn"),
  checkBtn: document.getElementById("checkBtn"),
  callBtn: document.getElementById("callBtn"),
  allInBtn: document.getElementById("allInBtn"),
  raiseRange: document.getElementById("raiseRange"),
  raiseInput: document.getElementById("raiseInput"),
  raiseBtn: document.getElementById("raiseBtn"),
  minRaiseHint: document.getElementById("minRaiseHint"),
  manualShowdownBtn: document.getElementById("manualShowdownBtn"),
  actionLog: document.getElementById("actionLog"),
  winnerModal: document.getElementById("winnerModal"),
  winnerSelectStep: document.getElementById("winnerSelectStep"),
  winnerCelebrateStep: document.getElementById("winnerCelebrateStep"),
  modalPotAmount: document.getElementById("modalPotAmount"),
  winnerChoices: document.getElementById("winnerChoices"),
  confirmWinnerBtn: document.getElementById("confirmWinnerBtn"),
  winnerAnnouncementTitle: document.getElementById("winnerAnnouncementTitle"),
  winnerWonCoinsText: document.getElementById("winnerWonCoinsText"),
  winnerWinCountText: document.getElementById("winnerWinCountText"),
  nextRoundNowBtn: document.getElementById("nextRoundNowBtn"),
  refillConfirmModal: document.getElementById("refillConfirmModal"),
  refillConfirmMessage: document.getElementById("refillConfirmMessage"),
  cancelRefillBtn: document.getElementById("cancelRefillBtn"),
  approveRefillBtn: document.getElementById("approveRefillBtn"),
  leaveConfirmModal: document.getElementById("leaveConfirmModal"),
  leaveConfirmMessage: document.getElementById("leaveConfirmMessage"),
  cancelLeaveBtn: document.getElementById("cancelLeaveBtn"),
  approveLeaveBtn: document.getElementById("approveLeaveBtn"),
  leaveRuleModal: document.getElementById("leaveRuleModal"),
  leaveRuleTitle: document.getElementById("leaveRuleTitle"),
  leaveRuleMessage: document.getElementById("leaveRuleMessage"),
  closeLeaveRuleBtn: document.getElementById("closeLeaveRuleBtn"),
  resetRoundModal: document.getElementById("resetRoundModal"),
  resetRoundTitle: document.getElementById("resetRoundTitle"),
  resetRoundMessage: document.getElementById("resetRoundMessage"),
  cancelResetRoundBtn: document.getElementById("cancelResetRoundBtn"),
  approveResetRoundBtn: document.getElementById("approveResetRoundBtn"),
  addPlayerModal: document.getElementById("addPlayerModal"),
  addPlayerConfirmInfo: document.getElementById("addPlayerConfirmInfo"),
  newPlayerNameInput: document.getElementById("newPlayerNameInput"),
  cancelAddPlayerBtn: document.getElementById("cancelAddPlayerBtn"),
  confirmAddPlayerBtn: document.getElementById("confirmAddPlayerBtn"),
  waitRoundModal: document.getElementById("waitRoundModal"),
  closeWaitRoundBtn: document.getElementById("closeWaitRoundBtn"),
  confettiCanvas: document.getElementById("confettiCanvas")
};

/* ---------------- Confetti Colour Paper Blast ---------------- */
let confettiAnimationId = null;

function launchConfettiBlast(durationMs = 2600) {
  const canvas = el.confettiCanvas;
  const ctx = canvas.getContext("2d");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  canvas.classList.remove("hidden");

  const colors = ["#f5b727", "#ef4444", "#3b82f6", "#10b981", "#ec4899", "#a855f7", "#ffffff"];
  const pieces = Array.from({ length: 160 }, () => ({
    x: canvas.width * (0.15 + Math.random() * 0.7),
    y: canvas.height * 0.45,
    w: 7 + Math.random() * 8,
    h: 10 + Math.random() * 10,
    color: colors[Math.floor(Math.random() * colors.length)],
    vx: (Math.random() - 0.5) * 18,
    vy: -8 - Math.random() * 14,
    gravity: 0.36 + Math.random() * 0.18,
    rotation: Math.random() * 360,
    vr: (Math.random() - 0.5) * 14
  }));

  const startTime = performance.now();

  function frame(now) {
    const elapsed = now - startTime;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    pieces.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= 0.99;
      p.rotation += p.vr;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rotation * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });

    if (elapsed < durationMs) {
      confettiAnimationId = requestAnimationFrame(frame);
    } else {
      stopConfettiBlast();
    }
  }

  if (confettiAnimationId) cancelAnimationFrame(confettiAnimationId);
  confettiAnimationId = requestAnimationFrame(frame);
}

function stopConfettiBlast() {
  if (confettiAnimationId) {
    cancelAnimationFrame(confettiAnimationId);
    confettiAnimationId = null;
  }
  el.confettiCanvas.classList.add("hidden");
}

/* ---------------- Table Logging ---------------- */
function logAction(text) {
  state.logs.unshift(text);
  if (state.logs.length > 45) state.logs.pop();
  renderLog();
}

function renderLog() {
  el.actionLog.innerHTML = state.logs.map((entry) => `<li>${entry}</li>`).join("");
}

/* ---------------- Setup Screen ---------------- */
function isNameTakenInPlayersOrSlots(candidateName, excludeSlotIdx = -1) {
  const normalized = candidateName.trim().toLowerCase();
  if (!normalized) return false;
  const takenInSlots = state.slots.some(
    (s, idx) => idx !== excludeSlotIdx && s.locked && s.name.trim().toLowerCase() === normalized
  );
  const takenInPlayers = state.players.some((p) => p.name.trim().toLowerCase() === normalized);
  return takenInSlots || takenInPlayers;
}

function renderSetup() {
  el.slotsGrid.innerHTML = "";
  for (let i = 0; i < state.slotCount; i++) {
    const slot = state.slots[i];
    const card = document.createElement("div");
    card.className = "slot-card";

    card.innerHTML = `
      <div class="slot-header">
        <span>Player ${slot.slotNumber}</span>
        ${slot.locked ? `<span class="badge-locked">LOCKED</span>` : ""}
      </div>
      <div class="slot-input-row">
        <input
          type="text"
          id="slotName_${i}"
          placeholder="Enter name..."
          value="${slot.name}"
          ${slot.locked ? "disabled" : ""}
        />
        <button
          class="btn ${slot.locked ? "btn-secondary" : "btn-primary"}"
          id="lockBtn_${i}"
        >
          ${slot.locked ? "Unlock" : "Lock"}
        </button>
      </div>
    `;
    el.slotsGrid.appendChild(card);

    const inputEl = document.getElementById(`slotName_${i}`);
    const lockBtnEl = document.getElementById(`lockBtn_${i}`);

    lockBtnEl.addEventListener("click", () => {
      if (slot.locked) {
        slot.locked = false;
        renderSetup();
        return;
      }
      const typed = inputEl.value.trim();
      if (!typed) {
        alert(`Player ${slot.slotNumber}-ku oru name enter pannunga.`);
        return;
      }
      if (isNameTakenInPlayersOrSlots(typed, i)) {
        alert(`"${typed}" name already eduthachu. Vera name kudunga.`);
        return;
      }
      slot.name = typed;
      slot.locked = true;
      renderSetup();
    });
  }

  el.addSlotBtn.disabled = state.slotCount >= MAX_PLAYERS;
  const lockedCount = state.slots.slice(0, state.slotCount).filter((s) => s.locked).length;
  el.startGameBtn.disabled = lockedCount < MIN_PLAYERS;
}

/* ---------------- Refill Flow ---------------- */
function askRefillConfirmation(player) {
  if (!player) return;
  state.pendingRefillPlayerId = player.id;
  el.refillConfirmMessage.innerHTML = `Player <strong>${player.slotNumber}: ${player.name}</strong> (Current Coins: <strong>${player.coins}</strong>)-ku <strong>+${REFILL_AMOUNT} coins</strong> refill pannalama?`;
  el.refillConfirmModal.classList.remove("hidden");
}

function closeRefillConfirmation() {
  state.pendingRefillPlayerId = null;
  el.refillConfirmModal.classList.add("hidden");
}

el.cancelRefillBtn.addEventListener("click", closeRefillConfirmation);

el.approveRefillBtn.addEventListener("click", () => {
  const player = state.players.find((p) => p.id === state.pendingRefillPlayerId);
  closeRefillConfirmation();
  if (!player) return;

  player.coins += REFILL_AMOUNT;
  if (player.coins > 0 && player.allIn && player.roundBet === 0) {
    player.allIn = false;
  }
  logAction(`💰 Refill confirmed for ${player.name} (+${REFILL_AMOUNT} coins • Balance: ${player.coins}).`);
  renderGame();
});

/* ---------------- Leave Table Flow ---------------- */
function showLeaveRulePopup(player, reasonText) {
  el.leaveRuleTitle.textContent = `${player.name} — Poker Rule Notice`;
  el.leaveRuleMessage.innerHTML = `<strong>${player.name}</strong>, ${reasonText}`;
  el.leaveRuleModal.classList.remove("hidden");
}

el.closeLeaveRuleBtn.addEventListener("click", () => {
  el.leaveRuleModal.classList.add("hidden");
});

function checkLeaveTableEligibility(playerIdx) {
  const player = state.players[playerIdx];
  if (!player) {
    return { allowed: false, reason: "player not found." };
  }

  if (state.players.length <= MIN_PLAYERS) {
    return {
      allowed: false,
      reason: `table-la minimum ${MIN_PLAYERS} players irukkanum. Innum oru player leave aana game continue panna mudiyadhu.`
    };
  }

  if (state.handCompleted) {
    return {
      allowed: false,
      reason: `winner confirm panni next round start aanadhum leave aagalam.`
    };
  }

  const isCurrentTurn = playerIdx === state.turnIndex && !player.folded && !player.allIn;
  if (isCurrentTurn) {
    return {
      allowed: false,
      reason: `ippo ungaloda betting turn active-ah irukku. First Fold / Check / Call / Raise / All-In mudichittu leave pannunga.`
    };
  }

  const uncalledAmount = Math.max(0, state.currentBet - player.roundBet);
  if (!player.folded && !player.allIn && uncalledAmount > 0) {
    return {
      allowed: false,
      reason: `indha betting round-la ungalukku ${uncalledAmount} coins call/match panna pending irukku. First Fold or Call pannittu leave pannunga.`
    };
  }

  return { allowed: true, reason: "" };
}

function handleLeaveTableClick(playerIdx) {
  const player = state.players[playerIdx];
  if (!player) return;

  const check = checkLeaveTableEligibility(playerIdx);
  if (!check.allowed) {
    showLeaveRulePopup(player, check.reason);
    return;
  }

  state.pendingLeavePlayerId = player.id;
  el.leaveConfirmMessage.innerHTML = `<strong>Player ${player.slotNumber}: ${player.name}</strong> table-la irundhu leave aaga confirm panreengala? Matha players-ku game continue aagum.`;
  el.leaveConfirmModal.classList.remove("hidden");
}

function closeLeaveConfirmation() {
  state.pendingLeavePlayerId = null;
  el.leaveConfirmModal.classList.add("hidden");
}

el.cancelLeaveBtn.addEventListener("click", closeLeaveConfirmation);

el.approveLeaveBtn.addEventListener("click", () => {
  const leavingId = state.pendingLeavePlayerId;
  closeLeaveConfirmation();
  if (!leavingId) return;

  const leavingIdx = state.players.findIndex((p) => p.id === leavingId);
  if (leavingIdx === -1) return;

  const leavingPlayer = state.players[leavingIdx];
  const wasTurnPlayer = leavingIdx === state.turnIndex;
  const wasSB = leavingIdx === state.sbIndex;
  const wasBB = leavingIdx === state.bbIndex;

  state.players.splice(leavingIdx, 1);
  logAction(`🚪 ${leavingPlayer.name} left the table. Game continues for remaining players.`);

  if (state.players.length < MIN_PLAYERS) {
    alert("Minimum 2 players required to continue.");
    return;
  }

  if (wasSB) {
    state.sbIndex = leavingIdx % state.players.length;
  } else if (leavingIdx < state.sbIndex) {
    state.sbIndex -= 1;
  }

  if (wasBB) {
    state.bbIndex = leavingIdx % state.players.length;
  } else if (leavingIdx < state.bbIndex) {
    state.bbIndex -= 1;
  }
  if (state.bbIndex === state.sbIndex) {
    state.bbIndex = (state.sbIndex + 1) % state.players.length;
  }

  if (wasTurnPlayer) {
    state.turnIndex = leavingIdx % state.players.length;
  } else if (leavingIdx < state.turnIndex) {
    state.turnIndex -= 1;
  }

  const remainingInHand = state.players.filter((p) => !p.folded);

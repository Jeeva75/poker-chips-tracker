const STARTING_COINS = 1000;
const REFILL_THRESHOLD = 50;
const REFILL_AMOUNT = 1000;
const MIN_PLAYERS = 2;
const MAX_PLAYERS = 10;

const state = {
  slotCount: 4,
  slots: Array.from({ length: 10 }, (_, idx) => ({
    slotNumber: idx + 1,
    name: "",
    locked: false
  })),
  players: [],
  sbAmount: 10,
  bbAmount: 20,
  pot: 0,
  currentBet: 0,
  minRaiseIncrement: 20,
  sbIndex: 0,
  bbIndex: 1,
  turnIndex: 0,
  logs: []
};

const el = {
  themeSelect: document.getElementById("themeSelect"),
  setupScreen: document.getElementById("setupScreen"),
  gameScreen: document.getElementById("gameScreen"),
  slotsGrid: document.getElementById("slotsGrid"),
  addSlotBtn: document.getElementById("addSlotBtn"),
  startGameBtn: document.getElementById("startGameBtn"),
  sbInput: document.getElementById("sbInput"),
  bbInput: document.getElementById("bbInput"),
  potAmount: document.getElementById("potAmount"),
  currentTurnName: document.getElementById("currentTurnName"),
  currentBetInfo: document.getElementById("currentBetInfo"),
  peekBlindBtn: document.getElementById("peekBlindBtn"),
  privateBlindBox: document.getElementById("privateBlindBox"),
  resetTableBtn: document.getElementById("resetTableBtn"),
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
  refillBtn: document.getElementById("refillBtn"),
  winnerSelect: document.getElementById("winnerSelect"),
  awardPotBtn: document.getElementById("awardPotBtn"),
  actionLog: document.getElementById("actionLog")
};

function logAction(text) {
  state.logs.unshift(text);
  if (state.logs.length > 30) state.logs.pop();
  renderLog();
}

function renderLog() {
  el.actionLog.innerHTML = state.logs.map((entry) => `<li>${entry}</li>`).join("");
}

function isNameTakenByOtherSlot(candidateName, currentSlotIdx) {
  const normalized = candidateName.trim().toLowerCase();
  if (!normalized) return false;
  return state.slots.some(
    (s, idx) => idx !== currentSlotIdx && s.locked && s.name.trim().toLowerCase() === normalized
  );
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
      if (isNameTakenByOtherSlot(typed, i)) {
        alert(`"${typed}" name already vera slot-la lock aayiduchu. Vera name kudunga.`);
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

function nextIndex(startIdx, predicate = () => true) {
  const n = state.players.length;
  for (let offset = 1; offset <= n; offset++) {
    const idx = (startIdx + offset) % n;
    if (predicate(state.players[idx], idx)) return idx;
  }
  return -1;
}

function postBlind(playerIdx, amount) {
  const p = state.players[playerIdx];
  const paid = Math.min(p.coins, amount);
  p.coins -= paid;
  p.roundBet += paid;
  state.pot += paid;
  if (p.coins === 0) p.allIn = true;
  if (p.roundBet > state.currentBet) {
    state.currentBet = p.roundBet;
  }
  return paid;
}

function startHand(isFirstHand = false) {
  state.pot = 0;
  state.currentBet = 0;
  state.minRaiseIncrement = state.bbAmount;
  el.privateBlindBox.classList.add("hidden");

  state.players.forEach((p) => {
    p.folded = p.coins === 0;
    p.allIn = p.coins === 0;
    p.roundBet = 0;
  });

  const activeCount = state.players.filter((p) => !p.folded).length;
  if (activeCount < 2) {
    alert("Minimum 2 players with coins venum next hand-ku. 50 or less coins irundha Refill pannunga.");
    renderGame();
    return;
  }

  if (isFirstHand) {
    state.sbIndex = 0;
    state.bbIndex = nextIndex(state.sbIndex, (p) => !p.folded);
  } else {
    state.sbIndex = nextIndex(state.sbIndex, (p) => !p.folded);
    state.bbIndex = nextIndex(state.sbIndex, (p) => !p.folded);
  }

  const sbPaid = postBlind(state.sbIndex, state.sbAmount);
  const bbPaid = postBlind(state.bbIndex, state.bbAmount);

  state.turnIndex = nextIndex(state.bbIndex, (p) => !p.folded && !p.allIn);
  if (state.turnIndex === -1) {
    state.turnIndex = nextIndex(state.bbIndex, (p) => !p.folded);
  }

  logAction(
    `New hand started. Blinds posted (SB: ${sbPaid}, BB: ${bbPaid} — identity private).`
  );
  renderGame();
}

function renderGame() {
  el.potAmount.textContent = state.pot;
  const activePlayer = state.players[state.turnIndex];

  el.currentTurnName.textContent = activePlayer
    ? `Player ${activePlayer.slotNumber}: ${activePlayer.name}`
    : "No active turn";
  el.currentBetInfo.textContent = `Current Bet to Match: ${state.currentBet}`;
  el.controlPlayerName.textContent = activePlayer
    ? `Player ${activePlayer.slotNumber}: ${activePlayer.name}`
    : "-";

  el.playersBoard.innerHTML = state.players
    .map((p, idx) => {
      const isTurn = idx === state.turnIndex && !p.folded;
      return `
        <div class="player-tile ${isTurn ? "active-turn" : ""} ${p.folded ? "folded" : ""}">
          <div class="player-name">P${p.slotNumber}: ${p.name}</div>
          <div class="player-coins">Coins: ${p.coins}</div>
          <div class="player-meta">
            Round Bet: ${p.roundBet} • ${p.folded ? "Folded" : p.allIn ? "All-In" : "In Hand"}
          </div>
        </div>
      `;
    })
    .join("");

  el.winnerSelect.innerHTML = state.players
    .map((p) => `<option value="${p.id}">Player ${p.slotNumber}: ${p.name} (Coins: ${p.coins})</option>`)
    .join("");

  if (!activePlayer || activePlayer.folded || activePlayer.allIn) {
    [el.foldBtn, el.checkBtn, el.callBtn, el.allInBtn, el.raiseBtn].forEach((b) => (b.disabled = true));
    el.refillBtn.disabled = true;
    return;
  }

  const toCall = Math.max(0, state.currentBet - activePlayer.roundBet);
  el.foldBtn.disabled = false;
  el.checkBtn.disabled = toCall > 0;
  el.callBtn.disabled = toCall === 0 || activePlayer.coins === 0;
  el.callBtn.textContent = `Call (${Math.min(toCall, activePlayer.coins)})`;
  el.allInBtn.disabled = activePlayer.coins === 0;

  const maxTotalBet = activePlayer.roundBet + activePlayer.coins;
  const minTotalRaise =
    state.currentBet === 0
      ? Math.min(maxTotalBet, state.bbAmount)
      : Math.min(maxTotalBet, state.currentBet + state.minRaiseIncrement);

  const canRaise = activePlayer.coins > toCall && maxTotalBet >= minTotalRaise;
  el.raiseBtn.disabled = !canRaise;
  el.raiseRange.disabled = !canRaise;
  el.raiseInput.disabled = !canRaise;

  if (canRaise) {
    el.raiseRange.min = minTotalRaise;
    el.raiseRange.max = maxTotalBet;
    el.raiseInput.min = minTotalRaise;
    el.raiseInput.max = maxTotalBet;
    const currentVal = Number(el.raiseInput.value) || minTotalRaise;
    const clamped = Math.min(maxTotalBet, Math.max(minTotalRaise, currentVal));
    el.raiseRange.value = clamped;
    el.raiseInput.value = clamped;
    el.minRaiseHint.textContent = `Min Total Bet: ${minTotalRaise} (Max: ${maxTotalBet})`;
  } else {
    el.minRaiseHint.textContent = "Raise not available for current stack";
  }

  const canRefill = activePlayer.coins <= REFILL_THRESHOLD;
  el.refillBtn.disabled = !canRefill;
  el.refillBtn.textContent = canRefill
    ? `Refill +${REFILL_AMOUNT} for ${activePlayer.name} (Coins: ${activePlayer.coins})`
    : `Refill locked (Coins must be \u2264 ${REFILL_THRESHOLD})`;
}

function advanceTurn() {
  const remaining = state.players.filter((p) => !p.folded);
  if (remaining.length === 1) {
    logAction(`${remaining[0].name} is the last player standing. Select winner to award pot.`);
  }
  const next = nextIndex(state.turnIndex, (p) => !p.folded && !p.allIn);
  if (next !== -1) {
    state.turnIndex = next;
  }
  el.privateBlindBox.classList.add("hidden");
  renderGame();
}

el.addSlotBtn.addEventListener("click", () => {
  if (state.slotCount < MAX_PLAYERS) {
    state.slotCount++;
    renderSetup();
  }
});

el.startGameBtn.addEventListener("click", () => {
  const sb = Math.max(1, Number(el.sbInput.value) || 10);
  const bb = Math.max(sb + 1, Number(el.bbInput.value) || 20);
  state.sbAmount = sb;
  state.bbAmount = bb;

  const chosen = state.slots
    .slice(0, state.slotCount)
    .filter((s) => s.locked)
    .map((s, idx) => ({
      id: `p_${s.slotNumber}_${idx}`,
      slotNumber: s.slotNumber,
      name: s.name.trim(),
      coins: STARTING_COINS,
      roundBet: 0,
      folded: false,
      allIn: false
    }));

  if (chosen.length < MIN_PLAYERS) return;
  state.players = chosen;
  el.setupScreen.classList.add("hidden");
  el.gameScreen.classList.remove("hidden");
  startHand(true);
});

el.peekBlindBtn.addEventListener("click", () => {
  const p = state.players[state.turnIndex];
  if (!p) return;
  const idx = state.turnIndex;
  let roleText = "You are neither Small Blind nor Big Blind this hand.";
  if (idx === state.sbIndex && idx === state.bbIndex) {
    roleText = "Private Info: You are Small Blind & Big Blind this hand.";
  } else if (idx === state.sbIndex) {
    roleText = `Private Info: You are Small Blind (${state.sbAmount}) this hand.`;
  } else if (idx === state.bbIndex) {
    roleText = `Private Info: You are Big Blind (${state.bbAmount}) this hand.`;
  }
  el.privateBlindBox.innerHTML = `<strong>${p.name} (Private):</strong> ${roleText}`;
  el.privateBlindBox.classList.remove("hidden");
});

el.foldBtn.addEventListener("click", () => {
  const p = state.players[state.turnIndex];
  p.folded = true;
  logAction(`${p.name} folded.`);
  advanceTurn();
});

el.checkBtn.addEventListener("click", () => {
  const p = state.players[state.turnIndex];
  logAction(`${p.name} checked.`);
  advanceTurn();
});

el.callBtn.addEventListener("click", () => {
  const p = state.players[state.turnIndex];
  const needed = Math.max(0, state.currentBet - p.roundBet);
  const paid = Math.min(p.coins, needed);
  p.coins -= paid;
  p.roundBet += paid;
  state.pot += paid;
  if (p.coins === 0) p.allIn = true;
  logAction(`${p.name} called ${paid}.`);
  advanceTurn();
});

el.allInBtn.addEventListener("click", () => {
  const p = state.players[state.turnIndex];
  const allInAmount = p.coins;
  p.coins = 0;
  p.roundBet += allInAmount;
  state.pot += allInAmount;
  p.allIn = true;
  if (p.roundBet > state.currentBet) {
    const increase = p.roundBet - state.currentBet;
    if (increase >= state.minRaiseIncrement) {
      state.minRaiseIncrement = increase;
    }
    state.currentBet = p.roundBet;
  }
  logAction(`${p.name} went ALL-IN with ${allInAmount}!`);
  advanceTurn();
});

el.raiseRange.addEventListener("input", () => {
  el.raiseInput.value = el.raiseRange.value;
});

el.raiseInput.addEventListener("input", () => {
  el.raiseRange.value = el.raiseInput.value;
});

el.raiseBtn.addEventListener("click", () => {
  const p = state.players[state.turnIndex];
  const targetTotal = Number(el.raiseInput.value);
  const maxTotal = p.roundBet + p.coins;
  if (isNaN(targetTotal) || targetTotal <= state.currentBet || targetTotal > maxTotal) {
    alert("Valid raise amount enter pannunga.");
    return;
  }
  const added = targetTotal - p.roundBet;
  const raiseDiff = targetTotal - state.currentBet;
  p.coins -= added;
  p.roundBet = targetTotal;
  state.pot += added;
  if (raiseDiff >= state.minRaiseIncrement) {
    state.minRaiseIncrement = raiseDiff;
  }
  state.currentBet = targetTotal;
  if (p.coins === 0) p.allIn = true;
  logAction(`${p.name} raised to total bet ${targetTotal} (+${added}).`);
  advanceTurn();
});

el.refillBtn.addEventListener("click", () => {
  const p = state.players[state.turnIndex];
  if (!p || p.coins > REFILL_THRESHOLD) return;
  p.coins += REFILL_AMOUNT;
  p.folded = false;
  p.allIn = false;
  logAction(`${p.name} refilled +${REFILL_AMOUNT} coins (New balance: ${p.coins}).`);
  renderGame();
});

el.awardPotBtn.addEventListener("click", () => {
  const winnerId = el.winnerSelect.value;
  const winner = state.players.find((p) => p.id === winnerId);
  if (!winner) return;
  const wonAmount = state.pot;
  winner.coins += wonAmount;
  logAction(`${winner.name} won Pot of ${wonAmount} coins!`);
  startHand(false);
});

el.resetTableBtn.addEventListener("click", () => {
  state.pot = 0;
  state.currentBet = 0;
  state.logs = [];
  state.slots.forEach((s) => {
    s.locked = false;
  });
  el.gameScreen.classList.add("hidden");
  el.setupScreen.classList.remove("hidden");
  renderSetup();
});

el.themeSelect.addEventListener("change", (e) => {
  document.body.className = e.target.value;
});

renderSetup();

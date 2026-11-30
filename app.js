const STARTING_COINS = 1000;
const REFILL_THRESHOLD = 50;
const REFILL_AMOUNT = 1000;
const MIN_PLAYERS = 2;
const MAX_PLAYERS = 10;

const BETTING_STAGES = [
  { name: "Round 1/4 • Pre-Flop", hint: "2 hole cards dealt • Blinds posted" },
  { name: "Round 2/4 • Flop", hint: "Open first 3 community cards" },
  { name: "Round 3/4 • Turn", hint: "Open 4th community card" },
  { name: "Round 4/4 • River", hint: "Open 5th card • Final betting round" }
];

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
  stageIndex: 0,
  handCompleted: false,
  selectedWinnerId: null,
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
  stageBadge: document.getElementById("stageBadge"),
  stageHint: document.getElementById("stageHint"),
  currentTurnName: document.getElementById("currentTurnName"),
  currentBetInfo: document.getElementById("currentBetInfo"),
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
  manualShowdownBtn: document.getElementById("manualShowdownBtn"),
  actionLog: document.getElementById("actionLog"),
  winnerModal: document.getElementById("winnerModal"),
  modalPotAmount: document.getElementById("modalPotAmount"),
  winnerChoices: document.getElementById("winnerChoices"),
  confirmWinnerBtn: document.getElementById("confirmWinnerBtn")
};

function logAction(text) {
  state.logs.unshift(text);
  if (state.logs.length > 35) state.logs.pop();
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
  if (!p) return 0;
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

function openWinnerModal() {
  state.handCompleted = true;
  state.selectedWinnerId = null;
  el.confirmWinnerBtn.disabled = true;
  el.modalPotAmount.textContent = state.pot;

  const eligiblePlayers = state.players.filter((p) => !p.folded);
  const candidates = eligiblePlayers.length > 0 ? eligiblePlayers : state.players;

  el.winnerChoices.innerHTML = candidates
    .map(
      (p) => `
      <button type="button" class="winner-choice-btn" data-player-id="${p.id}">
        <span>Player ${p.slotNumber}: ${p.name}</span>
        <small>Coins: ${p.coins}</small>
      </button>
    `
    )
    .join("");

  el.winnerChoices.querySelectorAll(".winner-choice-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      el.winnerChoices
        .querySelectorAll(".winner-choice-btn")
        .forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      state.selectedWinnerId = btn.dataset.playerId;
      el.confirmWinnerBtn.disabled = false;
    });
  });

  if (candidates.length === 1) {
    const onlyBtn = el.winnerChoices.querySelector(".winner-choice-btn");
    if (onlyBtn) onlyBtn.click();
  }

  el.winnerModal.classList.remove("hidden");
  renderGame();
}

function closeWinnerModal() {
  el.winnerModal.classList.add("hidden");
}

function resetAndPostCurrentBlinds() {
  state.pot = 0;
  state.currentBet = 0;
  state.minRaiseIncrement = state.bbAmount;
  state.stageIndex = 0;
  state.handCompleted = false;
  state.selectedWinnerId = null;

  state.players.forEach((p) => {
    p.folded = p.coins === 0;
    p.allIn = p.coins === 0;
    p.roundBet = 0;
    p.actedThisStreet = false;
  });

  const sbPaid = postBlind(state.sbIndex, state.sbAmount);
  const bbPaid = postBlind(state.bbIndex, state.bbAmount);

  // First turn in Pre-Flop is left of Big Blind; BB also gets an option to act when action returns
  const firstTurn = nextIndex(state.bbIndex, (p) => !p.folded && !p.allIn);
  state.turnIndex = firstTurn !== -1 ? firstTurn : state.bbIndex;

  return { sbPaid, bbPaid };
}

function startHand(isFirstHand = false) {
  closeWinnerModal();

  const activePlayers = state.players.filter((p) => p.coins > 0);
  if (activePlayers.length < 2) {
    alert("Minimum 2 players with coins venum next hand-ku. 50 or less coins irundha Refill pannunga.");
    renderGame();
    return;
  }

  if (isFirstHand) {
    state.sbIndex = state.players.findIndex((p) => p.coins > 0);
    state.bbIndex = nextIndex(state.sbIndex, (p) => p.coins > 0);
  } else {
    state.sbIndex = nextIndex(state.sbIndex, (p) => p.coins > 0);
    state.bbIndex = nextIndex(state.sbIndex, (p) => p.coins > 0);
  }

  const { sbPaid, bbPaid } = resetAndPostCurrentBlinds();

  if (state.turnIndex === -1 || state.players.filter((p) => !p.folded && !p.allIn).length === 0) {
    openWinnerModal();
    return;
  }

  const sbName = state.players[state.sbIndex]?.name || "-";
  const bbName = state.players[state.bbIndex]?.name || "-";
  logAction(
    `New hand started (${BETTING_STAGES[0].name}). SB: ${sbName} (${sbPaid}), BB: ${bbName} (${bbPaid}).`
  );
  renderGame();
}

function chooseBlindManually(role, playerIdx) {
  if (state.handCompleted) return;
  const target = state.players[playerIdx];
  if (!target || target.coins === 0) {
    alert("Coins irukkura player-ah mattum SB/BB choose panna mudiyum.");
    return;
  }

  // Refund current hand bets so players can switch SB/BB cleanly at start of hand
  state.players.forEach((p) => {
    p.coins += p.roundBet;
    p.roundBet = 0;
    p.folded = p.coins === 0;
    p.allIn = false;
    p.actedThisStreet = false;
  });

  if (role === "SB") {
    state.sbIndex = playerIdx;
    if (state.bbIndex === playerIdx) {
      state.bbIndex = nextIndex(playerIdx, (p) => p.coins > 0);
    }
  } else {
    state.bbIndex = playerIdx;
    if (state.sbIndex === playerIdx) {
      state.sbIndex = nextIndex(playerIdx, (p) => p.coins > 0);
    }
  }

  const { sbPaid, bbPaid } = resetAndPostCurrentBlinds();
  logAction(
    `Blinds updated: SB -> ${state.players[state.sbIndex].name} (${sbPaid}), BB -> ${state.players[state.bbIndex].name} (${bbPaid}).`
  );
  renderGame();
}

function isBettingRoundComplete() {
  const canAct = state.players.filter((p) => !p.folded && !p.allIn);
  if (canAct.length === 0) return true;
  // Every active player must have acted at least once in this round AND matched the highest bet
  return canAct.every((p) => p.actedThisStreet === true && p.roundBet === state.currentBet);
}

function moveToNextBettingStage() {
  // After Round 4/4 (River), stop rotation and immediately open 2nd page Winner Popup
  if (state.stageIndex >= BETTING_STAGES.length - 1) {
    logAction("4th betting round (River) mudinjiduchu! Who is the Winner popup open aagudhu.");
    openWinnerModal();
    return;
  }

  state.stageIndex += 1;
  state.currentBet = 0;
  state.minRaiseIncrement = state.bbAmount;

  state.players.forEach((p) => {
    p.roundBet = 0;
    p.actedThisStreet = false;
  });

  const canActPlayers = state.players.filter((p) => !p.folded && !p.allIn);
  if (canActPlayers.length <= 1) {
    logAction(`${BETTING_STAGES[state.stageIndex].name} — all-in showdown. Opening Winner popup.`);
    openWinnerModal();
    return;
  }

  // Post-flop action starts with SB (or next active player left of dealer/SB)
  const firstPostFlopTurn =
    !state.players[state.sbIndex].folded && !state.players[state.sbIndex].allIn
      ? state.sbIndex
      : nextIndex(state.sbIndex, (p) => !p.folded && !p.allIn);

  state.turnIndex = firstPostFlopTurn !== -1 ? firstPostFlopTurn : 0;

  logAction(`Next round: ${BETTING_STAGES[state.stageIndex].name} — ${BETTING_STAGES[state.stageIndex].hint}`);
  renderGame();
}

function advanceTurn() {
  const remaining = state.players.filter((p) => !p.folded);
  if (remaining.length <= 1) {
    logAction(`${remaining[0]?.name || "Player"} won! Opening Winner popup.`);
    openWinnerModal();
    return;
  }

  if (isBettingRoundComplete()) {
    moveToNextBettingStage();
    return;
  }

  const next = nextIndex(state.turnIndex, (p) => !p.folded && !p.allIn);
  if (next === -1) {
    moveToNextBettingStage();
    return;
  }

  state.turnIndex = next;
  renderGame();
}

function renderGame() {
  el.potAmount.textContent = state.pot;
  const stage = BETTING_STAGES[state.stageIndex] || BETTING_STAGES[0];
  el.stageBadge.textContent = stage.name;
  el.stageHint.textContent = stage.hint;

  const activePlayer = state.players[state.turnIndex];
  el.currentTurnName.textContent =
    !state.handCompleted && activePlayer
      ? `Player ${activePlayer.slotNumber}: ${activePlayer.name}`
      : "Round Complete — Select Winner";
  el.currentBetInfo.textContent = `Current Bet to Match: ${state.currentBet}`;
  el.controlPlayerName.textContent =
    !state.handCompleted && activePlayer
      ? `Player ${activePlayer.slotNumber}: ${activePlayer.name}`
      : "-";

  el.playersBoard.innerHTML = state.players
    .map((p, idx) => {
      const isTurn = !state.handCompleted && idx === state.turnIndex && !p.folded;
      const isSB = idx === state.sbIndex;
      const isBB = idx === state.bbIndex;

      let blindBadges = `<span class="pill-none">Player</span>`;
      if (isSB && isBB) {
        blindBadges = `<span class="blind-pill pill-sb">SB (${state.sbAmount})</span><span class="blind-pill pill-bb">BB (${state.bbAmount})</span>`;
      } else if (isSB) {
        blindBadges = `<span class="blind-pill pill-sb">SB (${state.sbAmount})</span>`;
      } else if (isBB) {
        blindBadges = `<span class="blind-pill pill-bb">BB (${state.bbAmount})</span>`;
      }

      return `
        <div class="player-tile ${isTurn ? "active-turn" : ""} ${p.folded ? "folded" : ""}">
          <div class="player-name">P${p.slotNumber}: ${p.name}</div>
          <div class="blind-row">${blindBadges}</div>
          <div class="blind-choose-actions">
            <button type="button" class="btn-tiny ${isSB ? "active-sb" : ""}" data-choose-role="SB" data-player-idx="${idx}">Set SB</button>
            <button type="button" class="btn-tiny ${isBB ? "active-bb" : ""}" data-choose-role="BB" data-player-idx="${idx}">Set BB</button>
          </div>
          <div class="player-coins">Coins: ${p.coins}</div>
          <div class="player-meta">
            Round Bet: ${p.roundBet} • ${p.folded ? "Folded" : p.allIn ? "All-In" : "In Hand"}
          </div>
        </div>
      `;
    })
    .join("");

  el.playersBoard.querySelectorAll("[data-choose-role]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const role = btn.dataset.chooseRole;
      const pIdx = Number(btn.dataset.playerIdx);
      chooseBlindManually(role, pIdx);
    });
  });

  if (state.handCompleted || !activePlayer || activePlayer.folded || activePlayer.allIn) {
    [el.foldBtn, el.checkBtn, el.callBtn, el.allInBtn, el.raiseBtn, el.raiseRange, el.raiseInput].forEach(
      (b) => (b.disabled = true)
    );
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
      allIn: false,
      actedThisStreet: false
    }));

  if (chosen.length < MIN_PLAYERS) return;
  state.players = chosen;
  el.setupScreen.classList.add("hidden");
  el.gameScreen.classList.remove("hidden");
  startHand(true);
});

el.foldBtn.addEventListener("click", () => {
  const p = state.players[state.turnIndex];
  p.folded = true;
  p.actedThisStreet = true;
  logAction(`${p.name} folded.`);
  advanceTurn();
});

el.checkBtn.addEventListener("click", () => {
  const p = state.players[state.turnIndex];
  p.actedThisStreet = true;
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
  p.actedThisStreet = true;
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
  p.actedThisStreet = true;

  if (p.roundBet > state.currentBet) {
    const increase = p.roundBet - state.currentBet;
    if (increase >= state.minRaiseIncrement) {
      state.minRaiseIncrement = increase;
    }
    state.currentBet = p.roundBet;
    state.players.forEach((other) => {
      if (other.id !== p.id && !other.folded && !other.allIn) {
        other.actedThisStreet = false;
      }
    });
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
  p.actedThisStreet = true;

  if (raiseDiff >= state.minRaiseIncrement) {
    state.minRaiseIncrement = raiseDiff;
  }
  state.currentBet = targetTotal;
  if (p.coins === 0) p.allIn = true;

  state.players.forEach((other) => {
    if (other.id !== p.id && !other.folded && !other.allIn) {
      other.actedThisStreet = false;
    }
  });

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

el.manualShowdownBtn.addEventListener("click", () => {
  openWinnerModal();
});

el.confirmWinnerBtn.addEventListener("click", () => {
  if (!state.selectedWinnerId) return;
  const winner = state.players.find((p) => p.id === state.selectedWinnerId);
  if (!winner) return;
  const wonAmount = state.pot;
  winner.coins += wonAmount;
  logAction(`🏆 ${winner.name} won Pot of ${wonAmount} coins!`);
  startHand(false);
});

el.resetTableBtn.addEventListener("click", () => {
  closeWinnerModal();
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

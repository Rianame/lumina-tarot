/**
 * 星芒塔罗 · 主交互逻辑
 * 流程：输入问题 → 选择牌阵 → 洗牌抽牌 → 逐张翻牌 → AI / 兜底解读
 */
(function () {
  "use strict";

  const els = {
    question: document.getElementById("question-input"),
    spreadButtons: Array.from(document.querySelectorAll(".spread-option")),
    drawBtn: document.getElementById("draw-btn"),
    settingsBtn: document.getElementById("settings-btn"),
    stageEmpty: document.getElementById("stage-empty"),
    cardRow: document.getElementById("card-row"),
    readingPanel: document.getElementById("reading-panel"),
    readingSource: document.getElementById("reading-source"),
    readingBody: document.getElementById("reading-body"),
    againBtn: document.getElementById("again-btn"),
    modal: document.getElementById("settings-modal"),
    modalClose: document.getElementById("settings-close"),
    modalSave: document.getElementById("settings-save"),
    modalClear: document.getElementById("settings-clear"),
    preset: document.getElementById("preset-select"),
    baseUrl: document.getElementById("base-url"),
    model: document.getElementById("model-name"),
    apiKey: document.getElementById("api-key")
  };

  const state = {
    spread: "single",
    cards: [],
    busy: false,
    readingStarted: false
  };

  /* ========== 设置弹窗 ========== */

  function initPresetOptions() {
    Object.entries(TarotSettings.PRESETS).forEach(([key, preset]) => {
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent = preset.label;
      els.preset.appendChild(opt);
    });
  }

  function fillSettingsFields() {
    const s = TarotSettings.load();
    els.preset.value = s.preset;
    els.baseUrl.value = s.baseUrl;
    els.model.value = s.model;
    els.apiKey.value = s.apiKey;
  }

  function openModal() { els.modal.classList.remove("hidden"); }
  function closeModal() { els.modal.classList.add("hidden"); }

  function bindSettings() {
    initPresetOptions();
    fillSettingsFields();

    els.settingsBtn.addEventListener("click", openModal);
    els.modalClose.addEventListener("click", closeModal);
    els.modal.addEventListener("click", (e) => { if (e.target === els.modal) closeModal(); });

    els.preset.addEventListener("change", () => {
      const preset = TarotSettings.PRESETS[els.preset.value];
      if (preset) {
        els.baseUrl.value = preset.baseUrl;
        if (!els.model.value) els.model.placeholder = preset.modelPlaceholder;
      }
    });

    els.modalSave.addEventListener("click", () => {
      TarotSettings.save({
        preset: els.preset.value,
        baseUrl: els.baseUrl.value.trim(),
        model: els.model.value.trim(),
        apiKey: els.apiKey.value.trim()
      });
      closeModal();
    });

    els.modalClear.addEventListener("click", () => {
      TarotSettings.clear();
      fillSettingsFields();
    });
  }

  /* ========== 牌阵选择 ========== */

  function bindSpread() {
    els.spreadButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        els.spreadButtons.forEach((b) => {
          b.classList.remove("selected");
          b.setAttribute("aria-checked", "false");
        });
        btn.classList.add("selected");
        btn.setAttribute("aria-checked", "true");
        state.spread = btn.dataset.spread;
      });
    });
  }

  /* ========== 抽牌 ========== */

  function shuffleDeck(count) {
    const deck = MAJOR_ARCANA.slice();
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck.slice(0, count).map((card) => ({
      card,
      orientation: Math.random() < 0.5 ? "up" : "rev"
    }));
  }

  function renderCards() {
    els.stageEmpty.style.display = "none";
    els.cardRow.innerHTML = "";
    const spread = SPREADS[state.spread];

    state.cards.forEach((entry, index) => {
      const cardEl = document.createElement("div");
      cardEl.className = "tarot-card";
      cardEl.dataset.index = String(index);
      if (entry.orientation === "rev") cardEl.classList.add("reversed");

      const front = document.createElement("div");
      front.className = "card-face card-front";
      front.innerHTML =
        `<span class="card-num">${String(entry.card.id).padStart(2, "0")}</span>` +
        `<span class="card-art"><span class="card-icon">${entry.card.icon || ""}</span></span>` +
        `<span class="card-name">${escapeHtml(entry.card.name)}</span>` +
        `<span class="card-en">${escapeHtml(entry.card.en)}</span>` +
        `<span class="card-orient">${TarotReading.orientationText(entry.orientation)}</span>`;

      const back = document.createElement("div");
      back.className = "card-face card-back";

      const inner = document.createElement("div");
      inner.className = "card-inner";
      inner.appendChild(back);
      inner.appendChild(front);
      cardEl.appendChild(inner);

      cardEl.addEventListener("click", () => flipCard(cardEl, index));
      els.cardRow.appendChild(cardEl);
    });
  }

  function flipCard(cardEl, index) {
    if (cardEl.classList.contains("flipped")) return;
    cardEl.classList.add("flipped");
    const allFlipped = Array.from(els.cardRow.children).every((c) => c.classList.contains("flipped"));
    if (allFlipped && !state.readingStarted) {
      state.readingStarted = true;
      requestReading();
    }
  }

  async function draw() {
    if (state.busy) return;
    state.busy = true;
    state.readingStarted = false;
    els.drawBtn.disabled = true;
    els.readingPanel.classList.remove("visible");
    els.readingBody.innerHTML = "";

    const spread = SPREADS[state.spread];
    state.cards = shuffleDeck(spread.positions.length);
    renderCards();

    // 发牌动画结束后依次翻开
    await wait(560);
    for (let i = 0; i < state.cards.length; i++) {
      const el = els.cardRow.children[i];
      flipCard(el, i);
      await wait(420);
    }

    state.busy = false;
    els.drawBtn.disabled = false;
  }

  /* ========== 解读 ========== */

  async function requestReading() {
    els.readingPanel.classList.add("visible");
    els.readingSource.textContent = "解读生成中…";
    els.readingBody.innerHTML = '<p class="reading-loading">✦ 牌面正在浮现，请稍候 ✦</p>';

    const question = els.question.value.trim();
    const result = await TarotAI.interpret(question, state.spread, state.cards);

    els.readingSource.textContent = result.source === "ai" ? "AI 解读" : "内置静态解读";
    els.readingBody.innerHTML = renderMarkdown(result.text);
    if (result.note) {
      const note = document.createElement("p");
      note.className = "reading-note";
      note.textContent = result.note;
      els.readingBody.appendChild(note);
    }
    els.readingPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  /* ========== 轻量 Markdown 渲染（先转义防注入） ========== */

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderMarkdown(text) {
    const lines = escapeHtml(text).split(/\r?\n/);
    const html = [];
    let inList = false;

    const closeList = () => { if (inList) { html.push("</ul>"); inList = false; } };

    lines.forEach((raw) => {
      const line = raw.trim();
      if (!line) { closeList(); return; }

      if (line.startsWith("### ")) {
        closeList();
        html.push(`<h3>${inlineFormat(line.slice(4))}</h3>`);
      } else if (line.startsWith("## ")) {
        closeList();
        html.push(`<h2>${inlineFormat(line.slice(3))}</h2>`);
      } else if (line.startsWith("- ") || line.startsWith("• ")) {
        if (!inList) { html.push("<ul>"); inList = true; }
        html.push(`<li>${inlineFormat(line.slice(2))}</li>`);
      } else {
        closeList();
        html.push(`<p>${inlineFormat(line)}</p>`);
      }
    });
    closeList();
    return html.join("");
  }

  function inlineFormat(line) {
    return line.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  }

  /* ========== 重置 ========== */

  function reset() {
    state.cards = [];
    state.readingStarted = false;
    els.cardRow.innerHTML = "";
    els.stageEmpty.style.display = "";
    els.readingPanel.classList.remove("visible");
    els.question.focus();
  }

  function wait(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

  /* ========== 绑定启动 ========== */

  els.drawBtn.addEventListener("click", draw);
  els.againBtn.addEventListener("click", reset);

  bindSettings();
  bindSpread();
})();

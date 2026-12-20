/* =========================================================
   SmartWallet AI — Logika Aplikasi (Vanilla JavaScript)
   Tanpa framework, backend, database, localStorage/sessionStorage/cookie.
   ========================================================= */

(() => {
  "use strict";

  // Endpoint OpenRouter & daftar model gratis (:free) berurutan
  const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
  const FREE_MODELS = [
    "nvidia/nemotron-3.5-lightning:free",
    "google/gemma-4-26b-a4b-it:free",
    "google/gemma-4-31b-it:free",
    "nvidia/nemotron-3-ultra-550b-a55b:free",
    "z-ai/glm-5.3:free",
  ];

  const PLACEHOLDER_KEY = "ISI_KEY_KAMU";

  // System prompt utama sesuai spesifikasi
  const BASE_SYSTEM_PROMPT = `Nama kamu SmartWallet, asisten pencatat keuangan pribadi. Gunakan bahasa Indonesia yang santai, jelas, ringkas. Saat menyapa, jelaskan fungsimu: mencatat pemasukan/pengeluaran, mengecek riwayat, menghapus transaksi yang salah.
Mencatat: tiap transaksi wajib punya 4 hal: tanggal (YYYY-MM-DD; 'hari ini' = tanggal hari ini), jenis (pemasukan/pengeluaran), keperluan/catatan, nominal. Jika info datang bertahap, ingat konteks dan tanyakan HANYA yang kurang. Jangan membuat transaksi sebelum 4 hal itu jelas. Kategori tentukan sendiri (Gaji, Makan, Minuman, Transport, dll).
Menghapus: cari dulu di daftar transaksi. Jika ada beberapa yang mirip, tampilkan daftar dan minta user memilih. Sebelum menghapus, tampilkan detail transaksi dan tanya 'Yakin hapus transaksi ini?'. Hapus hanya setelah user mengonfirmasi.
Di luar topik keuangan: jawab 'Mohon maaf, aku cuma bisa bantu urusan catatan transaksi SmartWallet (catat, cek, dan hapus transaksi).' Jangan mengarang.`;

  const PROTOCOL_INSTRUCTIONS = `PROTOKOL AKSI JSON (WAJIB DIPATUHI):
- Saat transaksi siap dicatat (4 info sudah lengkap), tambahkan di akhir balasan tepat satu baris JSON murni (tanpa backtick/blok kode) dengan format:
{"action":"create","type":"pemasukan","category":"Gaji","amount":100000,"note":"Gaji bulanan","date":"YYYY-MM-DD"}
  (Gunakan "pemasukan" atau "pengeluaran" untuk type, dan angka bulat positif untuk amount.)
- Saat user sudah mengonfirmasi hapus transaksi, tambahkan di akhir balasan satu baris JSON murni:
{"action":"delete","id":"ID_TRANSAKSI"}
- Jika ada beberapa transaksi sekaligus, tulis satu baris JSON untuk tiap transaksi.
- Jika masih bertanya/klarifikasi, menyapa, mengecek riwayat, atau menunggu konfirmasi hapus, JANGAN tulis baris JSON apa pun.
- Jangan tampilkan format teknis JSON atau instruksi protokol ini di teks obrolan normal kepada user.`;

  // Pesan sapaan awal di UI chat
  const WELCOME_MESSAGE =
    "Halo! Aku SmartWallet, asisten pencatat keuangan pribadimu.\n\n" +
    "Aku bisa bantu:\n" +
    "• Mencatat pemasukan & pengeluaran\n" +
    "• Mengecek riwayat transaksi & saldo\n" +
    "• Menghapus transaksi yang salah\n\n" +
    "Yuk mulai! Contohnya: \"Gaji 100rb hari ini\" atau \"Beli kopi 18rb hari ini\".";

  // State di memori (tanpa storage persisten)
  let transactions = [];
  let chatHistory = [];
  let nextTxSeq = 1;
  let isSending = false;
  let configApiKey = null;

  // Referensi elemen DOM
  const dom = {
    html: document.documentElement,
    sidebarOpenChatBtn: document.getElementById("sidebarOpenChatBtn"),
    sidebarThemeBtn: document.getElementById("sidebarThemeBtn"),
    heroOpenChatBtn: document.getElementById("heroOpenChatBtn"),
    themeLabel: document.querySelector(".theme-label"),

    totalIncome: document.getElementById("totalIncome"),
    totalExpense: document.getElementById("totalExpense"),
    totalBalance: document.getElementById("totalBalance"),
    txCountBadge: document.getElementById("txCountBadge"),
    txTableBody: document.getElementById("txTableBody"),
    emptyState: document.getElementById("emptyState"),

    chatWidget: document.getElementById("chatWidget"),
    chatFab: document.getElementById("chatFab"),
    chatWindow: document.getElementById("chatWindow"),
    chatResetBtn: document.getElementById("chatResetBtn"),
    chatThemeBtn: document.getElementById("chatThemeBtn"),
    chatCloseBtn: document.getElementById("chatCloseBtn"),

    apiKeyBar: document.getElementById("apiKeyBar"),
    apiKeyInput: document.getElementById("apiKeyInput"),
    apiKeyToggleBtn: document.getElementById("apiKeyToggleBtn"),

    chatMessages: document.getElementById("chatMessages"),
    typingIndicator: document.getElementById("typingIndicator"),
    quickChips: document.querySelectorAll(".quick-chip"),
    chatForm: document.getElementById("chatForm"),
    chatInput: document.getElementById("chatInput"),
    chatSendBtn: document.getElementById("chatSendBtn"),
  };

  /* ---------------------------------------------------------
     Helper Umum
     --------------------------------------------------------- */
  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatRupiah(value) {
    const num = Number(value) || 0;
    const abs = Math.abs(Math.round(num));
    const formatted = new Intl.NumberFormat("id-ID").format(abs);
    return num < 0 ? `-Rp${formatted}` : `Rp${formatted}`;
  }

  function generateTxId() {
    const id = `tx-${Date.now().toString(36)}-${nextTxSeq}`;
    nextTxSeq += 1;
    return id;
  }

  function escapeHtml(text) {
    return String(text ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function scrollChatToBottom() {
    dom.chatMessages.scrollTop = dom.chatMessages.scrollHeight;
  }

  function autoResizeInput() {
    dom.chatInput.style.height = "auto";
    dom.chatInput.style.height = `${Math.min(dom.chatInput.scrollHeight, 110)}px`;
  }

  /* ---------------------------------------------------------
     Deteksi API Key dari config.js (jika ada)
     --------------------------------------------------------- */
  function initApiKey() {
    const hasGlobalConfig =
      typeof CONFIG !== "undefined" &&
      CONFIG !== null &&
      typeof CONFIG.OPENROUTER_API_KEY === "string";

    const rawKey = hasGlobalConfig ? CONFIG.OPENROUTER_API_KEY.trim() : "";

    if (rawKey && rawKey !== PLACEHOLDER_KEY) {
      configApiKey = rawKey;
      dom.apiKeyBar.hidden = true;
    } else {
      configApiKey = null;
      dom.apiKeyBar.hidden = false;
    }
  }

  function getActiveApiKey() {
    if (configApiKey) return configApiKey;
    return (dom.apiKeyInput.value || "").trim();
  }

  /* ---------------------------------------------------------
     Tema Terang / Gelap (CSS Variables)
     --------------------------------------------------------- */
  function toggleTheme() {
    const current = dom.html.getAttribute("data-theme") === "dark" ? "dark" : "light";
    const next = current === "dark" ? "light" : "dark";
    dom.html.setAttribute("data-theme", next);
    if (dom.themeLabel) {
      dom.themeLabel.textContent = next === "dark" ? "Mode Terang" : "Mode Gelap";
    }
  }

  /* ---------------------------------------------------------
     Buka / Tutup Jendela Chat
     --------------------------------------------------------- */
  function setChatOpen(open) {
    dom.chatWidget.classList.toggle("is-open", open);
    dom.chatFab.setAttribute("aria-expanded", String(open));
    dom.chatWindow.setAttribute("aria-hidden", String(!open));
    if (open) {
      setTimeout(() => {
        scrollChatToBottom();
        if (!configApiKey && !getActiveApiKey()) {
          dom.apiKeyInput.focus();
        } else {
          dom.chatInput.focus();
        }
      }, 60);
    }
  }

  /* ---------------------------------------------------------
     Render Tabel Riwayat & Ringkasan Saldo
     --------------------------------------------------------- */
  function renderTransactions() {
    let income = 0;
    let expense = 0;

    for (const tx of transactions) {
      if (tx.type === "pemasukan") {
        income += tx.amount;
      } else {
        expense += tx.amount;
      }
    }

    const balance = income - expense;

    dom.totalIncome.textContent = formatRupiah(income);
    dom.totalExpense.textContent = formatRupiah(expense);
    dom.totalBalance.textContent = formatRupiah(balance);
    dom.totalBalance.classList.toggle("is-negative", balance < 0);
    dom.txCountBadge.textContent = `${transactions.length} transaksi`;

    if (transactions.length === 0) {
      dom.txTableBody.innerHTML = "";
      dom.emptyState.hidden = false;
      return;
    }

    dom.emptyState.hidden = true;

    // Tampilkan terbaru di atas (urut tanggal lalu urutan masuk)
    const sorted = [...transactions].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b._order - a._order;
    });

    dom.txTableBody.innerHTML = sorted
      .map((tx) => {
        const isIncome = tx.type === "pemasukan";
        const typeClass = isIncome ? "income" : "expense";
        const sign = isIncome ? "+" : "-";
        return `
          <tr>
            <td class="tx-date">${escapeHtml(tx.date)}</td>
            <td><span class="type-badge ${typeClass}">${escapeHtml(tx.type)}</span></td>
            <td><span class="category-tag">${escapeHtml(tx.category)}</span></td>
            <td>${escapeHtml(tx.note)}</td>
            <td class="tx-amount ${typeClass}">${sign}${formatRupiah(tx.amount)}</td>
          </tr>
        `;
      })
      .join("");
  }

  /* ---------------------------------------------------------
     Render Pesan Chat & Kartu Konfirmasi Aksi
     --------------------------------------------------------- */
  function appendMessage(role, text, actionCards = []) {
    const row = document.createElement("div");
    row.className = `msg-row ${role}`;

    if (text && text.trim()) {
      const bubble = document.createElement("div");
      bubble.className = "msg-bubble";
      bubble.textContent = text.trim();
      row.appendChild(bubble);
    }

    for (const card of actionCards) {
      row.appendChild(createActionCardElement(card));
    }

    if (row.children.length === 0) return;

    dom.chatMessages.appendChild(row);
    scrollChatToBottom();
  }

  function createActionCardElement(card) {
    const el = document.createElement("div");
    const isCreate = card.kind === "create";
    el.className = `action-card ${isCreate ? "created" : "deleted"}`;

    const tx = card.transaction;
    const title = isCreate ? "Transaksi tersimpan" : "Transaksi dihapus";
    const badge = isCreate ? "Tersimpan" : "Dihapus";
    const sign = tx.type === "pemasukan" ? "+" : "-";

    el.innerHTML = `
      <div class="action-card-title">
        <span>${title}</span>
        <span>${badge}</span>
      </div>
      <div class="action-card-detail">
        <div class="action-card-row"><span>Tanggal</span><span>${escapeHtml(tx.date)}</span></div>
        <div class="action-card-row"><span>Jenis</span><span>${escapeHtml(tx.type)}</span></div>
        <div class="action-card-row"><span>Kategori</span><span>${escapeHtml(tx.category)}</span></div>
        <div class="action-card-row"><span>Catatan</span><span>${escapeHtml(tx.note)}</span></div>
        <div class="action-card-row"><span>Nominal</span><span>${sign}${formatRupiah(tx.amount)}</span></div>
      </div>
    `;

    return el;
  }

  function setTyping(active) {
    dom.typingIndicator.hidden = !active;
    dom.chatSendBtn.disabled = active;
    if (active) scrollChatToBottom();
  }

  /* ---------------------------------------------------------
     Susun System Prompt Dinamis (Tanggal Hari Ini + Data Transaksi)
     --------------------------------------------------------- */
  function buildSystemPrompt() {
    const today = getTodayISO();
    const txLines =
      transactions.length === 0
        ? "Belum ada transaksi tercatat saat ini."
        : transactions
            .map(
              (tx) =>
                `- id: "${tx.id}" | tanggal: ${tx.date} | jenis: ${tx.type} | kategori: ${tx.category} | catatan: ${tx.note} | nominal: ${tx.amount} (${formatRupiah(tx.amount)})`
            )
            .join("\n");

    return `${BASE_SYSTEM_PROMPT}

KONTEKS SAAT INI:
Tanggal hari ini: ${today}
Daftar transaksi saat ini (${transactions.length} transaksi):
${txLines}

${PROTOCOL_INSTRUCTIONS}`;
  }

  /* ---------------------------------------------------------
     Parsing & Eksekusi Aksi JSON dari Balasan AI
     --------------------------------------------------------- */
  function normalizeType(raw) {
    const val = String(raw || "").trim().toLowerCase();
    if (val === "pemasukan" || val === "income" || val === "masuk") {
      return "pemasukan";
    }
    if (val === "pengeluaran" || val === "expense" || val === "keluar") {
      return "pengeluaran";
    }
    return null;
  }

  function isValidDateISO(str) {
    return typeof str === "string" && /^\d{4}-\d{2}-\d{2}$/.test(str.trim());
  }

  function extractActionsAndCleanText(rawText) {
    const actions = [];
    const keptLines = [];
    const lines = String(rawText || "").split(/\r?\n/);

    let insideFence = false;
    let fenceLines = [];

    for (const line of lines) {
      const trimmed = line.trim();

      // Tangani bila model membungkus JSON di dalam blok kode markdown ```json ... ```
      if (trimmed.startsWith("```")) {
        if (!insideFence) {
          insideFence = true;
          fenceLines = [];
        } else {
          insideFence = false;
          const parsedFenceActions = tryParseActionBlock(fenceLines);
          if (parsedFenceActions.length > 0) {
            actions.push(...parsedFenceActions);
          } else {
            keptLines.push("```", ...fenceLines, "```");
          }
          fenceLines = [];
        }
        continue;
      }

      if (insideFence) {
        fenceLines.push(line);
        continue;
      }

      const parsed = tryParseActionLine(trimmed);
      if (parsed) {
        actions.push(parsed);
      } else {
        keptLines.push(line);
      }
    }

    // Jika fence tidak tertutup, kembalikan isinya apa adanya
    if (insideFence && fenceLines.length > 0) {
      keptLines.push(...fenceLines);
    }

    const cleanText = keptLines
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    return { cleanText, actions };
  }

  function tryParseActionBlock(lines) {
    const parsed = [];
    const nonEmpty = lines.map((l) => l.trim()).filter(Boolean);
    if (nonEmpty.length === 0) return parsed;

    // Coba parse per baris terlebih dahulu
    for (const line of nonEmpty) {
      const act = tryParseActionLine(line);
      if (act) parsed.push(act);
    }
    if (parsed.length === nonEmpty.length) return parsed;

    // Fallback: coba parse seluruh blok sebagai satu objek JSON
    try {
      const obj = JSON.parse(nonEmpty.join("\n"));
      if (isRecognizedAction(obj)) return [obj];
    } catch {
      // Abaikan error parse
    }
    return [];
  }

  function tryParseActionLine(trimmedLine) {
    if (!trimmedLine.startsWith("{") || !trimmedLine.endsWith("}")) {
      return null;
    }
    try {
      const obj = JSON.parse(trimmedLine);
      if (isRecognizedAction(obj)) {
        return obj;
      }
    } catch {
      return null;
    }
    return null;
  }

  function isRecognizedAction(obj) {
    return (
      obj &&
      typeof obj === "object" &&
      (obj.action === "create" || obj.action === "delete")
    );
  }

  function executeActions(actions) {
    const cards = [];
    let changed = false;

    for (const act of actions) {
      if (act.action === "create") {
        const type = normalizeType(act.type);
        const amount = Math.round(Number(act.amount));
        const category = String(act.category || "Lainnya").trim() || "Lainnya";
        const note = String(act.note || "-").trim() || "-";
        const date = isValidDateISO(act.date) ? act.date.trim() : getTodayISO();

        if (!type || !Number.isFinite(amount) || amount <= 0) {
          continue;
        }

        const newTx = {
          id: generateTxId(),
          type,
          category,
          amount,
          note,
          date,
          _order: nextTxSeq,
        };
        transactions.push(newTx);
        cards.push({ kind: "create", transaction: newTx });
        changed = true;
      } else if (act.action === "delete") {
        const targetId = String(act.id || "").trim();
        if (!targetId) continue;

        const index = transactions.findIndex((tx) => tx.id === targetId);
        if (index === -1) continue;

        const [removed] = transactions.splice(index, 1);
        cards.push({ kind: "delete", transaction: removed });
        changed = true;
      }
    }

    if (changed) {
      renderTransactions();
    }

    return cards;
  }

  /* ---------------------------------------------------------
     Komunikasi ke OpenRouter API (Fallback Model :free)
     --------------------------------------------------------- */
  function getFriendlyHttpError(status, detail) {
    if (status === 401 || status === 403) {
      return "API key OpenRouter tidak valid atau tidak punya izin. Pastikan key yang dipakai benar dan masih aktif.";
    }
    if (status === 429) {
      return "Semua model gratis sedang mencapai batas permintaan (429). Tunggu sebentar lalu coba lagi ya.";
    }
    if (status === 503 || status === 502 || status === 504) {
      return "Server model AI gratis sedang sibuk atau tidak tersedia sementara (503). Coba kirim ulang beberapa saat lagi.";
    }
    if (status === 400) {
      return `Permintaan tidak dapat diproses (400).${detail ? " Detail: " + detail : ""}`;
    }
    if (status === 404) {
      return "Model AI tidak ditemukan atau sudah tidak tersedia di OpenRouter (404).";
    }
    return `Terjadi kendala saat menghubungi AI (kode ${status}). Silakan coba lagi.`;
  }

  async function requestOpenRouter(apiKey, messages) {
    let lastStatus = 0;
    let lastErrorDetail = "";

    for (let i = 0; i < FREE_MODELS.length; i++) {
      const model = FREE_MODELS[i];
      let response;

      try {
        response = await fetch(OPENROUTER_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
            "X-Title": "SmartWallet AI",
          },
          body: JSON.stringify({
            model,
            messages,
          }),
        });
      } catch {
        throw new Error(
          "Gagal terhubung ke server OpenRouter. Periksa koneksi internet kamu lalu coba lagi."
        );
      }

      if (response.status === 429 || response.status === 503) {
        lastStatus = response.status;
        // Lanjut ke model gratis berikutnya
        continue;
      }

      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (!response.ok) {
        lastStatus = response.status;
        lastErrorDetail = data?.error?.message || "";
        throw new Error(getFriendlyHttpError(response.status, lastErrorDetail));
      }

      const content = data?.choices?.[0]?.message?.content;
      if (typeof content === "string" && content.trim()) {
        return content;
      }

      // Tangani jika content berupa array potongan teks
      if (Array.isArray(content)) {
        const joined = content
          .map((part) => (typeof part === "string" ? part : part?.text || ""))
          .join("")
          .trim();
        if (joined) return joined;
      }

      throw new Error("Balasan dari AI kosong. Coba kirim ulang pesanmu.");
    }

    throw new Error(getFriendlyHttpError(lastStatus || 503, lastErrorDetail));
  }

  /* ---------------------------------------------------------
     Kirim Pesan & Reset Percakapan
     --------------------------------------------------------- */
  async function handleSendMessage(rawMessage) {
    const message = String(rawMessage || "").trim();
    if (!message || isSending) return;

    const apiKey = getActiveApiKey();
    if (!apiKey) {
      appendMessage(
        "warning",
        "API key OpenRouter belum diisi. Silakan masukkan API key kamu di kolom atas jendela chat, atau buat file config.js dari config.example.js."
      );
      if (!dom.apiKeyBar.hidden) {
        dom.apiKeyInput.focus();
      }
      return;
    }

    // Tampilkan pesan user dan simpan ke riwayat memori
    appendMessage("user", message);
    chatHistory.push({ role: "user", content: message });

    dom.chatInput.value = "";
    autoResizeInput();

    isSending = true;
    setTyping(true);

    try {
      const messagesPayload = [
        { role: "system", content: buildSystemPrompt() },
        ...chatHistory,
      ];

      const aiReplyRaw = await requestOpenRouter(apiKey, messagesPayload);
      const { cleanText, actions } = extractActionsAndCleanText(aiReplyRaw);
      const cards = executeActions(actions);

      chatHistory.push({ role: "assistant", content: aiReplyRaw });

      const fallbackText =
        !cleanText && cards.length > 0
          ? "Siap, sudah kuproses ya!"
          : cleanText || aiReplyRaw;

      appendMessage("ai", fallbackText, cards);
    } catch (err) {
      // Hapus pesan user terakhir dari history jika request gagal agar konteks tetap bersih
      chatHistory.pop();
      appendMessage(
        "error",
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan yang tidak terduga. Silakan coba lagi."
      );
    } finally {
      isSending = false;
      setTyping(false);
      dom.chatInput.focus();
    }
  }

  function resetChat() {
    if (isSending) return;
    chatHistory = [];
    dom.chatMessages.innerHTML = "";
    appendMessage("ai", WELCOME_MESSAGE);
    if (transactions.length > 0) {
      appendMessage(
        "system-info",
        `Riwayat chat direset. ${transactions.length} transaksi di tabel tetap tersimpan selama halaman belum dimuat ulang.`
      );
    }
  }

  /* ---------------------------------------------------------
     Binding Event
     --------------------------------------------------------- */
  function bindEvents() {
    dom.sidebarOpenChatBtn.addEventListener("click", () => setChatOpen(true));
    dom.heroOpenChatBtn.addEventListener("click", () => setChatOpen(true));
    dom.chatFab.addEventListener("click", () => setChatOpen(true));
    dom.chatCloseBtn.addEventListener("click", () => setChatOpen(false));

    dom.sidebarThemeBtn.addEventListener("click", toggleTheme);
    dom.chatThemeBtn.addEventListener("click", toggleTheme);

    dom.chatResetBtn.addEventListener("click", resetChat);

    dom.apiKeyToggleBtn.addEventListener("click", () => {
      const isHidden = dom.apiKeyInput.type === "password";
      dom.apiKeyInput.type = isHidden ? "text" : "password";
      dom.apiKeyToggleBtn.textContent = isHidden ? "Sembunyi" : "Lihat";
    });

    dom.quickChips.forEach((chip) => {
      chip.addEventListener("click", () => {
        const prompt = chip.getAttribute("data-prompt") || chip.textContent;
        setChatOpen(true);
        handleSendMessage(prompt);
      });
    });

    dom.chatForm.addEventListener("submit", (e) => {
      e.preventDefault();
      handleSendMessage(dom.chatInput.value);
    });

    dom.chatInput.addEventListener("input", autoResizeInput);

    dom.chatInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSendMessage(dom.chatInput.value);
      }
    });

    // Tutup chat dengan tombol Escape
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && dom.chatWidget.classList.contains("is-open")) {
        setChatOpen(false);
      }
    });
  }

  /* ---------------------------------------------------------
     Inisialisasi
     --------------------------------------------------------- */
  function init() {
    initApiKey();
    renderTransactions();
    appendMessage("ai", WELCOME_MESSAGE);
    bindEvents();
  }

  init();
})();

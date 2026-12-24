// ✅ Jogos cadastrados (6 a 8 dezenas)
const jogos = [
  [1, 11, 20, 30, 31, 38, 47, 49, 54],
  [2, 3, 16, 17, 19, 25, 36, 39],
  [26, 29, 41, 45, 46, 56, 59],
  [1, 6, 12, 35, 48, 51, 55],
  [2, 5, 9, 32, 33, 37, 44],
  [10, 15, 24, 38, 52, 57, 58],
  [8, 21, 23, 34, 36, 43, 53],
  [7, 14, 27, 28, 50, 54, 60],
  [4, 13, 18, 22, 39, 40, 42],
];

const MIN_DEZENAS = 6;
const MAX_DEZENAS = 15;

const ids = ["r1", "r2", "r3", "r4", "r5", "r6"];
const elMsg = document.getElementById("msg");
const elResultado = document.getElementById("resultado");
const btnLimpar = document.getElementById("btnLimpar");
const btnVirada = document.getElementById("btnVirada");
const btnTeste = document.getElementById("btnTeste");
const btnTema = document.getElementById("themeToggle");
const themeIcon = btnTema?.querySelector(".theme-icon");
const themeLabel = btnTema?.querySelector(".theme-label");
const themeMeta = document.querySelector('meta[name="theme-color"]');
const gameCount = document.getElementById("gameCount");
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const desktopQuery = window.matchMedia("(min-width: 721px)");
const MEGA_SENA_API = "https://loteriascaixa-api.herokuapp.com/api/megasena";

const PREMIO_CELEBRACAO = {
  QUADRA: { duracaoMs: 4000, dinheiro: 0, painel: 8, dourados: 20 },
  QUINA: { duracaoMs: 6000, dinheiro: 24, painel: 10, dourados: 0 },
  SENA: { duracaoMs: 10000, dinheiro: 48, painel: 12, dourados: 34 }
};
const EMOJIS_RIQUEZA_SENA = [
  "💰",
  "💵",
  "💶",
  "💷",
  "💴",
  "💸",
  "🤑",
  "🪙",
  "💲",
  "💎",
  "👑",
  "🏆",
  "🥇",
  "🍾",
  "🥂",
  "🏦",
  "💳",
  "🏎️",
  "🛥️",
  "✈️",
  "🚁",
  "🏰",
  "🏝️",
  "💍",
  "⌚",
  "🎩",
  "🤵",
  "😎",
  "🍀",
  "✨",
  "🌟",
  "🎉",
  "🎊",
  "🎆",
  "🥳"
];
const EMOJIS_CHUVA_PREMIO = {
  QUADRA: ["🪙", "💸", "✨", "🍀", "🌟"],
  QUINA: ["💰", "💵", "🪙", "✨", "🎉", "🎊"],
  SENA: EMOJIS_RIQUEZA_SENA
};

let premioAnimado = "";
let celebrationTimer = null;
let senaTimers = [];
let senaEscHandler = null;

btnLimpar?.addEventListener("click", limpar);
btnVirada?.addEventListener("click", () => buscarConcurso(3100));
btnTeste?.addEventListener("click", () => buscarConcurso(3099));

function atualizarControleTema() {
  const temaClaro = document.documentElement.dataset.theme === "light";

  if (themeIcon) themeIcon.textContent = temaClaro ? "☀" : "☾";
  if (themeLabel) themeLabel.textContent = temaClaro ? "Modo claro" : "Modo escuro";
  if (themeMeta) themeMeta.setAttribute("content", temaClaro ? "#edf5ef" : "#064e3b");
  btnTema?.setAttribute("aria-pressed", String(temaClaro));
  btnTema?.setAttribute(
    "aria-label",
    temaClaro ? "Ativar modo escuro" : "Ativar modo claro"
  );
}

btnTema?.addEventListener("click", () => {
  const novoTema = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = novoTema;
  localStorage.setItem("mega-theme", novoTema);
  atualizarControleTema();
});

atualizarControleTema();

// 🔥 dispara ao digitar (conferência parcial)
ids.forEach((id, idx) => {
  const input = document.getElementById(id);
  if (!input) return;

  input.addEventListener("input", () => {
    // só dígitos, no máximo 2
    const cleaned = String(input.value).replace(/\D/g, "").slice(0, 2);
    input.value = cleaned;

    // auto-avança quando digita 2 dígitos (melhora muito no celular)
    if (cleaned.length === 2 && idx < ids.length - 1) {
      document.getElementById(ids[idx + 1])?.focus();
    }

    atualizarConferencia();
  });
});

// primeira renderização
renderJogosIniciais();
renderStatus("Digite as dezenas do resultado.");

/* =========================
   FUNÇÕES
========================= */

function limpar() {
  encerrarCelebracaoAtiva(true);
  premioAnimado = "";
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  renderStatus("Digite as dezenas do resultado.");
  renderJogosIniciais();
}

async function buscarConcurso(concurso) {
  const botoes = [btnVirada, btnTeste].filter(Boolean);
  botoes.forEach(botao => {
    botao.disabled = true;
    botao.setAttribute("aria-busy", "false");
  });

  const botaoAtivo = concurso === 3100 ? btnVirada : btnTeste;
  botaoAtivo?.setAttribute("aria-busy", "true");
  renderStatus(`Buscando o concurso ${concurso}...`);

  try {
    const response = await fetch(`${MEGA_SENA_API}/${concurso}`, {
      headers: { Accept: "application/json" }
    });

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error(`O concurso ${concurso} ainda não está disponível na API.`);
      }
      throw new Error(`Não foi possível consultar o concurso ${concurso}.`);
    }

    const dados = await response.json();
    const dezenas = (Array.isArray(dados.dezenas) ? dados.dezenas : dados.dezenasOrdemSorteio)
      ?.map(valor => Number(String(valor).replace(/\D/g, "")))
      .filter(numero => Number.isInteger(numero) && numero >= 1 && numero <= 60);

    if (!dezenas || new Set(dezenas).size !== 6 || dezenas.length !== 6) {
      throw new Error(`A API não retornou seis dezenas válidas para o concurso ${concurso}.`);
    }

    const dezenasOrdenadas = [...dezenas].sort((a, b) => a - b);
    ids.forEach((id, indice) => {
      const input = document.getElementById(id);
      if (input) input.value = pad2(dezenasOrdenadas[indice]);
    });

    atualizarConferencia();
    renderStatus(`Resultado do concurso ${concurso}:`, formatLista(dezenasOrdenadas));
  } catch (erro) {
    const mensagem = erro instanceof Error
      ? erro.message
      : `Não foi possível consultar o concurso ${concurso}.`;
    renderStatus(mensagem);
  } finally {
    botoes.forEach(botao => {
      botao.disabled = false;
      botao.setAttribute("aria-busy", "false");
    });
  }
}

function renderStatus(mensagem, numeros = "") {
  if (!elMsg) return;
  elMsg.classList.remove("prize-quadra", "prize-quina", "prize-sena");
  elMsg.querySelector(".prize-banner")?.remove();
  elMsg.querySelector(".prize-confetti")?.remove();

  if (numeros) {
    elMsg.innerHTML = `
      <span class="status-line">${mensagem}</span>
      <span class="status-numbers">${numeros}</span>
    `;
    elMsg.classList.add("status-with-numbers");
    return;
  }

  elMsg.classList.remove("status-with-numbers");
  elMsg.textContent = mensagem;
}

function limparTimersSena() {
  senaTimers.forEach(timerId => window.clearTimeout(timerId));
  senaTimers = [];
}

function removerEscSena() {
  if (!senaEscHandler) return;
  document.removeEventListener("keydown", senaEscHandler);
  senaEscHandler = null;
}

function agendarSena(callback, delayMs) {
  const timerId = window.setTimeout(() => {
    senaTimers = senaTimers.filter(id => id !== timerId);
    callback();
  }, delayMs);
  senaTimers.push(timerId);
}

function encerrarCelebracaoAtiva(imediato = false) {
  if (celebrationTimer) {
    window.clearTimeout(celebrationTimer);
    celebrationTimer = null;
  }

  limparTimersSena();
  removerEscSena();
  document.body.classList.remove("celebration-lock");

  const overlay = document.querySelector(".celebration");
  if (!overlay) return;

  if (imediato) {
    overlay.remove();
    return;
  }

  overlay.classList.remove("is-active");
  overlay.classList.add("is-leaving");
  const removeTimer = window.setTimeout(() => overlay.remove(), 420);
  senaTimers.push(removeTimer);
}

function atualizarConferencia() {
  const resultado = lerResultadoParcial();

  if (!resultado.ok) {
    renderStatus(resultado.erro);
    premioAnimado = "";
    encerrarCelebracaoAtiva(true);
    renderJogosIniciais();
    return;
  }

  if (resultado.valores.length === 0) {
    renderStatus("Digite as dezenas do resultado.");
    premioAnimado = "";
    encerrarCelebracaoAtiva(true);
    renderJogosIniciais();
    return;
  }

  renderStatus("Dezenas informadas:", formatLista(resultado.valores));
  const sorteioSet = new Set(resultado.valores);

  const linhas = jogos.map((jogo, idx) => {
    const jogoInfo = normalizarJogo(jogo);
    if (!jogoInfo.ok) return linhaVazia(idx, jogo);

    const acertosLista = jogoInfo.valores.filter(n => sorteioSet.has(n));
    const acertos = acertosLista.length;

    return {
      idx,
      dezenas: jogoInfo.valores.length,
      jogo: jogoInfo.valores,
      acertos,
      premio: classificarPremio(acertos),
      acertosLista
    };
  });

  linhas.sort((a, b) => (b.acertos - a.acertos) || (b.dezenas - a.dezenas));
  renderTabela(linhas);

  const premiado = linhas.find(row => row.premio !== "—");
  if (premiado) {
    const chavePremio = `${resultado.valores.join("-")}-${premiado.premio}`;
    if (premioAnimado !== chavePremio) {
      premioAnimado = chavePremio;
      celebrarPremio(premiado.premio);
    }
  } else {
    premioAnimado = "";
    encerrarCelebracaoAtiva(true);
  }
}

function celebrarPremio(premio) {
  encerrarCelebracaoAtiva(true);
  const reducedMotion = reducedMotionQuery.matches;
  const isDesktop = desktopQuery.matches;
  const base = PREMIO_CELEBRACAO[premio] ?? PREMIO_CELEBRACAO.QUADRA;
  const multiplicadorSena = premio === "SENA" ? (isDesktop ? 1.45 : 1.3) : 1;
  const reforcoSena = premio === "SENA" ? 1.18 : 1;
  const fatorReduce = reducedMotion ? 0.72 : 1;
  const fatorDesktop = isDesktop ? 1.75 : 1;
  const duracaoMs = Math.round(base.duracaoMs * fatorReduce);
  const duracaoChuvaMs = premio === "SENA"
    ? Math.round(base.duracaoMs * (reducedMotion ? 1.2 : 2.4))
    : duracaoMs;
  const quantidadePainel = Math.max(
    3,
    Math.round(base.painel * multiplicadorSena * (reducedMotion ? 0.7 : 1))
  );
  const dinheiroEscalado = Math.round(
    base.dinheiro * reforcoSena * fatorDesktop * (reducedMotion ? 0.68 : 1)
  );
  const douradosEscalado = Math.round(
    base.dourados * reforcoSena * fatorDesktop * (reducedMotion ? 0.65 : 1)
  );
  const quantidadeDinheiro = base.dinheiro > 0 ? Math.max(4, dinheiroEscalado) : 0;
  const quantidadeDourados = base.dourados > 0 ? Math.max(3, douradosEscalado) : 0;
  const quantidadeLuxo = premio === "SENA" ? Math.max(16, Math.round(quantidadeDinheiro * 1.05)) : 0;
  const quantidadeEmojisPremio = premio === "SENA"
    ? quantidadeLuxo
    : Math.max(8, Math.round((quantidadeDinheiro + quantidadeDourados + quantidadePainel) * 0.7));

  if (elMsg) {
    elMsg.classList.remove("prize-quadra", "prize-quina", "prize-sena");
    elMsg.querySelector(".prize-banner")?.remove();
    elMsg.querySelector(".prize-confetti")?.remove();
    elMsg.classList.add(`prize-${premio.toLowerCase()}`);
    elMsg.querySelector(".prize-banner")?.remove();
    const banner = document.createElement("span");
    banner.className = "prize-banner";
    banner.textContent = `★ ${premio} ★`;
    elMsg.appendChild(banner);

    const confetti = document.createElement("span");
    confetti.className = "prize-confetti";
    confetti.setAttribute("aria-hidden", "true");
    for (let i = 0; i < quantidadePainel; i++) {
      if (premio === "SENA" && i % 4 === 3) {
        const luxo = document.createElement("span");
        luxo.className = "prize-money prize-money-emoji";
        luxo.textContent = EMOJIS_RIQUEZA_SENA[i % EMOJIS_RIQUEZA_SENA.length];
        luxo.style.setProperty("--money-x", `${15 + i * (70 / (quantidadePainel - 1))}%`);
        luxo.style.setProperty("--money-delay", `${i * 55}ms`);
        confetti.appendChild(luxo);
        continue;
      }

      const moedaPainel = premio === "QUADRA" || (premio === "SENA" && i % 2 === 0);
      const nota = document.createElement("span");
      nota.className = moedaPainel ? "prize-money prize-money-gold" : "prize-money";
      nota.textContent = moedaPainel ? "$" : "R$";
      nota.style.setProperty("--money-x", `${15 + i * (70 / (quantidadePainel - 1))}%`);
      nota.style.setProperty("--money-delay", `${i * 55}ms`);
      confetti.appendChild(nota);
    }
    elMsg.appendChild(confetti);
  }

  const overlay = document.createElement("div");
  overlay.className = "celebration";
  overlay.setAttribute("aria-hidden", "true");
  overlay.style.setProperty("--badge-duration", `${duracaoChuvaMs}ms`);
  document.body.appendChild(overlay);

  overlay.dataset.premio = premio;
  overlay.innerHTML = `
    <div class="celebration-badge">${premio}</div>
    <div class="sena-message" role="dialog" aria-modal="true" aria-label="Mensagem de comemoração da Mega-Sena">
      <div class="sena-backdrop"></div>
      <div class="sena-sides" aria-hidden="true">
        <div class="sena-side sena-side-left">
          <span class="sena-firework">🎆</span>
          <span class="sena-firework">✨</span>
          <span class="sena-firework">🎇</span>
          <span class="sena-confetti-dot"></span>
          <span class="sena-confetti-dot"></span>
          <span class="sena-confetti-dot"></span>
          <span class="sena-confetti-dot"></span>
        </div>
        <div class="sena-side sena-side-right">
          <span class="sena-firework">🎆</span>
          <span class="sena-firework">✨</span>
          <span class="sena-firework">🎇</span>
          <span class="sena-confetti-dot"></span>
          <span class="sena-confetti-dot"></span>
          <span class="sena-confetti-dot"></span>
          <span class="sena-confetti-dot"></span>
        </div>
      </div>
      <div class="sena-panel">
        <h2 class="sena-title">🤑 ESTAMOS MILIONÁRIOS! 🤑</h2>
        <p class="sena-subtitle">💰 SEGUNDA-FEIRA NINGUÉM TRABALHA! 💰</p>
        <button type="button" class="sena-close">😎 VOLTAR À REALIDADE</button>
      </div>
    </div>
  `;

  for (let i = 0; i < quantidadeDinheiro; i++) {
    const money = document.createElement("span");
    const left = 4 + Math.random() * 92;
    const delay = Math.random() * (duracaoChuvaMs * 0.4);
    const duration = duracaoChuvaMs * (0.62 + Math.random() * 0.34);
    const drift = reducedMotion ? -20 + Math.random() * 40 : -45 + Math.random() * 90;

    money.className = "falling-money";
    money.textContent = "R$";
    money.style.setProperty("--left", `${left}vw`);
    money.style.setProperty("--delay", `${delay}ms`);
    money.style.setProperty("--duration", `${duration}ms`);
    money.style.setProperty("--drift", `${drift}px`);
    money.style.setProperty("--spin", `${180 + Math.random() * 540}deg`);
    overlay.appendChild(money);
  }

  for (let i = 0; i < quantidadeDourados; i++) {
    const gold = document.createElement("span");
    const left = 4 + Math.random() * 92;
    const delay = Math.random() * (duracaoChuvaMs * 0.5);
    const duration = duracaoChuvaMs * (0.58 + Math.random() * 0.36);
    const drift = reducedMotion ? -14 + Math.random() * 28 : -32 + Math.random() * 64;

    gold.className = "falling-money falling-gold";
    gold.textContent = "$";
    gold.style.setProperty("--left", `${left}vw`);
    gold.style.setProperty("--delay", `${delay}ms`);
    gold.style.setProperty("--duration", `${duration}ms`);
    gold.style.setProperty("--drift", `${drift}px`);
    gold.style.setProperty("--spin", `${260 + Math.random() * 700}deg`);
    overlay.appendChild(gold);
  }

  for (let i = 0; i < quantidadeLuxo; i++) {
    const luxo = document.createElement("span");
    const left = 4 + Math.random() * 92;
    const delay = Math.random() * (duracaoChuvaMs * 0.55);
    const duration = duracaoChuvaMs * (0.62 + Math.random() * 0.34);
    const drift = reducedMotion ? -18 + Math.random() * 36 : -36 + Math.random() * 72;

    luxo.className = "falling-money falling-luxury";
    luxo.textContent = EMOJIS_RIQUEZA_SENA[i % EMOJIS_RIQUEZA_SENA.length];
    luxo.style.setProperty("--left", `${left}vw`);
    luxo.style.setProperty("--delay", `${delay}ms`);
    luxo.style.setProperty("--duration", `${duration}ms`);
    luxo.style.setProperty("--drift", `${drift}px`);
    luxo.style.setProperty("--spin", `${120 + Math.random() * 360}deg`);
    overlay.appendChild(luxo);
  }

  for (let i = 0; i < quantidadeEmojisPremio; i++) {
    const emoji = document.createElement("span");
    const left = 4 + Math.random() * 92;
    const delay = Math.random() * (duracaoChuvaMs * 0.56);
    const duration = duracaoChuvaMs * (0.62 + Math.random() * 0.32);
    const drift = reducedMotion ? -14 + Math.random() * 28 : -30 + Math.random() * 60;
    const listaEmojis = EMOJIS_CHUVA_PREMIO[premio] ?? EMOJIS_CHUVA_PREMIO.QUADRA;

    emoji.className = `falling-money falling-luxury ${premio === "SENA" ? "" : "falling-luxury-lite"}`.trim();
    emoji.textContent = listaEmojis[i % listaEmojis.length];
    emoji.style.setProperty("--left", `${left}vw`);
    emoji.style.setProperty("--delay", `${delay}ms`);
    emoji.style.setProperty("--duration", `${duration}ms`);
    emoji.style.setProperty("--drift", `${drift}px`);
    emoji.style.setProperty("--spin", `${120 + Math.random() * 360}deg`);
    overlay.appendChild(emoji);
  }

  overlay.classList.remove("is-active");
  void overlay.offsetWidth;
  overlay.classList.add("is-active");
  if (premio === "SENA") {
    overlay.classList.add("sena-showcase");
    overlay.setAttribute("aria-hidden", "false");
    document.body.classList.add("celebration-lock");

    const titleDelay = reducedMotion ? 0 : 500;
    const subtitleDelay = reducedMotion ? 0 : 1500;
    const buttonDelay = reducedMotion ? 500 : 5000;
    const painel = overlay.querySelector(".sena-panel");
    const titulo = overlay.querySelector(".sena-title");
    const subtitulo = overlay.querySelector(".sena-subtitle");
    const botao = overlay.querySelector(".sena-close");

    agendarSena(() => {
      painel?.classList.add("is-visible");
      titulo?.classList.add("is-visible");
    }, titleDelay);

    agendarSena(() => {
      subtitulo?.classList.add("is-visible");
    }, subtitleDelay);

    agendarSena(() => {
      botao?.classList.add("is-visible");
    }, buttonDelay);

    botao?.addEventListener("click", () => encerrarCelebracaoAtiva(false));

    senaEscHandler = event => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      encerrarCelebracaoAtiva(false);
    };
    document.addEventListener("keydown", senaEscHandler);
    return;
  }

  if (celebrationTimer) window.clearTimeout(celebrationTimer);
  celebrationTimer = window.setTimeout(() => {
    overlay.classList.remove("is-active");
    const cleanupTimer = window.setTimeout(() => overlay.remove(), 380);
    senaTimers.push(cleanupTimer);
  }, duracaoChuvaMs);
}

function linhaVazia(idx, jogo) {
  const arr = Array.isArray(jogo) ? jogo.map(Number).filter(n => Number.isFinite(n)) : [];
  arr.sort((a, b) => a - b);
  return {
    idx,
    dezenas: Array.isArray(jogo) ? jogo.length : 0,
    jogo: arr,
    acertos: 0,
    premio: "—",
    acertosLista: []
  };
}

function lerResultadoParcial() {
  const raw = ids
    .map(id => String(document.getElementById(id)?.value ?? "").trim())
    .filter(v => v !== "");

  if (raw.length === 0) return { ok: true, valores: [] };

  const nums = raw.map(v => parseInt(v, 10));

  if (nums.some(n => Number.isNaN(n)))
    return { ok: false, erro: "⚠️ Apenas números são permitidos." };

  if (nums.some(n => n < 1 || n > 60))
    return { ok: false, erro: "⚠️ As dezenas devem estar entre 1 e 60." };

  if (new Set(nums).size !== nums.length)
    return { ok: false, erro: "⚠️ Não pode repetir dezenas no resultado." };

  return { ok: true, valores: nums.sort((a, b) => a - b) };
}

function classificarPremio(acertos) {
  if (acertos === 6) return "SENA";
  if (acertos === 5) return "QUINA";
  if (acertos === 4) return "QUADRA";
  return "—";
}

function renderJogosIniciais() {
  const linhas = jogos.map((jogo, idx) => {
    const jogoInfo = normalizarJogo(jogo);
    const valores = jogoInfo.ok ? jogoInfo.valores : [];
    return {
      idx,
      dezenas: Array.isArray(jogo) ? jogo.length : 0,
      jogo: valores,
      acertos: "-",
      premio: "—",
      acertosLista: []
    };
  });

  if (gameCount) gameCount.textContent = `${linhas.length} jogos`;
  renderTabela(linhas, true);
}

function normalizarJogo(jogo) {
  if (!Array.isArray(jogo)) return { ok: false };

  if (jogo.length < MIN_DEZENAS || jogo.length > MAX_DEZENAS) return { ok: false };

  const nums = jogo.map(Number);

  if (nums.some(n => Number.isNaN(n) || n < 1 || n > 60)) return { ok: false };
  if (new Set(nums).size !== nums.length) return { ok: false };

  nums.sort((a, b) => a - b);
  return { ok: true, valores: nums };
}

function renderTabela(linhas, inicial = false) {
  if (gameCount) gameCount.textContent = `${linhas.length} jogos`;
  let html = `
    <table class="table">
      <thead>
        <tr>
          <th>#</th>
          <th>Jogo</th>
          <th>Dezenas</th>
          <th>Acertos</th>
          <th>Situação</th>
        </tr>
      </thead>
      <tbody>
  `;

  for (const row of linhas) {
    const numeros = (row.jogo || []).map(n => {
      const ok = row.acertosLista.includes(n);
      return `<span class="num ${ok ? "ok" : ""}">${pad2(n)}</span>`;
    }).join("");

    const acertosCell = inicial ? "-" : row.acertos;
    const situacaoClass = row.premio !== "—" ? "hit" : "badge accent";

    html += `
      <tr>
        <td>${row.idx + 1}</td>
        <td>${numeros}</td>
        <td data-label="Dezenas"><span class="badge">${row.dezenas}</span></td>
        <td data-label="Acertos"><span class="badge">${acertosCell}</span></td>
        <td><span class="badge ${situacaoClass}">${row.premio}</span></td>
      </tr>
    `;
  }

  html += `</tbody></table>`;
  elResultado.innerHTML = html;
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function formatLista(arr) {
  return arr.map(pad2).join(" - ");
}

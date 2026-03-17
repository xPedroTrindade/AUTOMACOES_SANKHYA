let dados = [];
let filtrosColuna = {};
let clientesMap = {};
let colunasFixas = [];
let abasCarregadas = null;
let abaAtual = null;
const ABAS_CACHE_KEY = "ella_os_abas_cache";
const ABAS_CACHE_TTL_MS = 5 * 60 * 1000;

function lerAbasCache() {
  try {
    const bruto = sessionStorage.getItem(ABAS_CACHE_KEY);
    if (!bruto) return null;

    const payload = JSON.parse(bruto);
    if (!Array.isArray(payload.abas)) return null;
    if ((Date.now() - Number(payload.timestamp || 0)) > ABAS_CACHE_TTL_MS) {
      sessionStorage.removeItem(ABAS_CACHE_KEY);
      return null;
    }

    return payload.abas;
  } catch {
    sessionStorage.removeItem(ABAS_CACHE_KEY);
    return null;
  }
}

function salvarAbasCache(abas) {
  sessionStorage.setItem(ABAS_CACHE_KEY, JSON.stringify({
    abas,
    timestamp: Date.now(),
  }));
}

async function obterAbas() {
  if (Array.isArray(abasCarregadas)) {
    return abasCarregadas;
  }

  const abasCache = lerAbasCache();
  if (Array.isArray(abasCache)) {
    abasCarregadas = abasCache;
    return abasCarregadas;
  }

  const abasResp = await window.ELLA_AUTH.apiFetch("/abas");
  if (!abasResp.ok) {
    throw new Error("Falha ao carregar abas.");
  }

  const abasData = await abasResp.json();
  abasCarregadas = abasData.abas || [];
  salvarAbasCache(abasCarregadas);
  return abasCarregadas;
}

/* =========================
   CARREGAMENTO DOS DADOS
========================= */

async function carregarDados(abaSelecionada = null) {
  try {
    await window.ELLA_AUTH.ensureSession();
    mostrarSkeleton();

    const [osResp, clientesResp, abas] = await Promise.all([
      window.ELLA_AUTH.apiFetch(`/os${abaSelecionada ? "?aba=" + abaSelecionada : ""}`),
      window.ELLA_AUTH.apiFetch("/clientes"),
      obterAbas()
    ]);

    const osData = await osResp.json();

    // 🔵 FILTRO FINAL – SOMENTE LINHAS COM EXECUTANTE
    dados = (osData.dados || []).filter(linha =>
      linha["executante"] && String(linha["executante"]).trim() !== ""
    );
    abaAtual = osData.aba || abaSelecionada || abaAtual;

    document.getElementById("abaAtiva").innerText =
      `Aba ativa: ${osData.aba}`;

    const clientesData = await clientesResp.json();

    clientesMap = {};
    (clientesData.clientes || []).forEach(c => {
      if (c.ativo) {
        clientesMap[c.empresa.toLowerCase()] = c.experience_url_etapas;
      }
    });

    renderBotoesAbas(abas, osData.aba);

    filtrosColuna = {};

    if (dados.length) {
      colunasFixas = Object.keys(dados[0]);
    }

    renderCabecalho(colunasFixas);
    renderTabela(dados);

  } catch (err) {
    console.error(err);
    if (window.ELLA_AUTH.isRedirectingToLogin()) {
      return;
    }
    alert("Erro ao carregar dados.");
  }
}

/* =========================
   SKELETON LOADING
========================= */

function mostrarSkeleton() {
  const tbody = document.getElementById("tabelaOS");
  const header = document.getElementById("headerColunas");

  header.innerHTML = `<th></th>` + Array(8).fill(`
    <th><div class="skeleton skeleton-th"></div></th>
  `).join("");

  tbody.innerHTML = Array(10).fill(`
    <tr class="skeleton-row">
      <td><div class="skeleton skeleton-check"></div></td>
      <td><div class="skeleton skeleton-cell"></div></td>
      <td><div class="skeleton skeleton-cell"></div></td>
      <td><div class="skeleton skeleton-cell"></div></td>
      <td><div class="skeleton skeleton-cell"></div></td>
      <td><div class="skeleton skeleton-cell"></div></td>
      <td><div class="skeleton skeleton-cell"></div></td>
      <td><div class="skeleton skeleton-cell"></div></td>
      <td><div class="skeleton skeleton-cell"></div></td>
    </tr>
  `).join("");
}

/* =========================
   BOTÕES DE ABAS
========================= */

function renderBotoesAbas(abas, abaAtiva) {
  const container = document.getElementById("botoesAbas");
  container.innerHTML = "";

  abas.forEach(aba => {
    const btn = document.createElement("button");
    btn.textContent = aba;
    btn.className = aba === abaAtiva ? "btn-primary" : "btn-secondary";
    btn.style.cssText = "font-size:12px; padding:4px 12px;";
    btn.addEventListener("click", () => {
      container.querySelectorAll("button").forEach(b => b.className = "btn-secondary");
      btn.className = "btn-primary";
      carregarDados(aba);
    });
    container.appendChild(btn);
  });
}

/* =========================
   CABEÇALHO COM FILTRO
========================= */

function renderCabecalho(colunas) {
  const header = document.getElementById("headerColunas");
  header.innerHTML = "<th></th>";

  colunas.forEach(col => {
    const th = document.createElement("th");
    th.innerHTML = `
      <span>${col}</span>
      <button class="btnFiltro" data-coluna="${col}">🔽</button>
    `;
    header.appendChild(th);
  });

  document.querySelectorAll(".btnFiltro").forEach(btn => {
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      abrirFiltroColuna(this.dataset.coluna, this);
    });
  });
}

/* =========================
   MENU DE FILTRO
========================= */

function abrirFiltroColuna(coluna, botao) {
  fecharMenus();

  const valoresUnicos = [...new Set(
    dados.map(d => String(d[coluna] ?? ""))
  )].sort();

  const selecionados = filtrosColuna[coluna] ?? valoresUnicos;

  const menu = document.createElement("div");
  menu.className = "menuFiltro";
  menu.style.position = "absolute";
  menu.style.zIndex = "9999";

  menu.innerHTML = `
    <div class="menuTitulo">${coluna}</div>
    <div class="menuLista">
      ${valoresUnicos.map(v => `
        <label>
          <input type="checkbox" value="${v}"
            ${selecionados.includes(v) ? "checked" : ""}>
          ${v || "(Em branco)"}
        </label>
      `).join("")}
    </div>
    <div class="menuAcoes">
      <button class="btn-secondary btnLimpar">Limpar</button>
      <button class="btn-primary btnConfirmar">OK</button>
    </div>
  `;

  document.body.appendChild(menu);
  menu.addEventListener("click", e => e.stopPropagation());

  // Limpar: apenas desmarca todos os checkboxes, mantém o menu aberto
  menu.querySelector(".btnLimpar").addEventListener("mousedown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    menu.querySelectorAll("input[type=checkbox]").forEach(cb => cb.checked = false);
  });

  // OK: aplica o que estiver marcado e fecha
  menu.querySelector(".btnConfirmar").addEventListener("mousedown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const marcados = [...menu.querySelectorAll("input:checked")].map(c => c.value);
    if (marcados.length === 0) {
      delete filtrosColuna[coluna];
    } else {
      filtrosColuna[coluna] = marcados;
    }
    fecharMenus();
    aplicarFiltros();
    atualizarIndicadorFiltro();
  });

  const rect = botao.getBoundingClientRect();
  menu.style.top = `${rect.bottom + window.scrollY}px`;
  menu.style.left = `${rect.left + window.scrollX}px`;
}

/* =========================
   FECHAR MENU CORRETAMENTE
========================= */

function fecharMenus() {
  document.querySelectorAll(".menuFiltro")
    .forEach(m => m.remove());
}

document.addEventListener("click", (e) => {
  const menu = document.querySelector(".menuFiltro");
  if (!menu) return;

  if (!menu.contains(e.target) &&
      !e.target.classList.contains("btnFiltro")) {
    fecharMenus();
  }
});

/* =========================
   FILTROS
========================= */

function atualizarIndicadorFiltro() {
  document.querySelectorAll(".btnFiltro").forEach(btn => {
    const col = btn.dataset.coluna;
    if (filtrosColuna[col]) {
      btn.style.background = "var(--green-primary)";
      btn.style.color = "#fff";
      btn.style.borderColor = "var(--green-primary)";
    } else {
      btn.style.background = "";
      btn.style.color = "";
      btn.style.borderColor = "";
    }
  });
}

function aplicarFiltros() {
  let filtrados = [...dados];

  Object.entries(filtrosColuna).forEach(([col, valores]) => {
    filtrados = filtrados.filter(l =>
      valores.includes(String(l[col] ?? ""))
    );
  });

  renderTabela(filtrados);
}

/* =========================
   RENDER DA TABELA
========================= */

function renderTabela(lista) {
  const tbody = document.getElementById("tabelaOS");
  tbody.innerHTML = "";

  if (!lista.length) return;

  lista.forEach(linha => {

    const statusExperience =
      String(linha["Status experience"] || "")
        .trim()
        .toLowerCase();

    const podeSelecionar =
      statusExperience === "pendente";

    let tr = document.createElement("tr");

    let tdCheck = document.createElement("td");
    tdCheck.innerHTML = `
      <input type="checkbox"
        ${!podeSelecionar ? "disabled" : ""}
      >
    `;

    const checkbox = tdCheck.querySelector("input");
    checkbox.dataset.linha = JSON.stringify(linha);

    tr.appendChild(tdCheck);

    colunasFixas.forEach(col => {
      let td = document.createElement("td");
      const valor = String(linha[col] ?? "");

      if (col === "Status experience") {
        const valorLower = valor.trim().toLowerCase();
        let classe = "";
        if (valorLower === "pendente")                                      classe = "status-pendente";
        else if (/lan.*ada/.test(valorLower) || valorLower.includes("apontada")) classe = "status-lancada";
        else if (valorLower === "erro")                                     classe = "status-erro";

        td.innerHTML = classe
          ? `<span class="status-badge ${classe}">${valor}</span>`
          : valor;
      } else {
        td.textContent = valor;
      }

      if (valor) td.title = valor;
      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });
}

/* =========================
   EXECUTAR AUTOMAÇÃO
========================= */

document.getElementById("btnExecutar")
.addEventListener("click", async () => {

  const selecionados =
    [...document.querySelectorAll(
      "tbody input[type=checkbox]:checked"
    )];

  if (!selecionados.length) {
    alert("Selecione ao menos uma linha pendente.");
    return;
  }

  try {
    const payload = selecionados.map(cb => {
      const linha = JSON.parse(cb.dataset.linha);

      const empresaKey =
        linha["cliente"].toLowerCase();

      const experience_url_etapas =
        clientesMap[empresaKey];

      if (!experience_url_etapas) {
        throw new Error(
          `Empresa "${linha["cliente"]}" não cadastrada.`
        );
      }

      return {
        aba: abaAtual,
        empresa: linha["cliente"],
        usuario: linha["executante"],
        data: linha["Data"],
        hora_inicio: linha["Hora inicio"],
        hora_fim: linha["Hora fim"],
        ticket: linha["Tarefa"],
        experience_url_etapas,
        linha_id: linha["linha_id"]
      };
    });

    const resp = await window.ELLA_AUTH.apiFetch(
      "/executar",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }
    );

    if (!resp.ok)
      throw new Error("Falha ao disparar automação");

    const res = await resp.json();

    alert(
      `Automação executada.\nSucesso: ${res.sucesso}\nFalhas: ${res.falha}`
    );

    carregarDados();

  } catch (err) {
    console.error(err);
    alert(err.message || "Erro ao executar automação.");
  }
});

/* =========================
   INIT
========================= */

if (!window.__ELLA_AUTOMACAO_OS_BOOTSTRAPPED) {
  window.__ELLA_AUTOMACAO_OS_BOOTSTRAPPED = true;
  carregarDados();
}

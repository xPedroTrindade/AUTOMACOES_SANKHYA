const API = "http://localhost:8000";

// =====================================================
// CARREGAR CLIENTES COMO CHECKBOXES
// =====================================================
async function carregarClientes() {
  try {
    const res = await window.ELLA_AUTH.apiFetch(`${API}/clientes`);
    const data = await res.json();

    const container = document.getElementById("listaEmpresas");
    container.innerHTML = "";

    (data.clientes || [])
      .filter(c => c.ativo)
      .forEach(c => {
        const label = document.createElement("label");
        label.className = "checkbox-item";

        label.innerHTML = `
          <input type="checkbox" value="${c.empresa}">
          <span>${c.empresa}</span>
        `;

        container.appendChild(label);
      });

  } catch (error) {
    console.error("Erro ao carregar clientes:", error);
    atualizarStatus("Erro ao carregar clientes.", "erro");
  }
}

// =====================================================
// SELECIONAR TODAS
// =====================================================
function selecionarTodas() {
  document.querySelectorAll("#listaEmpresas input[type='checkbox']")
    .forEach(cb => cb.checked = true);
}

// =====================================================
// LIMPAR SELEÇÃO
// =====================================================
function limparSelecao() {
  document.querySelectorAll("#listaEmpresas input[type='checkbox']")
    .forEach(cb => cb.checked = false);
}

// =====================================================
// PEGAR EMPRESAS SELECIONADAS
// =====================================================
function getEmpresasSelecionadas() {
  return Array.from(
    document.querySelectorAll("#listaEmpresas input[type='checkbox']:checked")
  ).map(cb => cb.value);
}

// =====================================================
// ATUALIZAR STATUS VISUAL
// =====================================================
function atualizarStatus(mensagem, tipo = "") {
  const status = document.getElementById("statusConsulta");
  if (!status) return;

  status.className = "";
  status.id = "statusConsulta";

  if (tipo === "executando") status.classList.add("status-executando");
  if (tipo === "sucesso") status.classList.add("status-sucesso");
  if (tipo === "erro") status.classList.add("status-erro");

  status.innerText = mensagem;
}

// =====================================================
// CONSULTAR SALDO MULTIPLO (1 ÚNICA CHAMADA NO BACKEND)
// =====================================================
async function consultarSaldo() {

  const empresas = getEmpresasSelecionadas();

  if (empresas.length === 0) {
    alert("Selecione ao menos uma empresa.");
    return;
  }

  const botao = document.getElementById("btnConsultar");
  botao.innerText = "Consultando...";
  botao.disabled = true;

  atualizarStatus(`Iniciando consulta de ${empresas.length} empresa(s)...`, "executando");

  try {

    const resp = await window.ELLA_AUTH.apiFetch(`${API}/saldo-multiplo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(empresas)
    });

    if (!resp.ok) {
      let msg = "Erro ao consultar saldos.";
      try {
        const err = await resp.json();
        msg = err.detail || msg;
      } catch {}
      throw new Error(msg);
    }

    // Opcional: se quiser exibir algo no futuro, dá pra usar o retorno.
    await resp.json();

    atualizarStatus("Consulta finalizada com sucesso.", "sucesso");

    // Depois de atualizar o cache no backend, recarrega a tabela
    await carregarTabelaCompleta();

  } catch (error) {
    console.error("Erro ao consultar saldo:", error);
    atualizarStatus(`Erro durante a consulta: ${error.message}`, "erro");
  } finally {
    botao.innerText = "🔎 Consultar Selecionadas";
    botao.disabled = false;
  }
}

// =====================================================
// CARREGAR TABELA COMPLETA (REFLETE CACHE)
// =====================================================
async function carregarTabelaCompleta() {
  try {
    const res = await window.ELLA_AUTH.apiFetch(`${API}/cache`);
    const data = await res.json();

    const tbody = document.getElementById("tabelaSaldos");
    tbody.innerHTML = "";

    Object.keys(data).forEach(empresa => {
      const item = data[empresa] || {};

      tbody.innerHTML += `
        <tr>
          <td>${empresa}</td>
          <td>${item.codigo || "-"}</td>
          <td>${item.hrs_alocadas || "-"}</td>
          <td>${item.hrs_consumidas || "-"}</td>
          <td>${item.saldo_horas || "-"}</td>
          <td>${item.tipo_operacao || "-"}</td>
          <td>${item.tipo || "-"}</td>
          <td>${item.data_mais_recente || "-"}</td>
        </tr>
      `;
    });

  } catch (error) {
    console.error("Erro ao carregar tabela:", error);
  }
}

// =====================================================
// EVENTOS
// =====================================================
document.getElementById("btnSelecionarTodas")
  .addEventListener("click", selecionarTodas);

document.getElementById("btnLimpar")
  .addEventListener("click", limparSelecao);

document.getElementById("btnConsultar")
  .addEventListener("click", consultarSaldo);

// =====================================================
// INICIALIZAÇÃO
// =====================================================
carregarClientes();
carregarTabelaCompleta();

// Atualiza automaticamente a cada 30 segundos
setInterval(carregarTabelaCompleta, 30000);
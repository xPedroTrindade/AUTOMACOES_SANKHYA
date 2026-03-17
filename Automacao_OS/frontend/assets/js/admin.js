const API = "http://localhost:8000";

async function carregarClientes() {
  const res = await window.ELLA_AUTH.apiFetch(`${API}/clientes`);
  const data = await res.json();

  const tbody = document.getElementById("listaClientes");
  tbody.innerHTML = "";

  data.clientes.forEach(c => {

    // Usa o campo correto experience_url_pedidos
    const urlPedidos = c.experience_url_pedidos
      ? c.experience_url_pedidos
      : c.experience_url_etapas.replace("screen=etapas", "screen=pedidos");

    const statusLabel = c.ativo !== false ? "🟢 Ativo" : "🔴 Inativo";
    const btnLabel    = c.ativo !== false ? "Desativar" : "Ativar";

    tbody.innerHTML += `
      <tr>
        <td>${c.empresa}</td>
        <td>
          <a href="${c.experience_url_etapas}" target="_blank">
            ${c.experience_url_etapas}
          </a>
        </td>
        <td>
          <a href="${urlPedidos}" target="_blank">
            ${urlPedidos}
          </a>
        </td>
        <td>${statusLabel}</td>
        <td>
          <button class="btn-secondary"
            onclick="toggleAtivo('${c.empresa}', ${c.ativo !== false})">
            ${btnLabel}
          </button>
        </td>
      </tr>
    `;
  });
}

async function salvarCliente() {
  const empresa   = document.getElementById("empresa").value.trim();
  const urlEtapas = document.getElementById("urlEtapas").value.trim();

  if (!empresa || !urlEtapas) {
    alert("Preencha todos os campos.");
    return;
  }

  if (!urlEtapas.includes("screen=etapas")) {
    alert("A URL deve conter 'screen=etapas'.\nExemplo: https://experience.sankhya.com.br/projeto/4571?screen=etapas");
    return;
  }

  const resp = await window.ELLA_AUTH.apiFetch(`${API}/clientes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      empresa,
      experience_url_etapas: urlEtapas,
      ativo: true
    })
  });

  if (!resp.ok) {
    alert("Erro ao salvar cliente.");
    return;
  }

  document.getElementById("empresa").value   = "";
  document.getElementById("urlEtapas").value = "";

  carregarClientes();
}

async function toggleAtivo(empresa, ativoAtual) {
  const resp = await window.ELLA_AUTH.apiFetch(`${API}/clientes/${empresa}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ativo: !ativoAtual })
  });

  if (!resp.ok) {
    alert("Erro ao atualizar status.");
    return;
  }

  carregarClientes();
}

carregarClientes();
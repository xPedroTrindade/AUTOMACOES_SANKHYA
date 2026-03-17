const express = require("express");
const multer = require("multer");
const XLSX = require("xlsx");
const cors = require("cors");

const app = express();
const upload = multer({ dest: "uploads/" });

app.use(cors());
app.use(express.json());

function extrairSolicitante(texto) {
  const match = texto.match(/Solicitante:\s*(.+)/i);
  return match ? match[1].trim() : "";
}

function extrairDescricao(texto) {
  const idx = texto.indexOf("Descrição objetiva da dúvida ou incidente:");
  if (idx === -1) return "";
  return texto
    .substring(idx + "Descrição objetiva da dúvida ou incidente:".length)
    .trim();
}

app.post("/upload", upload.single("file"), (req, res) => {
  const { consultor } = req.body;

  const workbook = XLSX.readFile(req.file.path);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });

  const empresas = {};

  rows.forEach(r => {
    const empresa = r["Nome Parceiro (Parceiro)"];
    const os = r["Núm. da OS"];
    const problema = r["Problema (Ordem de Serviço)"];

    if (!empresa || !os || !problema) return;

    if (!empresas[empresa]) {
      empresas[empresa] = {
        solicitantes: new Set(),
        itens: []
      };
    }

    const solicitante = extrairSolicitante(problema);
    const descricao = extrairDescricao(problema);

    if (solicitante) empresas[empresa].solicitantes.add(solicitante);

    empresas[empresa].itens.push({
      os,
      descricao
    });
  });

  const resultado = Object.entries(empresas).map(([empresa, dados]) => {
    const osList = dados.itens.map(i => i.os).join(" / ");
    const solicitantes = Array.from(dados.solicitantes).join("; ");

    let corpo = `Bom dia, tudo bem?\n\n`;
    corpo += `O Service Desk direcionou as Ordens de Serviço abaixo para tratativa da Unidade, pois as demandas fogem do escopo de atuação do suporte.\n\n`;
    corpo += `Solicitante: ${solicitantes}\n\n`;

    dados.itens.forEach(i => {
      corpo += `${i.os}\n`;
      corpo += `Descrição objetiva da dúvida ou incidente:\n`;
      corpo += `${i.descricao}\n\n`;
    });

    corpo += `Podemos agendar o levantamento do escopo dessas demandas para análise e definição da negociação comercial?\n\n`;
    corpo += `⚠️ Importante: Na ausência de retorno em até 5 dias úteis, as OSs serão encerradas como resolvidas no sistema.\n\n`;
    corpo += `Atenciosamente,\n${consultor}`;

    return {
      assunto: `${empresa} - OSS DIRECIONADAS PARA UNIDADE (${osList})`,
      corpo
    };
  });

  res.json(resultado);
});

app.listen(3000, () => {
  console.log("Servidor rodando em http://localhost:3000");
});

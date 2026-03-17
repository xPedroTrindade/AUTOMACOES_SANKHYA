let dados = [];

document.getElementById('fileInput').addEventListener('change', function (e) {
  const reader = new FileReader();

  reader.onload = function (e) {
    const data = new Uint8Array(e.target.result);
    const workbook = XLSX.read(data, { type: 'array' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    dados = XLSX.utils.sheet_to_json(sheet);
  };

  reader.readAsArrayBuffer(e.target.files[0]);
});

function gerarEmail() {
  const solicitante = document.getElementById('solicitante').value;
  const consultor = document.getElementById('consultor').value;

  if (!dados.length) {
    alert("Carregue a planilha primeiro.");
    return;
  }

  let texto = `Bom dia, tudo bem?\n\n`;
  texto += `O Service Desk direcionou as Ordens de Serviço abaixo para tratativa da Unidade, pois as demandas fogem do escopo de atuação do suporte.\n\n`;
  texto += `Solicitante: ${solicitante}\n\n`;

  dados.forEach(linha => {
    texto += `${linha.OS}\n`;
    texto += `Descrição objetiva da dúvida ou incidente:\n`;
    texto += `${linha.Descrição}\n\n`;
  });

  texto += `Podemos agendar o levantamento do escopo dessas demandas para análise e definição da negociação comercial?\n\n`;
  texto += `⚠️ Importante: Na ausência de retorno em até 5 dias úteis, as OSs serão encerradas como resolvidas no sistema.\n\n`;
  texto += `Atenciosamente,\n${consultor}`;

  document.getElementById('output').value = texto;
}

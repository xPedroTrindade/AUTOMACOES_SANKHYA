# Automacao OS - Estrutura reorganizada

## Visao geral

Projeto de automacao de Ordens de Servico com:
- API FastAPI para leitura da planilha e disparo da automacao
- Frontend HTML/CSS/JS separado por paginas e assets
- Servico Node isolado para o gerador de e-mails
- Dados e runtime separados do codigo-fonte

## Estrutura atual

```text
Automacao_OS/
|-- backend/
|   |-- api/
|   |   `-- main.py
|   |-- core/
|   |   `-- automacao/
|   |       |-- sankhya.py
|   |       `-- saldoh.py
|   |-- data/
|   |   |-- clientes.json
|   |   |-- pedidos_cache.json
|   |   `-- google_credentials.json
|   |-- runtime/
|   |   `-- sankhya_profile/
|   |-- automacao/
|   |   |-- sankhya.py
|   |   `-- saldoh.py
|   `-- main.py
|-- frontend/
|   |-- assets/
|   |   |-- css/
|   |   |   |-- style.css
|   |   |   `-- styletela.css
|   |   |-- img/
|   |   |   |-- favicon.ico
|   |   |   `-- robo_automacao.png
|   |   `-- js/
|   |       |-- admin.js
|   |       |-- script.js
|   |       `-- pedidos/pedidos.js
|   `-- pages/
|       |-- admin.html
|       |-- analisador_os_Hrs.html
|       |-- automacao_os.html
|       |-- status_report.html
|       |-- tela_principal.html
|       |-- pedidos/pedidos.html
|       `-- criador_de_emails/gerador_email.html
`-- services/
    `-- email_generator_api/
        |-- server.js
        |-- package.json
        |-- package-lock.json
        |-- node_modules/
        `-- uploads/
```

## Como executar a API Python

No terminal, a partir de `Automacao_OS/backend`:

```bash
uvicorn main:app --reload
```

A API continua acessivel em:
- `http://127.0.0.1:8000`
- `http://127.0.0.1:8000/docs`

## Frontend principal

Abra no navegador:
- `Automacao_OS/frontend/pages/tela_principal.html`

As outras paginas ficam em `Automacao_OS/frontend/pages/`.

## Servico Node do gerador de e-mails

O backend Node agora fica separado do frontend em:
- `Automacao_OS/services/email_generator_api`

Para subir esse servico, execute dentro dessa pasta:

```bash
node server.js
```

## Observacoes da reorganizacao

- `backend/main.py` foi mantido como ponto de entrada de compatibilidade.
- `backend/automacao/` foi mantido com wrappers para nao quebrar imports antigos.
- Os dados mutaveis foram movidos para `backend/data/`.
- O perfil persistente do Playwright foi movido para `backend/runtime/sankhya_profile/`.
- O frontend agora contem apenas paginas e assets.

from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, RedirectResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pathlib import Path
import sys

# Adiciona o backend ao path para importar os módulos
sys.path.insert(0, str(Path(__file__).parent / "Automacao_OS" / "backend"))

app = FastAPI(title="ELLA OS - Automação Sankhya")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Caminhos base
BASE_DIR = Path(__file__).parent
FRONTEND_DIR = BASE_DIR / "Automacao_OS" / "frontend"

# Monta os assets estáticos
app.mount("/assets", StaticFiles(directory=FRONTEND_DIR / "assets"), name="assets")

# Rota raiz - redireciona para index (login)
@app.get("/")
async def root():
    return RedirectResponse(url="/index.html")

# Serve index.html (página de login)
@app.get("/index.html")
async def index():
    return FileResponse(FRONTEND_DIR / "pages" / "index.html")

# Serve tela_principal.html
@app.get("/tela_principal.html")
async def tela_principal():
    return FileResponse(FRONTEND_DIR / "pages" / "tela_principal.html")

# Serve outras páginas HTML
@app.get("/{page_name}.html")
async def serve_page(page_name: str):
    file_path = FRONTEND_DIR / "pages" / f"{page_name}.html"
    if file_path.exists():
        return FileResponse(file_path)
    return JSONResponse({"error": "Página não encontrada"}, status_code=404)

# Serve páginas em subdiretórios (ex: criador_de_emails/gerador_email.html)
@app.get("/{subdir}/{page_name}.html")
async def serve_subdir_page(subdir: str, page_name: str):
    file_path = FRONTEND_DIR / "pages" / subdir / f"{page_name}.html"
    if file_path.exists():
        return FileResponse(file_path)
    return JSONResponse({"error": "Página não encontrada"}, status_code=404)

# Serve scripts JS de subdiretórios do frontend
@app.get("/{subdir}/script.js")
async def serve_subdir_script(subdir: str):
    file_path = FRONTEND_DIR / subdir / "script.js"
    if file_path.exists():
        return FileResponse(file_path, media_type="application/javascript")
    return JSONResponse({"error": "Script não encontrado"}, status_code=404)

# ========================================
# ROTAS MOCK DA API (para visualização sem backend completo)
# ========================================

# Dados mock de demonstração
MOCK_USER = {
    "id": 1,
    "name": "Usuário Demo",
    "email": "demo@sankhya.com.br",
    "role": "admin"
}

MOCK_OS_DATA = [
    {
        "OS": "OS001",
        "Data": "17/03/2026",
        "executante": "João Silva",
        "Cliente": "Cliente A",
        "Status experience": "Pendente",
        "Horas": 4
    },
    {
        "OS": "OS002", 
        "Data": "17/03/2026",
        "executante": "Maria Santos",
        "Cliente": "Cliente B",
        "Status experience": "Pendente",
        "Horas": 2
    },
    {
        "OS": "OS003",
        "Data": "16/03/2026",
        "executante": "João Silva",
        "Cliente": "Cliente C",
        "Status experience": "Lançada",
        "Horas": 6
    },
    {
        "OS": "OS004",
        "Data": "16/03/2026",
        "executante": "Pedro Costa",
        "Cliente": "Cliente A",
        "Status experience": "Pendente",
        "Horas": 3
    },
    {
        "OS": "OS005",
        "Data": "15/03/2026",
        "executante": "Maria Santos",
        "Cliente": "Cliente D",
        "Status experience": "Erro",
        "Horas": 1
    }
]

@app.get("/abas")
async def get_abas():
    return {
        "abas": ["032026", "022026", "012026"],
        "origem": "mock",
        "info": "Dados de demonstração - conecte o backend real para dados reais"
    }

@app.get("/os")
async def get_os(aba: str = "032026"):
    return {
        "status": "ok",
        "aba": aba,
        "quantidade": len(MOCK_OS_DATA),
        "dados": MOCK_OS_DATA,
        "origem": "mock",
        "info": "Dados de demonstração"
    }

@app.post("/auth/login")
async def login(request: Request):
    try:
        body = await request.json()
    except:
        body = {}
    
    # Aceita qualquer login para demonstração
    return {
        "status": "ok",
        "token": "mock_jwt_token_for_demo_purposes",
        "refresh_token": "mock_refresh_token",
        "expires_at": "2026-12-31T23:59:59Z",
        "user": MOCK_USER
    }

@app.get("/auth/me")
async def get_me():
    return {
        "status": "ok",
        "user": MOCK_USER
    }

@app.post("/auth/refresh")
async def refresh_token(request: Request):
    return {
        "status": "ok",
        "token": "mock_jwt_token_refreshed",
        "refresh_token": "mock_refresh_token_new",
        "expires_at": "2026-12-31T23:59:59Z",
        "user": MOCK_USER
    }

@app.post("/auth/logout")
async def logout():
    return {"status": "ok", "message": "Logout realizado com sucesso"}

@app.post("/auth/register")
async def register(request: Request):
    try:
        body = await request.json()
    except:
        body = {}
    
    # Aceita qualquer cadastro para demonstração
    return {
        "status": "ok",
        "token": "mock_jwt_token_for_demo_purposes",
        "refresh_token": "mock_refresh_token",
        "expires_at": "2026-12-31T23:59:59Z",
        "user": {
            "id": 2,
            "name": body.get("nome", "Novo Usuário"),
            "email": body.get("email", "novo@sankhya.com.br"),
            "role": "user"
        }
    }

# Tenta importar as rotas da API backend real (se as dependências estiverem disponíveis)
try:
    from api.main import app as backend_app
    
    # Inclui todas as rotas do backend (sobrescreve as mock)
    for route in backend_app.routes:
        app.routes.append(route)
    
    print("[ELLA OS] Backend API carregado com sucesso!")
except ImportError as e:
    print(f"[ELLA OS] Backend API não disponível: {e}")
    print("[ELLA OS] Rodando com dados mock para demonstração.")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, RedirectResponse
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

# Rota raiz - redireciona para tela principal
@app.get("/")
async def root():
    return RedirectResponse(url="/tela_principal.html")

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
    return {"error": "Página não encontrada"}

# Serve páginas em subdiretórios (ex: criador_de_emails/gerador_email.html)
@app.get("/{subdir}/{page_name}.html")
async def serve_subdir_page(subdir: str, page_name: str):
    file_path = FRONTEND_DIR / "pages" / subdir / f"{page_name}.html"
    if file_path.exists():
        return FileResponse(file_path)
    return {"error": "Página não encontrada"}

# Serve scripts JS de subdiretórios do frontend
@app.get("/{subdir}/script.js")
async def serve_subdir_script(subdir: str):
    file_path = FRONTEND_DIR / subdir / "script.js"
    if file_path.exists():
        return FileResponse(file_path, media_type="application/javascript")
    return {"error": "Script não encontrado"}

# Tenta importar as rotas da API backend (se as dependências estiverem disponíveis)
try:
    from api.main import app as backend_app
    
    # Inclui todas as rotas do backend
    for route in backend_app.routes:
        app.routes.append(route)
    
    print("[ELLA OS] Backend API carregado com sucesso!")
except ImportError as e:
    print(f"[ELLA OS] Backend API não disponível: {e}")
    print("[ELLA OS] Rodando apenas frontend estático.")
    
    # Rotas mock para o frontend funcionar sem backend
    @app.get("/abas")
    async def mock_abas():
        return {
            "abas": ["022026", "012026"],
            "origem": "mock",
            "warning": "Backend não configurado - dados de demonstração"
        }
    
    @app.get("/os")
    async def mock_os(aba: str = "022026"):
        return {
            "status": "ok",
            "aba": aba,
            "quantidade": 0,
            "dados": [],
            "origem": "mock",
            "warning": "Backend não configurado - dados de demonstração"
        }
    
    @app.post("/auth/login")
    async def mock_login():
        return {
            "status": "ok",
            "access_token": "mock_token",
            "user": {"nome": "Usuário Demo", "email": "demo@example.com"}
        }
    
    @app.get("/auth/me")
    async def mock_me():
        return {
            "status": "ok", 
            "user": {"nome": "Usuário Demo", "email": "demo@example.com"}
        }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)

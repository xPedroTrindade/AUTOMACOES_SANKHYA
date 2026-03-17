#!/usr/bin/env python3
"""Script para iniciar o servidor ELLA OS"""

import subprocess
import sys
import os

# Muda para o diretório do projeto
os.chdir("/vercel/share/v0-project")

print("[ELLA OS] Iniciando servidor...")
print("[ELLA OS] Frontend disponível em: http://localhost:8000")
print("[ELLA OS] Faça login com qualquer email/senha para testar o sistema")

# Inicia o servidor uvicorn
subprocess.run([
    sys.executable, "-m", "uvicorn", 
    "main:app", 
    "--host", "0.0.0.0", 
    "--port", "8000"
])

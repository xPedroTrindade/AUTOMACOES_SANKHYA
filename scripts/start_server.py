#!/usr/bin/env python3
"""Script para iniciar o servidor ELLA OS"""

import subprocess
import sys
import os

# Define o diretório do projeto
PROJECT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(PROJECT_DIR)

print("[ELLA OS] Iniciando servidor...")
print(f"[ELLA OS] Diretório do projeto: {PROJECT_DIR}")

# Inicia o servidor uvicorn
subprocess.run([
    sys.executable, "-m", "uvicorn", 
    "main:app", 
    "--host", "0.0.0.0", 
    "--port", "8000", 
    "--reload"
])

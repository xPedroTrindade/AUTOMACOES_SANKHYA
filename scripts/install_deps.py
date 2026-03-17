#!/usr/bin/env python3
"""Script para instalar dependências"""

import subprocess
import sys

print("[ELLA OS] Instalando dependências...")

# Instala as dependências necessárias
subprocess.run([
    sys.executable, "-m", "pip", "install", 
    "fastapi", "uvicorn[standard]", "pydantic", "aiofiles"
], check=True)

print("[ELLA OS] Dependências instaladas com sucesso!")

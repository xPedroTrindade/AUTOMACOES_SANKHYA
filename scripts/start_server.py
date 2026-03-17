#!/usr/bin/env python3
"""Script para iniciar o servidor ELLA OS"""

import subprocess
import sys

print("[ELLA OS] Iniciando servidor...")

# Inicia o servidor uvicorn
subprocess.run([
    sys.executable, "-m", "uvicorn", 
    "main:app", 
    "--host", "0.0.0.0", 
    "--port", "8000"
])

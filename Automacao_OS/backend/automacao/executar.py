# -*- coding: utf-8 -*-
import sys
import json
from core.automacao.sankhya import executar_fluxo_completo

def main():
    payload = json.load(sys.stdin)

    print(f"Iniciando automação para {len(payload)} OS(s)")

    for i, os_data in enumerate(payload, start=1):
        print(f"Executando OS {i}/{len(payload)}")
        executar_fluxo_completo([os_data])

    print("Automação finalizada.")

if __name__ == "__main__":
    main()




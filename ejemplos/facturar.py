"""Factura una venta con DeLey desde Python 3.8 o superior, sin dependencias.

    DELEY_URL=http://localhost:3000/api/v1 DELEY_LLAVE=fct_... python ejemplos/facturar.py
"""
import json
import os
import time
import urllib.error
import urllib.request

URL = os.environ.get("DELEY_URL", "http://localhost:3000/api/v1")
LLAVE = os.environ.get("DELEY_LLAVE", "")


def facturar(venta, intentos=3):
    """Reintentar es seguro: con la misma "referencia", DeLey devuelve la misma factura."""
    peticion = urllib.request.Request(
        f"{URL}/facturas",
        data=json.dumps(venta).encode(),
        headers={"Authorization": f"Bearer {LLAVE}", "Content-Type": "application/json"},
    )
    for i in range(1, intentos + 1):
        try:
            # El SRI puede tardar más de un minuto.
            with urllib.request.urlopen(peticion, timeout=120) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            # Dato incorrecto: repetir no lo arregla.
            raise ValueError(json.load(e)["error"]) from None
        except OSError:
            if i == intentos:
                raise
            time.sleep(i * 5)


if __name__ == "__main__":
    factura = facturar({
        "referencia": "pedido-1042",  # el número de la venta en tu sistema
        "cliente": {"tipoId": "05", "identificacion": "1710034065", "razonSocial": "Ana Ejemplo", "email": "ana@ejemplo.com"},
        "items": [{"codigo": "CAF-01", "descripcion": "Café en grano 500 g", "cantidad": 2, "precio": 8.5, "iva": "4"}],
        "formaPago": "20",
    })
    print(f"{factura['numero']}: {factura['estado']}, total ${factura['total']:.2f}")
    if factura["estado"] in ("DEVUELTA", "NO AUTORIZADO"):
        print("El SRI la rechazó:", factura["mensajes"])
    elif factura["estado"] != "AUTORIZADO":
        print("El SRI aún no responde. DeLey reintenta solo; consulta más tarde.")

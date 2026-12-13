# Explorador de inversión inmobiliaria en España

Web estática con MapLibre y PMTiles. Sírvela desde la raíz de un alojamiento compatible con peticiones HTTP de rango. GitHub Pages usa directamente `index.html`, los scripts locales y los datos. Mantén `.nojekyll` en la raíz. No hay paso de compilación.

## Prueba local

Desde la raíz, con Node.js 22 y npm disponibles, ejecuta las pruebas y arranca un servidor con soporte de rangos.

```sh
node --test
npx --yes http-server@14.1.1 . -a 127.0.0.1 -p 8080 -c-1
```

Abre [la web local](http://127.0.0.1:8080/). En la pestaña Red del navegador, las peticiones a `muni.pmtiles` deben devolver `206 Partial Content`. Busca Recas y comprueba los colores y las etiquetas. En «Mi caso», introduce 55 m² y 880 €/mes. El informe debe indicar 16,0 €/m²/mes.

## Supuestos y datos personales

Los impuestos son estimaciones editables para comparar operaciones. Se usan tipos orientativos o el primer tramo, salvo la escala catalana. Consulta las [tablas autonómicas de Hacienda](https://www.hacienda.gob.es/SGFAL/FinanciacionTerritorial/Autonomica/Capitulo-I-Tributacion-Autonomica-2026.pdf). En la Comunitat Valenciana se aplica por defecto el ITP del [9 % general desde el 1 de junio de 2026](https://www.boe.es/diario_boe/txt.php?id=BOE-A-2025-11959). En Canarias el IGIC de obra nueva usa por defecto el [7 % general](https://www.gobiernodecanarias.org/boc/2025/207/3598.html). También se puede simular un IGIC del 6,5 %.

El JSON de favoritos incluye las notas y los datos de cada piso. La importación conserva los favoritos existentes si coincide el identificador o el municipio. Cada favorito guarda su modalidad de alquiler, reducción de IRPF y tipo de compra. El comparador y la ficha usan los supuestos actuales de «Mi caso» para los demás ajustes y para los datos que falten en favoritos antiguos. En registros antiguos, el importe conjunto de reforma y mobiliario se trata como reforma hasta que lo separes manualmente.

Herramienta informativa sin carácter de asesoramiento financiero, fiscal o jurídico. Consulta «Aviso legal y fuentes» para ver licencias y procedencia de los datos.

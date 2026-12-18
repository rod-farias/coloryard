# Coloryard

[English](README.md)

Una aplicación de escritorio liviana, para Linux y Windows, que convierte un color
inicial, una imagen o una paleta ya hecha en un sistema de colores completo y
utilizable para sitios web, aplicaciones y presentaciones.

> **Etapa inicial:** todavía no hay nada para descargar. La versión 0.1.0 es el motor de
> paletas: convierte de uno a cinco colores en seis sistemas de colores completos,
> con textos legibles y colores para gráficos que las personas daltónicas pueden
> distinguir. La primera ventana está en desarrollo. El [plan](PLAN.md) está en inglés.

## Probar el motor

Con Node.js 22 o posterior, y sin instalar nada más:

    npm test
    npm run preview -- "#1f4e9e"

El segundo comando crea `dist/preview.html`; ábrelo en un navegador.

## Probar la ventana

Con [tinyjs](https://tinyjs.app/) 0.83.1 o posterior:

    tinyjs dev

## Licencia

Copyright (C) 2026 Rodrigo Farías

Coloryard es software libre: puedes redistribuirlo y modificarlo según los términos
de la Licencia Pública General de GNU publicada por la Free Software Foundation, ya
sea la versión 3 o, a tu elección, cualquier versión posterior. El texto legal, en
inglés, está en [LICENSE](LICENSE).

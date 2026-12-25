# Coloryard

[English](README.md)

Una aplicación de escritorio liviana, para Linux y Windows, que convierte un color
inicial, una imagen o una paleta ya hecha en un sistema de colores completo y
utilizable para sitios web, aplicaciones y presentaciones.

> **Etapa inicial:** todavía no hay nada para descargar. En la versión 0.21.0 partes
> de uno a cinco colores, escritos, tomados de la pantalla, encontrados en una
> imagen, como tu logo, o leídos de un archivo de PowerPoint, Word o Excel, de una
> paleta de otro programa o de la hoja de estilos de un sitio web, comparas seis
> sistemas de colores completos, con textos legibles y colores para gráficos que las
> personas daltónicas pueden distinguir, ajustas el que más te guste, lo ves en claro
> y en oscuro, lo guardas y lo exportas: a PowerPoint como colores del tema, a los
> menús de color de LibreOffice, como paleta para GIMP, Inkscape, Krita, los
> programas de Adobe o Affinity, o como CSS, un tema de Tailwind o design tokens, o
> como lámina de colores en SVG. Una herramienta de color convierte códigos entre
> programas, encuentra colores por nombre y combinaciones, revisa el contraste y crea
> degradados, también para PowerPoint. El [plan](PLAN.md) está en inglés.

## Probar el motor

Con Node.js 22 o posterior, y sin instalar nada más:

    npm test
    npm run preview -- "#1f4e9e"

El segundo comando crea `dist/preview.html`; ábrelo en un navegador.

## Probar la ventana

Con [tinyjs](https://tinyjs.app/) 0.83.1 o posterior:

    tinyjs dev

Para preparar un computador, consulta [DEVELOPMENT.md](DEVELOPMENT.md) (en inglés).

## Licencia

Copyright (C) 2026 Rodrigo Farías

Coloryard es software libre: puedes redistribuirlo y modificarlo según los términos
de la Licencia Pública General de GNU publicada por la Free Software Foundation, ya
sea la versión 3 o, a tu elección, cualquier versión posterior. El texto legal, en
inglés, está en [LICENSE](LICENSE).

La conversión de colores CMYK viene de [pdf.js](https://github.com/mozilla/pdf.js), de
la Fundación Mozilla, bajo la [licencia Apache 2.0](LICENSES/Apache-2.0.txt).

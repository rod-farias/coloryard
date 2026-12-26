<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo-on-dark.svg">
    <img src="brand/logo-on-light.svg" alt="Coloryard" height="56">
  </picture>
</h1>

[English](README.md)

Coloryard es una aplicación de escritorio liviana, para Linux y Windows. Le das un color,
tu logo o un archivo, y te entrega un conjunto completo de colores que combinan entre sí:
para una presentación, un sitio web o una aplicación. No necesitas saber de colores.

![Seis propuestas hechas con un azul y un amarillo, cada una aplicada a un pequeño sitio web](docs/screenshots/es/proposals.png)

> **Etapa inicial:** todavía no hay nada para descargar. La versión 0.21.0 funciona, y
> puedes [ejecutarla desde el código fuente](#pruébala).

## Qué hace

### Muestra los colores en uso

Muchas herramientas te dan cinco colores bonitos y te dejan el resto a ti. Coloryard
también decide cuál es el fondo, cuál va en los botones y qué gris usar, y los muestra en
un sitio web, una aplicación y una diapositiva. Los textos son legibles, y los colores
para gráficos se eligen de modo que las personas daltónicas puedan distinguirlos.

Elige una de las seis propuestas, cambia su color principal, el de acento o el fondo, haz
los demás más cálidos o más vivos, y guarda el resultado.

![Una paleta en un sitio web, una aplicación y una diapositiva, con la lista de sus colores](docs/screenshots/es/palette.png)

Cada paleta tiene además una versión oscura.

![La versión oscura de la misma paleta](docs/screenshots/es/dark.png)

### Parte de lo que ya tienes

- **De uno a cinco colores**, escritos o tomados de cualquier parte de la pantalla.
- **Una imagen**, como tu logo.
- **Un archivo:** de PowerPoint, Word o Excel, una paleta de otro programa (GPL, ASE, SOC o
  JSON) o la hoja de estilos de un sitio web (CSS, SCSS o LESS).

![Los colores encontrados en un logo, y propuestas hechas con ellos](docs/screenshots/es/image.png)

### Lleva los colores a tus programas

- **Presentaciones y documentos:** un tema de PowerPoint, que también sirve en LibreOffice
  y Presentaciones de Google, y los menús de color de LibreOffice.
- **Diseño:** GIMP, Inkscape, Krita, los programas de Adobe y Affinity, o una lámina de
  colores en SVG.
- **Sitios web y aplicaciones:** variables de CSS, un tema de Tailwind CSS o design tokens.

![La lista de formatos para exportar una paleta](docs/screenshots/es/export.png)

### También ayuda con colores sueltos

Convierte códigos entre programas (HEX, RGB, HSL, OKLCH, C#, XAML, Win32 y CMYK),
encuentra colores que combinan, revisa si un texto se lee bien, crea degradados, también
para PowerPoint, y busca colores por nombre.

![Un color con sus combinaciones y sus tonos más claros y más oscuros](docs/screenshots/es/combinations.png)

La interfaz está en español y en inglés.

## Pruébala

Todavía no hay instaladores. Con [tinyjs](https://tinyjs.app/) 0.83.1 o posterior, en la
carpeta del código fuente:

    tinyjs dev

[DEVELOPMENT.md](DEVELOPMENT.md) explica cómo preparar un computador, y
[PLAN.md](PLAN.md) contiene el diseño, lo que se ha probado y lo que viene. Ambos están en
inglés.

## Cómo se hizo

Hecho por Rodrigo Farías con [tinyjs](https://tinyjs.app/) y la ayuda de
[Claude](https://claude.com/), una IA.

## Licencia

Copyright (C) 2026 Rodrigo Farías

Coloryard es software libre: puedes redistribuirlo y modificarlo según los términos
de la Licencia Pública General de GNU publicada por la Free Software Foundation, ya
sea la versión 3 o, a tu elección, cualquier versión posterior. El texto legal, en
inglés, está en [LICENSE](LICENSE).

La conversión de colores CMYK viene de [pdf.js](https://github.com/mozilla/pdf.js), de
la Fundación Mozilla, bajo la [licencia Apache 2.0](LICENSES/Apache-2.0.txt).
Las descargas también llevan tinyjs y [otros programas libres](LICENSES/THIRD-PARTY.txt).

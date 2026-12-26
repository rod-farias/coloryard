<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo-on-dark.svg">
    <img src="brand/logo-on-light.svg" alt="Coloryard" height="56">
  </picture>
</h1>

[![Read it in English](docs/languages/english.svg)](README.md) [![Léelo en español](docs/languages/espanol.svg)](README.es.md)

Coloryard es una aplicación de escritorio liviana, para Linux y Windows. Le das un color,
tu logo o un archivo, y te entrega un conjunto completo de colores que combinan entre sí:
para una presentación, un sitio web o una aplicación. No necesitas ser experto en colores.

![Seis propuestas hechas con un azul y un amarillo, cada una aplicada a un pequeño sitio web](docs/screenshots/es/proposals.png)

**[Descárgala para Windows o Linux](#descarga)**. Es gratis y todavía está en una etapa
inicial: [avísanos](https://github.com/rod-farias/coloryard/issues) si algo falla.

Sitio web: [coloryard.ffr.cl](https://coloryard.ffr.cl/es/)

## Qué hace

### Te muestra los colores en uso

Muchas herramientas te dan cinco colores bonitos y te dejan el resto a ti. Coloryard
también decide cuál es el fondo, cuál va en los botones y qué gris usar, y los muestra en
un sitio web, una aplicación y una diapositiva. Los textos son legibles, y los colores
para gráficos se eligen de modo que las personas daltónicas puedan distinguirlos.

Elige una de las seis propuestas, cambia su color principal, el de acento o el fondo, haz
los demás más cálidos o más vivos, y guarda el resultado.

![Una paleta en un sitio web, una aplicación y una diapositiva, con la lista de sus colores](docs/screenshots/es/palette.png)

Cada paleta tiene además una versión oscura.

![La versión oscura de la misma paleta](docs/screenshots/es/dark.png)

### Comienza con lo que ya tienes

- **De uno a cinco colores**, escritos, seleccionados o capturados de cualquier parte de la pantalla.
- **Desde una imagen**, como tu logo.
- **Desde un archivo:** de PowerPoint, Word o Excel, una paleta de otro programa (GPL, ASE, SOC o
  JSON) o la hoja de estilos de un sitio web (CSS, SCSS o LESS).

![Los colores encontrados en un logo, y propuestas hechas con ellos](docs/screenshots/es/image.png)

### Llévate los colores a tus programas

- **Presentaciones y documentos:** un tema de PowerPoint, que también sirve en LibreOffice
  y Presentaciones de Google, y los menús de color de LibreOffice.
- **Diseño:** GIMP, Inkscape, Krita, los programas de Adobe y Affinity, o una lámina de
  colores en SVG.
- **Sitios web y aplicaciones:** variables de CSS, un tema de Tailwind CSS o design tokens.

![La lista de formatos para exportar una paleta](docs/screenshots/es/export.png)

### Tiene todo lo que necesitas para trabajar con colores sueltos

- Convierte códigos entre programas (HEX, RGB, HSL, OKLCH, C#, XAML, Win32 y CMYK).
- Encuentra colores que combinan.
- Revisa si un texto se lee bien.
- Crea degradados, también para PowerPoint.
- Busca colores por su nombre.

![Un color con sus combinaciones y sus tonos más claros y más oscuros](docs/screenshots/es/combinations.png)

La interfaz está en español y en inglés.

## Descarga

Los archivos están en la [última versión](https://github.com/rod-farias/coloryard/releases/latest):

| Sistema | Archivo | |
|---|---|---|
| Windows 10 u 11 | `…-windows-x64-setup.exe` | El instalador. No necesita un administrador |
| Windows 10 u 11 | `…-windows-x64.zip` | Sin instalar: extrae la carpeta y abre `coloryard.exe`. Tus paletas quedan en esa carpeta |
| Ubuntu 22.04, Debian 12, Linux Mint 21 o posterior | `…_amd64.deb` | El paquete |
| Otros sistemas Linux, de 2022 o posteriores | `…-linux-x86_64.tar.gz` | Extrae la carpeta y abre `coloryard`. El `README.txt` que trae dice qué necesita |

Todos son para procesadores Intel y AMD de 64 bits.

**En Windows** puede aparecer una ventana azul que dice que Windows protegió tu PC. Aparece
con programas nuevos y sin firma digital, como éste. Si descargaste el archivo desde la
página de arriba, elige **Más información** y luego **Ejecutar de todas formas**.

**El `.deb`** se abre con el centro de software o, desde un terminal en la carpeta donde lo
descargaste, con:

    sudo apt install ./coloryard_*_amd64.deb

Para actualizar, instala la versión nueva sobre la anterior. Tus paletas se conservan,
también si lo desinstalas. Con el `.zip`, copia tu carpeta `data` en la nueva.

`SHA256SUMS.txt` contiene las sumas de verificación, para quien quiera comprobar una descarga.

## Ejecútala desde el código fuente

Con [tinyjs](https://tinyjs.app/) 0.83.1 o posterior, en la carpeta del código fuente:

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

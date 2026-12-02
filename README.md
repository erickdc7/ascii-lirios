# Lirios ASCII 🌸

Un ramo de lirios que crece, florece y se mece con la brisa, dibujado por completo con
caracteres ASCII de colores sobre un cielo estrellado.

Hecho solo con **HTML, CSS y JavaScript**: sin librerías, sin imágenes y sin paso de compilación.

**[Ver la demo en vivo →](https://erickdc7.github.io/ascii-lirios/)**

![Ramo de lirios dibujado con caracteres ASCII](assets/img/preview.png)

## Características

- **Animación en etapas:** crecen los tallos y las hojas, aparecen los capullos, se abren los lirios y titilan las estrellas.
- **Arte ASCII a color:** cada celda de texto toma el color de la parte del ramo que le corresponde.
- **Movimiento continuo:** el ramo se mece suavemente de lado a lado y algunas letras cambian para que el texto parezca vivo.
- **Adaptable:** se ajusta a cualquier tamaño de pantalla, en vertical u horizontal.
- **Accesible:** respeta la preferencia del sistema de reducir el movimiento (`prefers-reduced-motion`) y muestra el ramo ya florecido.
- **Ligero:** cada cuadro se dibuja en pocos milisegundos.

## Cómo funciona

El truco está en separar el **dibujo** del **texto**:

1. **Escena en baja resolución.** Tallos, hojas, capullos y lirios se dibujan con la API 2D de
   `<canvas>` en un lienzo pequeño, donde **1 píxel equivale a 1 celda de texto** (unas 230
   columnas a lo ancho del ramo). Todo es geometría: curvas de Bézier, degradados y rotaciones.
2. **Color por celda.** Ese lienzo se amplía a pantalla completa sin suavizado, así cada celda
   queda de un solo color.
3. **Máscara de letras.** Una capa con caracteres aleatorios recorta el color usando
   `globalCompositeOperation = 'destination-in'`: solo se ve color donde hay letras.
4. **Resplandor.** Un segundo `<canvas>` con desenfoque CSS imita el brillo de una pantalla.

### Línea de tiempo

| Tiempo | Qué ocurre |
| --- | --- |
| 0 – 1 s | Crecen los tallos y las hojas de la base |
| 0.5 – 1.5 s | Aparecen las hojas en los tallos |
| 1.2 – 2 s | Se forman los capullos |
| 2 – 3.3 s | Los lirios se abren |
| 3 s en adelante | Titilan las estrellas y el ramo se sigue meciendo |

Para ver la animación desde el principio, recarga la página (F5).

## Estructura del proyecto

```
ascii-lirios/
├── index.html                    # Página principal
├── assets/
│   ├── css/
│   │   └── style.css             # Estilos: lienzos a pantalla completa y resplandor
│   ├── js/
│   │   └── main.js               # Escena, animación y render ASCII
│   └── img/
│       ├── favicon-32.png        # Icono de la pestaña
│       ├── icon-192.png          # Icono en alta resolución (Android)
│       ├── apple-touch-icon.png  # Icono al añadir a inicio en iPhone
│       └── preview.png           # Imagen de vista previa
└── README.md
```

## Ejecutar en local

El proyecto no necesita instalación. Abre `index.html` en el navegador o, mejor, sírvelo con
un servidor local:

```bash
python -m http.server 5500
```

Luego entra a <http://localhost:5500>.

## Personalización

Todo se ajusta desde constantes en [`assets/js/main.js`](assets/js/main.js):

| Constante | Qué controla |
| --- | --- |
| `FLOWERS` | Posición, tamaño, color, inclinación y orden de apertura de cada flor |
| `PALETTES` | Colores de pétalos, centro, puntas y capullo de cada tipo de lirio |
| `T` | Tiempos de cada etapa de la animación (en segundos) |
| `SWAY` / `GRASS_SWAY` | Intensidad del balanceo de los tallos y de las hojas de la base |
| `GLYPHS` | Caracteres usados para dibujar |

La densidad del texto se cambia en la función `resize()`: el número `230` es la cantidad de
columnas a lo ancho del ramo.

## Publicar con GitHub Pages

1. Sube el repositorio a GitHub.
2. Ve a **Settings → Pages**.
3. En **Build and deployment → Source** elige **Deploy from a branch**.
4. Selecciona la rama `main` y la carpeta `/ (root)`, y guarda.
5. En uno o dos minutos estará disponible en `https://<tu-usuario>.github.io/ascii-lirios/`.

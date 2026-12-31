# Karaoke

Pega un link de YouTube y canta: la página reconoce la canción, trae su letra y la va marcando al ritmo.

**Página:** https://andy-donato-mendoza-flores.github.io/karaoke/

## Qué hace

- Reconoce la canción por el título, el canal y la duración del video, y elige la versión de la letra que mejor calza.
- Marca la letra palabra por palabra cuando la base trae esos tiempos; si no, línea por línea.
- Muestra la carátula con un disco que gira, la foto del artista, la historia de la canción y a sus cantantes. Si es un grupo, separa a sus integrantes de quienes pasaron por él, con fechas cuando la fuente las trae.
- La cabina está en 3D: un visor con aro de luz, un corredor y el disco girando sobre su base. La letra, los textos y el video quedan planos para que se lean bien.
- Los colores siguen a la canción: se toman de la portada del video y cambian con sus cuadros según avanza.
- Cola de canciones, modo escenario, velocidad, tamaño de letra y ajuste fino si la letra va adelantada o atrasada.

## De dónde salen los datos

| Dato | Fuente |
| --- | --- |
| Video y audio | Reproductor oficial de YouTube |
| Letra y tiempos | [LRCLIB](https://lrclib.net) |
| Historia y fotos | Wikipedia, Wikidata y Wikimedia Commons |
| Disco, año y carátula | Wikipedia, Wikidata, MusicBrainz y Cover Art Archive |
| Colores | Portada y capturas públicas del video en YouTube |

La página no guarda ni descarga canciones. El historial y los ajustes quedan solo en el navegador de cada persona.

## Archivos

- `index.html`, `estilo.css`: la página y su diseño.
- `reconocer.js`: lee el título del video, elige la letra y calcula los tiempos.
- `datos.js`: quién canta, la historia y el disco, desde Wikipedia, Wikidata y MusicBrainz.
- `buscar.js`: busca el video por el nombre de la canción.
- `escena.js`: la escena en 3D (WebGL 2, sin librerías).
- `colores.js`: saca la paleta de cada canción y cuida que todo se lea.
- `app.js`: une todo: reproductor, letra animada, historia y cantantes.
- `js-yaml.min.js`: [js-yaml](https://github.com/nodeca/js-yaml) 4.1.0 (licencia MIT), para leer los tiempos por palabra.

# MigBuddy

App web instalable (PWA) para registrar migrañas desde el iPhone. Uso personal.

**Privacidad:** los datos se guardan solo en el dispositivo (almacenamiento del navegador). Este repositorio contiene únicamente el código; nunca datos de salud.

## Funciones (fase 1)

- Métricas de partida incluidas: anomia (dificultad para encontrar palabras) y niebla mental, además de intensidad, náuseas, aura, etc.
- Lugar donde empieza el episodio (lista de opciones editable) y síntomas ampliados (olores, vómitos, mareo, visión borrosa, hormigueo, cansancio).
- Inicio rápido (solo lugar e intensidad) o completo, a elegir en Ajustes.
- Notas rápidas en cualquier momento del episodio.
- Medicación diaria o preventiva: se marca desde inicio y avisa a su hora.
- Métricas configurables: nombre, tipo (escala 1-10, sí/no, número, texto, hora), fases donde se preguntan, activar u ocultar, ordenar.
- Inglés y español: se elige en Ajustes (por defecto, el idioma del iPhone). Los textos están en `js/i18n.js`.
- Tipo de ataque al empezar: no lo sé aún, migraña, cefalea tensional, cefalea en racimos, pródromo, postdromo u otro escrito a mano (se puede cambiar después).
- Registro paso a paso (una pregunta por pantalla, con «Saltar»): intensidad con descripción de cada nivel, lugar, síntomas, posibles desencadenantes, ¿lo notaste venir?, regla, alivio, actividades afectadas, zona del dolor y nota. Después, medicación y cierre.
- Días con dolor: en el inicio, los últimos 30 días y un calendario de 4 semanas; en el historial, días con dolor y con migraña por mes.
- Controles tras la medicación: control 1 a las 2 h de la primera toma y control 2 a las 3 h del control 1 (configurable). En cada control: dolor 0-10 y si tomas otra medicación.
- Notificación cuando toca un control (sin servidor: solo con la app abierta o en segundo plano; con la app cerrada, aviso al abrirla).
- Aviso para cerrar un episodio que lleva mucho tiempo abierto.
- Registro de episodios pasados.
- Pregunta «¿es uno nuevo?» si el episodio anterior es de hace menos de 3 días, con opción de continuar o unir.
- Diario de factores (sueño, estrés, agua, cafeína…).
- Copia de seguridad en JSON (exportar e importar).

## Probar en el PC

```
node tools/serve.js
```

Abre http://localhost:8080 en el navegador.

## Estructura

| Ruta | Qué es |
|---|---|
| `index.html` | Página única de la app |
| `css/styles.css` | Estilos (tema oscuro) |
| `js/store.js` | Modelo de datos y guardado local (JSON versionado, fácil de migrar) |
| `js/ui.js` | Utilidades de interfaz |
| `js/app.js` | Pantallas y navegación |
| `sw.js` | Service worker (funcionamiento sin conexión) |
| `manifest.webmanifest`, `icons/` | Instalación en la pantalla de inicio |
| `tools/` | Servidor local y generador de iconos (solo para desarrollo) |

Al cambiar archivos de la app, sube `CACHE_VERSION` en `sw.js` para que el iPhone descargue la versión nueva.

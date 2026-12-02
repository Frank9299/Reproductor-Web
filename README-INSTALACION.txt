MUSIC FRANKLIN PRO · PWA + MODO LAN
===================================

CONTENIDO
- telefono.html: reproductor/control del teléfono (se conserva la lógica principal).
- Musica_tvbox.html: interfaz TV/receptor, con orientación horizontal.
- manifest-phone.json / manifest-tv.json: instalación independiente por dispositivo.
- sw.js: caché de la aplicación y fallback de navegación sin conexión.
- local-sync.js + server.js: sincronización de biblioteca/estado/comandos por LAN.
- icons/: iconos 192 y 512 px.

1) PUBLICAR EN GITHUB PAGES (PWA ONLINE/OFFLINE)
Sube TODO el contenido de esta carpeta a la raíz del repositorio (mantén las rutas).
En el teléfono abre telefono.html; en el TV abre Musica_tvbox.html.
Usa HTTPS. En Android/Chrome: menú ⋮ > Instalar aplicación / Añadir a pantalla de inicio.
El Service Worker guarda la interfaz y recursos visitados; la primera carga requiere conexión.

2) SERVIDOR LOCAL DE RESPALDO (SIN INTERNET)
Requisitos: Node.js 18 o superior y todos los dispositivos conectados al mismo router/hotspot.
En el ordenador que hará de servidor:
  npm install
  npm start
Averigua la IP LAN del ordenador (por ejemplo 192.168.1.20). El puerto por defecto es 8787.
Abre desde el teléfono: http://IP-DEL-SERVIDOR:8787/telefono.html
Abre desde el televisor: http://IP-DEL-SERVIDOR:8787/Musica_tvbox.html
Si instalaste desde GitHub Pages, pulsa el botón ⌁ LAN (teléfono) o RED LOCAL (TV) y escribe
la dirección WSS segura del servidor LAN y el token, si configuraste uno.
El relay sincroniza comandos, estado, volumen de transmisión y biblioteca entre clientes conectados.
El audio sigue viajando por WebRTC; el servidor no almacena ni retransmite archivos musicales.

IMPORTANTE SOBRE HTTPS, PWA Y MICRÓFONO
Los navegadores exigen un contexto seguro para instalar/ejecutar Service Workers y para getUserMedia.
HTTP en una IP LAN normalmente NO es contexto seguro. Para usar PWA + micrófono por LAN, configura HTTPS
con un certificado de confianza en los dispositivos (por ejemplo mkcert en el ordenador y CA instalada
como confiable en teléfono/TV cuando el sistema lo permita). Después inicia así:
  TLS_KEY=./certs/lan-key.pem TLS_CERT=./certs/lan-cert.pem npm start
En Android/TV, un certificado autofirmado no confiable no basta. Si no puedes instalar una CA confiable,
usa GitHub Pages HTTPS cuando haya Internet; el modo LAN HTTP puede servir para probar controles,
pero el micrófono y la instalación PWA pueden quedar bloqueados.

3) TOKEN OPCIONAL DEL RELAY
Para redes compartidas, define un token largo antes de iniciar el servidor:
  FRANKLIN_LAN_TOKEN='una-clave-larga-y-aleatoria' npm start
En ese caso configura la misma clave en cada dispositivo:
  localStorage.setItem('franklin_lan_token','una-clave-larga-y-aleatoria')
El cliente añade automáticamente el token al WebSocket cuando lo guardas así:
  localStorage.setItem('franklin_lan_token','una-clave-larga-y-aleatoria')
Para un servidor HTTPS con otro host/puerto, define también:
  localStorage.setItem('franklin_local_server','wss://IP-DEL-SERVIDOR:8787')

4) LIMITACIONES REALES
- Offline no significa que el catálogo musical del teléfono se copie automáticamente al TV. El TV conserva
  la biblioteca sincronizada más reciente; para reproducir una pista el teléfono debe tener disponible
  su archivo de audio local.
- El Service Worker no puede almacenar archivos locales seleccionados desde el explorador de carpetas
  del teléfono ni saltarse permisos del navegador.
- WebRTC puede requerir TURN para redes con NAT/firewall restrictivos. STUN público no garantiza conexión
  en todas las redes. En una LAN normalmente suele funcionar sin TURN.
- Media Session depende del navegador/SO; Android Chrome suele ofrecer mejor integración que navegadores
  antiguos de TV Box.
- No se han podido realizar pruebas físicas con tu teléfono/TV Box/router. Hay que validar el audio,
  micrófono, permisos, reproducción en segundo plano y certificado en tus equipos reales.

5) SEGURIDAD
El relay está pensado para una LAN privada. No lo expongas directamente a Internet. Usa un token,
HTTPS y reglas de firewall; protege también Firebase Realtime Database con reglas de autenticación.

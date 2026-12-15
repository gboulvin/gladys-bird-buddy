# Bird Buddy

Comedero Bird Buddy: batería, estado, visitantes y últimas fotos

## Instalación

1. En Gladys, abre **Integraciones** y luego la tienda de integraciones externas.
2. Busca **Bird Buddy** y haz clic en **Instalar**.
3. Espera a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abre la pestaña **Configuración** e introduce el **correo** y la **contraseña** de tu cuenta Bird Buddy (se recomienda una cuenta dedicada, compartida con tu comedero). Opcionalmente ajusta el intervalo de actualización (300 s por defecto, mínimo 60 s) y el umbral de batería baja (20 % por defecto). Guarda y pulsa **Probar la conexión**. Bird Buddy no tiene API local: los datos vienen de su nube, así que la integración necesita Internet. La contraseña la guarda Gladys y nunca se escribe en los registros.

## Dispositivos

Cada comedero de la cuenta aparece en la pestaña **Descubrimiento**. Expone: batería (y carga), señal Wi-Fi, estado, visitantes de las últimas 24 horas, la última especie vista y la última foto (cámara).

## Escenas y paneles

**Disparadores**: _Nuevo visitante_ (variable `species`), _Batería baja_ (variable `battery`) y _Comedero sin conexión_. Se activan ante un cambio, no en cada actualización, y las visitas ya presentes al arrancar no se anuncian.

**Acción**: _Actualizar un comedero_ lee el comedero ahora y devuelve `online`, `battery` (-1 si se desconoce), `visitors_24h` y `last_visitor`.

**Widget**: _Comederos_ muestra en directo la batería y las visitas del primer comedero, el estado de cada uno y un botón para actualizar.

## Límites

Integración no oficial, basada en la API de la app móvil de Bird Buddy: Bird Buddy puede cambiarla sin previo aviso. Las fotos de más de 150 KB no se publican.

## Ayuda

¿Una pregunta o un problema? Pregunta en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abre una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-bird-buddy/issues).

let usuario = JSON.parse(sessionStorage.getItem("usuarioActivo"));

if (!usuario || usuario.rol !== "ciudadano") {
    window.location.href = "login.html";
}
let reportes = JSON.parse(localStorage.getItem("reportes")) || [];

let misReportes = reportes.filter(reporte =>
    reporte.correo === usuario.correo
);

let mapa = L.map("mapaReportes").setView([21.1221, -101.68], 14);

const cartoApiKey = "cb1_5flo_1_9daff08cf5b53d8b56971f1b";

L.tileLayer(`https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=${cartoApiKey}`, {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
}).addTo(mapa);

let lista = document.getElementById("listaReportes");
let mensaje = document.getElementById("sinReportes");
let ubicaciones = [];

misReportes.forEach(reporte => {

    let fila = document.createElement("tr");

    let datos = [
        reporte.id,
        reporte.tipo,
        reporte.prioridad || "Sin prioridad",
        reporte.ubicacion,
        reporte.descripcion,
        reporte.estado
    ];

    datos.forEach(dato => {
        let celda = document.createElement("td");
        celda.textContent = dato;
        fila.appendChild(celda);
    });

    lista.appendChild(fila);

    if (typeof reporte.latitud === "number" && typeof reporte.longitud === "number") {

        let color = "#16a34a";

        if (reporte.prioridad === "Media") {
            color = "#eab308";
        }

        if (reporte.prioridad === "Urgente") {
            color = "#dc2626";
        }

        let marcador = L.circleMarker(
            [reporte.latitud, reporte.longitud],
            {
                radius: 9,
                color: color,
                fillColor: color,
                fillOpacity: 0.8
            }
        ).addTo(mapa);

        let contenido = document.createElement("div");
        let titulo = document.createElement("strong");
        let ubicacion = document.createElement("p");
        let prioridad = document.createElement("p");
        let estado = document.createElement("p");

        titulo.textContent = reporte.tipo;
        ubicacion.textContent = reporte.ubicacion;
        prioridad.textContent = "Prioridad: " + (reporte.prioridad || "Sin prioridad");
        estado.textContent = "Estado: " + reporte.estado;

        contenido.append(titulo, ubicacion, prioridad, estado);

        marcador.bindPopup(contenido);

        ubicaciones.push([reporte.latitud, reporte.longitud]);
    }

});

if (misReportes.length === 0) {
    mensaje.textContent = "Todavía no has registrado reportes.";
} else if (ubicaciones.length === 0) {
    mensaje.textContent = "Tus reportes anteriores no tienen ubicación en el mapa. Los nuevos aparecerán aquí.";
} else {
    mapa.fitBounds(ubicaciones, { padding: [30, 30] });
}
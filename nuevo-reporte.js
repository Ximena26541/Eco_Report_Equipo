let usuario = JSON.parse(sessionStorage.getItem("usuarioActivo"));

if (!usuario || usuario.rol !== "ciudadano") {
    window.location.href = "login.html";
}
// ====== Categorías (las administra el administrador) ======
let categorias = JSON.parse(localStorage.getItem("categorias")) ||
    ["Basura", "Desperdicio de agua", "Contaminación", "Otro"];

let selectTipo = document.getElementById("tipo");
selectTipo.innerHTML = '<option value="">Selecciona una opción</option>';

categorias.forEach(function(categoria) {
    let opcion = document.createElement("option");
    opcion.textContent = categoria;
    selectTipo.appendChild(opcion);
});

// ====== Mapa ======
let mapa = L.map("mapaSeleccion").setView([21.1221, -101.68], 14);

const cartoApiKey = "cb1_5flo_1_9daff08cf5b53d8b56971f1b";

L.tileLayer(`https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=${cartoApiKey}`, {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
}).addTo(mapa);

let marcador = null;
let latitud = null;
let longitud = null;

mapa.on("click", function(e) {
    latitud = e.latlng.lat;
    longitud = e.latlng.lng;

    if (marcador) {
        mapa.removeLayer(marcador);
    }

    marcador = L.marker([latitud, longitud]).addTo(mapa);
    marcador.bindPopup("Ubicación del reporte").openPopup();

    document.getElementById("coordenadas").textContent =
        "Ubicación seleccionada: " + latitud.toFixed(6) + ", " + longitud.toFixed(6);
});

document.getElementById("buscarDireccion").addEventListener("click", buscarDireccion);

async function buscarDireccion() {
    let direccion = document.getElementById("ubicacion").value.trim();
    let mensaje = document.getElementById("mensajeUbicacion");

    if (direccion === "") {
        alert("Escribe una dirección");
        return;
    }

    mensaje.textContent = "Buscando dirección...";

    try {
        let consulta = encodeURIComponent(direccion + ", León, Guanajuato, México");

        let respuesta = await fetch(
            "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=mx&q=" + consulta
        );

        if (!respuesta.ok) {
            throw new Error("Error al buscar la dirección");
        }

        let resultados = await respuesta.json();

        if (resultados.length === 0) {
            mensaje.textContent = "No se encontró la dirección. Intenta con otra referencia.";
            return;
        }

        latitud = parseFloat(resultados[0].lat);
        longitud = parseFloat(resultados[0].lon);

        if (marcador) {
            mapa.removeLayer(marcador);
        }

        marcador = L.marker([latitud, longitud]).addTo(mapa);
        marcador.bindPopup("Ubicación del reporte").openPopup();

        mapa.setView([latitud, longitud], 17);

        mensaje.textContent = "¡Ubicación encontrada correctamente!";

        document.getElementById("coordenadas").textContent =
            "Ubicación seleccionada: " + latitud.toFixed(6) + ", " + longitud.toFixed(6);

    } catch (error) {
        mensaje.textContent = "No se pudo buscar la dirección. Intenta nuevamente.";
    }
}

document.getElementById("ubicacion").addEventListener("input", function() {
    latitud = null;
    longitud = null;

    if (marcador) {
        mapa.removeLayer(marcador);
        marcador = null;
    }

    document.getElementById("mensajeUbicacion").textContent =
        "Busca nuevamente la dirección para actualizar el marcador.";

    document.getElementById("coordenadas").textContent =
        "No has seleccionado una ubicación.";
});

// ====== Evidencia: se guarda la imagen (reducida) para que los demás roles la puedan ver ======
function procesarEvidencia(archivo) {
    return new Promise(function(resolve) {
        if (!archivo) {
            resolve("");
            return;
        }

        let lector = new FileReader();

        lector.onerror = function() { resolve(""); };

        lector.onload = function() {
            let imagen = new Image();

            imagen.onerror = function() { resolve(""); };

            imagen.onload = function() {
                let maximo = 900;
                let escala = Math.min(1, maximo / Math.max(imagen.width, imagen.height));

                let lienzo = document.createElement("canvas");
                lienzo.width = Math.round(imagen.width * escala);
                lienzo.height = Math.round(imagen.height * escala);
                lienzo.getContext("2d").drawImage(imagen, 0, 0, lienzo.width, lienzo.height);

                resolve(lienzo.toDataURL("image/jpeg", 0.7));
            };

            imagen.src = lector.result;
        };

        lector.readAsDataURL(archivo);
    });
}

// ====== Guardar reporte ======
document.getElementById("reporteForm").addEventListener("submit", async function(e) {
    e.preventDefault();

    if (latitud === null || longitud === null) {
        alert("Primero busca una dirección o selecciona una ubicación en el mapa");
        return;
    }

    let tipo = document.getElementById("tipo").value;
    let prioridad = document.getElementById("prioridad").value;
    let ubicacion = document.getElementById("ubicacion").value.trim();
    let descripcion = document.getElementById("descripcion").value.trim();
    let archivo = document.getElementById("evidencia").files[0];

    let evidencia = await procesarEvidencia(archivo);

    let reportes = JSON.parse(localStorage.getItem("reportes")) || [];

    let nuevoReporte = {
        id: Date.now(),
        correo: usuario.correo,
        tipo: tipo,
        prioridad: prioridad,
        ubicacion: ubicacion,
        descripcion: descripcion,
        evidencia: evidencia,
        latitud: latitud,
        longitud: longitud,
        estado: "Pendiente",
        asignadoA: "",
        acciones: []
    };

    reportes.push(nuevoReporte);

    try {
        localStorage.setItem("reportes", JSON.stringify(reportes));
    } catch (error) {
        // Si no cabe la imagen en LocalStorage, se guarda el reporte sin ella
        nuevoReporte.evidencia = "";
        try {
            localStorage.setItem("reportes", JSON.stringify(reportes));
            alert("El reporte se guardó, pero la imagen era demasiado grande y no se pudo adjuntar.");
        } catch (error2) {
            alert("No se pudo guardar el reporte: el almacenamiento del navegador está lleno.");
            return;
        }
    }

    alert("Reporte registrado correctamente");
    window.location.href = "reportes.html";
});
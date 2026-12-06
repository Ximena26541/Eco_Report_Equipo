let usuario = protegerPagina("analista");

if (usuario) {
    iniciar();
}

function iniciar() {
    activarCerrarSesion();

    document.getElementById("saludo").textContent =
        "Hola, " + usuario.nombre + ". Aquí puedes analizar la información de los reportes y generar informes.";

    let reportes = obtenerReportes();

    let datos = calcularIndicadores(reportes);
    pintarIndicadores(datos);
    pintarGraficas(reportes);

    let zonas = calcularZonas(reportes);
    pintarMapa(reportes, zonas);
    pintarZonas(zonas);

    pintarReporteEjecutivo(datos, zonas);

    document.getElementById("btnCsv").addEventListener("click", descargarCsv);
    document.getElementById("btnImprimir").addEventListener("click", function () {
        window.print();
    });
}

// ====== Indicadores ======
function calcularIndicadores(reportes) {
    let estadoDe = r => r.estado || "Pendiente";

    let total = reportes.length;
    let pendientes = reportes.filter(r => estadoDe(r) === "Pendiente").length;
    let proceso = reportes.filter(r => estadoDe(r) === "En proceso").length;
    let atendidos = reportes.filter(r => estadoDe(r) === "Atendido").length;
    let urgentes = reportes.filter(r => r.prioridad === "Urgente" && estadoDe(r) !== "Atendido").length;
    let porcentaje = total === 0 ? 0 : Math.round((atendidos / total) * 100);

    // Tiempo promedio de atención (el id del reporte es su fecha de creación)
    let atendidosConFecha = reportes.filter(r => r.fechaAtencion);
    let tiempoPromedio = null;

    if (atendidosConFecha.length > 0) {
        let sumaMs = atendidosConFecha.reduce((suma, r) => suma + (r.fechaAtencion - r.id), 0);
        tiempoPromedio = sumaMs / atendidosConFecha.length;
    }

    return {
        total: total,
        pendientes: pendientes,
        proceso: proceso,
        atendidos: atendidos,
        urgentes: urgentes,
        porcentaje: porcentaje,
        tiempoPromedio: tiempoPromedio
    };
}

function formatearDuracion(ms) {
    if (ms === null) return "—";

    let minutos = ms / 60000;

    if (minutos < 60) return Math.max(1, Math.round(minutos)) + " min";

    let horas = minutos / 60;

    if (horas < 48) return horas.toFixed(1) + " h";

    return (horas / 24).toFixed(1) + " días";
}

function pintarIndicadores(d) {
    document.getElementById("indTotal").textContent = d.total;
    document.getElementById("indPendientes").textContent = d.pendientes;
    document.getElementById("indProceso").textContent = d.proceso;
    document.getElementById("indAtendidos").textContent = d.atendidos;
    document.getElementById("indPorcentaje").textContent = d.porcentaje + "%";
    document.getElementById("indUrgentes").textContent = d.urgentes;
    document.getElementById("indTiempo").textContent = formatearDuracion(d.tiempoPromedio);
}

// ====== Gráficas de barras ======
function contarPor(reportes, funcionClave) {
    let conteo = {};

    reportes.forEach(function (r) {
        let clave = funcionClave(r);
        conteo[clave] = (conteo[clave] || 0) + 1;
    });

    return conteo;
}

function pintarBarras(idContenedor, filas) {
    let contenedor = document.getElementById(idContenedor);
    contenedor.innerHTML = "";

    let maximo = Math.max(1, ...filas.map(f => f.valor));

    if (filas.every(f => f.valor === 0)) {
        let p = document.createElement("p");
        p.textContent = "Sin datos todavía.";
        contenedor.appendChild(p);
        return;
    }

    filas.forEach(function (f) {
        let fila = document.createElement("div");
        fila.className = "barra-fila";

        let etiqueta = document.createElement("span");
        etiqueta.className = "etiqueta";
        etiqueta.textContent = f.etiqueta;

        let pista = document.createElement("div");
        pista.className = "barra-pista";

        let relleno = document.createElement("div");
        relleno.className = "barra-relleno";
        relleno.style.width = (f.valor / maximo * 100) + "%";
        if (f.color) {
            relleno.style.background = f.color;
        }
        pista.appendChild(relleno);

        let valor = document.createElement("span");
        valor.className = "valor";
        valor.textContent = f.valor;

        fila.append(etiqueta, pista, valor);
        contenedor.appendChild(fila);
    });
}

function pintarGraficas(reportes) {
    // Por tipo
    let porTipo = contarPor(reportes, r => r.tipo || "Sin tipo");
    pintarBarras(
        "graficaTipo",
        Object.keys(porTipo).map(t => ({ etiqueta: t, valor: porTipo[t] }))
    );

    // Por prioridad
    let porPrioridad = contarPor(reportes, r => r.prioridad || "Sin prioridad");
    pintarBarras(
        "graficaPrioridad",
        ["Baja", "Media", "Urgente"].map(p => ({
            etiqueta: p,
            valor: porPrioridad[p] || 0,
            color: colorPrioridad(p)
        }))
    );

    // Por estado
    let porEstado = contarPor(reportes, r => r.estado || "Pendiente");
    pintarBarras(
        "graficaEstado",
        ESTADOS.map(e => ({ etiqueta: e, valor: porEstado[e] || 0 }))
    );
}

// ====== Zonas de mayor incidencia ======
// Se agrupan los reportes en cuadrículas de 0.01° (aprox. 1 km)
function calcularZonas(reportes) {
    let zonas = {};

    reportes.forEach(function (r) {
        if (typeof r.latitud !== "number" || typeof r.longitud !== "number") {
            return;
        }

        let clave = r.latitud.toFixed(2) + "," + r.longitud.toFixed(2);

        if (!zonas[clave]) {
            zonas[clave] = { cantidad: 0, sumaLat: 0, sumaLon: 0, referencia: r.ubicacion };
        }

        zonas[clave].cantidad++;
        zonas[clave].sumaLat += r.latitud;
        zonas[clave].sumaLon += r.longitud;
    });

    return Object.values(zonas)
        .map(z => ({
            cantidad: z.cantidad,
            lat: z.sumaLat / z.cantidad,
            lon: z.sumaLon / z.cantidad,
            referencia: z.referencia
        }))
        .sort((a, b) => b.cantidad - a.cantidad)
        .slice(0, 5);
}

function pintarMapa(reportes, zonas) {
    let mapa = crearMapa("mapaAnalista");
    let puntos = [];

    zonas.forEach(function (z) {
        L.circle([z.lat, z.lon], {
            radius: 600,
            color: "#f97316",
            fillColor: "#f97316",
            fillOpacity: 0.25
        }).addTo(mapa).bindPopup(z.cantidad + (z.cantidad === 1 ? " reporte" : " reportes") + " en esta zona");
    });

    reportes.forEach(function (r) {
        if (typeof r.latitud !== "number" || typeof r.longitud !== "number") {
            return;
        }

        let color = colorPrioridad(r.prioridad);

        let marcador = L.circleMarker([r.latitud, r.longitud], {
            radius: 7,
            color: color,
            fillColor: color,
            fillOpacity: 0.85
        }).addTo(mapa);

        let contenido = document.createElement("div");
        let titulo = document.createElement("strong");
        let ubicacion = document.createElement("p");
        let estado = document.createElement("p");

        titulo.textContent = r.tipo;
        ubicacion.textContent = r.ubicacion;
        estado.textContent = "Prioridad: " + (r.prioridad || "Sin prioridad") + " · " + (r.estado || "Pendiente");

        contenido.append(titulo, ubicacion, estado);
        marcador.bindPopup(contenido);

        puntos.push([r.latitud, r.longitud]);
    });

    if (puntos.length > 0) {
        mapa.fitBounds(puntos, { padding: [30, 30], maxZoom: 15 });
    }
}

function pintarZonas(zonas) {
    let lista = document.getElementById("listaZonas");
    let mensaje = document.getElementById("sinZonas");

    lista.innerHTML = "";

    zonas.forEach(function (z) {
        let li = document.createElement("li");
        li.textContent = z.cantidad + (z.cantidad === 1 ? " reporte" : " reportes") +
            " cerca de: " + z.referencia;
        lista.appendChild(li);
    });

    mensaje.textContent = zonas.length === 0 ? "Todavía no hay reportes con ubicación." : "";
}

// ====== Reporte ejecutivo ======
function pintarReporteEjecutivo(d, zonas) {
    document.getElementById("fechaReporte").textContent =
        "Generado el " + formatearFecha(Date.now()) + " por " + usuario.nombre;

    let contenedor = document.getElementById("resumenEjecutivo");
    contenedor.innerHTML = "";

    let lineas = [
        "Se han registrado " + d.total + " reportes ambientales: " +
            d.pendientes + " pendientes, " + d.proceso + " en proceso y " + d.atendidos + " atendidos (" + d.porcentaje + "% de atención).",
        "Hay " + d.urgentes + " reportes urgentes que todavía no han sido atendidos.",
        "Tiempo promedio de atención: " + formatearDuracion(d.tiempoPromedio) + "."
    ];

    if (zonas.length > 0) {
        lineas.push("La zona con mayor incidencia tiene " + zonas[0].cantidad +
            (zonas[0].cantidad === 1 ? " reporte" : " reportes") + ", cerca de: " + zonas[0].referencia + ".");
    }

    lineas.forEach(function (texto) {
        let p = document.createElement("p");
        p.textContent = texto;
        contenedor.appendChild(p);
    });
}

// ====== Exportar CSV ======
function csvCelda(valor) {
    let texto = (valor === undefined || valor === null) ? "" : String(valor);

    // Evita que Excel interprete texto como fórmula
    if (/^[=+\-@]/.test(texto)) {
        texto = "'" + texto;
    }

    return '"' + texto.replace(/"/g, '""') + '"';
}

function descargarCsv() {
    let reportes = obtenerReportes();

    let encabezados = [
        "ID", "Fecha", "Tipo", "Prioridad", "Estado", "Ubicación", "Descripción",
        "Ciudadano", "Asignado a", "Latitud", "Longitud", "Fecha de atención"
    ];

    let filas = reportes.map(r => [
        r.id,
        formatearFecha(r.id),
        r.tipo,
        r.prioridad || "",
        r.estado || "Pendiente",
        r.ubicacion,
        r.descripcion,
        nombreDeUsuario(r.correo),
        r.asignadoA ? nombreDeUsuario(r.asignadoA) : "",
        r.latitud,
        r.longitud,
        r.fechaAtencion ? formatearFecha(r.fechaAtencion) : ""
    ]);

    let contenido = [encabezados].concat(filas)
        .map(fila => fila.map(csvCelda).join(","))
        .join("\r\n");

    // \uFEFF para que Excel respete los acentos
    let blob = new Blob(["\uFEFF" + contenido], { type: "text/csv;charset=utf-8;" });
    let enlace = document.createElement("a");

    enlace.href = URL.createObjectURL(blob);
    enlace.download = "reportes-ecoreport.csv";
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(enlace.href);
}
let usuario = protegerPagina("personal");
let mapa = null;
let capaMarcadores = null;
let reporteActualId = null;

if (usuario) {
    iniciar();
}

function iniciar() {
    activarCerrarSesion();

    document.getElementById("saludo").textContent =
        "Hola, " + usuario.nombre + ". Aquí puedes revisar y dar seguimiento a los reportes que tienes a cargo.";

    mapa = crearMapa("mapaAmbiental");
    capaMarcadores = L.layerGroup().addTo(mapa);

    // Opciones de estado
    let filtro = document.getElementById("filtroEstado");
    ESTADOS.forEach(function (estado) {
        let o = document.createElement("option");
        o.value = estado;
        o.textContent = estado;
        filtro.appendChild(o);
    });

    llenarSelect(
        document.getElementById("estadoNuevo"),
        ESTADOS.map(e => ({ valor: e, texto: e })),
        "Pendiente"
    );

    filtro.addEventListener("change", pintarTodo);
    document.getElementById("btnGuardar").addEventListener("click", guardarAvance);
    document.getElementById("btnCerrarDetalle").addEventListener("click", cerrarDetalle);

    pintarTodo();
}

function pintarTodo() {
    let reportes = obtenerReportes();
    let mios = reportes.filter(r => r.asignadoA === usuario.correo);
    let libres = reportes.filter(r => !r.asignadoA);

    let contar = estado => mios.filter(r => (r.estado || "Pendiente") === estado).length;

    document.getElementById("statAsignados").textContent = mios.length;
    document.getElementById("statPendientes").textContent = contar("Pendiente");
    document.getElementById("statProceso").textContent = contar("En proceso");
    document.getElementById("statAtendidos").textContent = contar("Atendido");

    pintarMapa(mios);
    pintarAsignados(mios);
    pintarLibres(libres);
}

function pintarMapa(lista) {
    capaMarcadores.clearLayers();
    let puntos = [];

    lista.forEach(function (r) {
        if (typeof r.latitud !== "number" || typeof r.longitud !== "number") {
            return;
        }

        let color = colorPrioridad(r.prioridad);

        let marcador = L.circleMarker([r.latitud, r.longitud], {
            radius: 9,
            color: color,
            fillColor: color,
            fillOpacity: 0.8
        }).addTo(capaMarcadores);

        let contenido = document.createElement("div");
        let titulo = document.createElement("strong");
        let ubicacion = document.createElement("p");
        let estado = document.createElement("p");

        titulo.textContent = r.tipo;
        ubicacion.textContent = r.ubicacion;
        estado.textContent = "Estado: " + (r.estado || "Pendiente");

        contenido.append(titulo, ubicacion, estado);
        marcador.bindPopup(contenido);

        puntos.push([r.latitud, r.longitud]);
    });

    if (puntos.length > 0) {
        mapa.fitBounds(puntos, { padding: [30, 30], maxZoom: 15 });
    }
}

function pintarAsignados(mios) {
    let filtro = document.getElementById("filtroEstado").value;
    let cuerpo = document.getElementById("tablaAsignados");
    let mensaje = document.getElementById("sinAsignados");

    cuerpo.innerHTML = "";

    let visibles = mios.filter(r => !filtro || (r.estado || "Pendiente") === filtro);

    visibles.forEach(function (r) {
        let fila = document.createElement("tr");

        fila.appendChild(celda(r.id));
        fila.appendChild(celda(r.tipo));
        fila.appendChild(celdaConElemento(badgePrioridad(r.prioridad)));
        fila.appendChild(celda(r.ubicacion));
        fila.appendChild(celdaConElemento(badgeEstado(r.estado)));
        fila.appendChild(celdaConElemento(
            crearBoton("Gestionar", "btn btn-sm", function () {
                abrirDetalle(r.id);
            })
        ));

        cuerpo.appendChild(fila);
    });

    if (mios.length === 0) {
        mensaje.textContent = "Todavía no tienes reportes asignados. Puedes tomar uno de la lista de abajo.";
    } else if (visibles.length === 0) {
        mensaje.textContent = "No hay reportes con ese estado.";
    } else {
        mensaje.textContent = "";
    }
}

function pintarLibres(libres) {
    let cuerpo = document.getElementById("tablaLibres");
    let mensaje = document.getElementById("sinLibres");

    cuerpo.innerHTML = "";

    libres.forEach(function (r) {
        let fila = document.createElement("tr");

        fila.appendChild(celda(r.id));
        fila.appendChild(celda(r.tipo));
        fila.appendChild(celdaConElemento(badgePrioridad(r.prioridad)));
        fila.appendChild(celda(r.ubicacion));
        fila.appendChild(celdaConElemento(
            crearBoton("Tomar reporte", "btn btn-sm secondary", function () {
                tomarReporte(r.id);
            })
        ));

        cuerpo.appendChild(fila);
    });

    mensaje.textContent = libres.length === 0 ? "No hay reportes sin asignar." : "";
}

function tomarReporte(id) {
    let reportes = obtenerReportes();
    let reporte = reportes.find(r => r.id === id);

    if (!reporte) return;

    reporte.asignadoA = usuario.correo;

    if (!reporte.acciones) {
        reporte.acciones = [];
    }

    reporte.acciones.push({
        fecha: Date.now(),
        autor: usuario.nombre,
        estado: reporte.estado || "Pendiente",
        texto: "Reporte tomado por " + usuario.nombre
    });

    guardarReportes(reportes);
    pintarTodo();
}

function abrirDetalle(id) {
    let reporte = obtenerReportes().find(r => r.id === id);

    if (!reporte) return;

    reporteActualId = id;

    document.getElementById("detalleTitulo").textContent = "Reporte #" + reporte.id;
    document.getElementById("dTipo").textContent = reporte.tipo;
    document.getElementById("dPrioridad").textContent = reporte.prioridad || "Sin prioridad";
    document.getElementById("dUbicacion").textContent = reporte.ubicacion;
    document.getElementById("dCiudadano").textContent = nombreDeUsuario(reporte.correo);
    document.getElementById("dFecha").textContent = formatearFecha(reporte.id);
    document.getElementById("dDescripcion").textContent = reporte.descripcion;

    pintarEvidencia(reporte.evidencia);

    document.getElementById("estadoNuevo").value = reporte.estado || "Pendiente";
    document.getElementById("accionTexto").value = "";

    pintarHistorial(reporte);

    let detalle = document.getElementById("detalle");
    detalle.hidden = false;
    detalle.scrollIntoView({ behavior: "smooth" });
}

function pintarEvidencia(evidencia) {
    let contenedor = document.getElementById("dEvidencia");
    contenedor.innerHTML = "";

    if (evidencia && evidencia.startsWith("data:image")) {
        let img = document.createElement("img");
        img.src = evidencia;
        img.alt = "Evidencia del reporte";
        img.className = "evidencia-img";
        contenedor.appendChild(img);
    } else if (evidencia) {
        let p = document.createElement("p");
        p.textContent = "Archivo adjunto: " + evidencia + " (reporte anterior: solo se guardó el nombre del archivo).";
        contenedor.appendChild(p);
    } else {
        let p = document.createElement("p");
        p.textContent = "El ciudadano no adjuntó evidencia.";
        contenedor.appendChild(p);
    }
}

function pintarHistorial(reporte) {
    let lista = document.getElementById("dHistorial");
    lista.innerHTML = "";

    let acciones = reporte.acciones || [];

    if (acciones.length === 0) {
        let li = document.createElement("li");
        li.textContent = "Aún no hay acciones registradas.";
        lista.appendChild(li);
        return;
    }

    acciones.slice().reverse().forEach(function (a) {
        let li = document.createElement("li");
        let texto = document.createElement("span");
        let pie = document.createElement("small");

        texto.textContent = a.texto;
        pie.textContent = formatearFecha(a.fecha) + " · " + a.autor + " · " + a.estado;

        li.append(texto, pie);
        lista.appendChild(li);
    });
}

function guardarAvance() {
    if (reporteActualId === null) return;

    let reportes = obtenerReportes();
    let reporte = reportes.find(r => r.id === reporteActualId);

    if (!reporte) return;

    let nuevoEstado = document.getElementById("estadoNuevo").value;
    let texto = document.getElementById("accionTexto").value.trim();

    aplicarEstado(reporte, nuevoEstado, usuario.nombre, texto);

    guardarReportes(reportes);

    document.getElementById("accionTexto").value = "";
    pintarHistorial(reporte);
    pintarTodo();

    alert("Avance guardado correctamente");
}

function cerrarDetalle() {
    reporteActualId = null;
    document.getElementById("detalle").hidden = true;
}
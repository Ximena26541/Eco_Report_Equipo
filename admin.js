let usuario = protegerPagina("admin");

if (usuario) {
    iniciar();
}

function iniciar() {
    activarCerrarSesion();

    document.getElementById("saludo").textContent =
        "Hola, " + usuario.nombre + ". Desde aquí administras usuarios, categorías y reportes.";

    // Roles disponibles al crear usuarios
    llenarSelect(
        document.getElementById("uRol"),
        Object.keys(NOMBRES_ROL).map(r => ({ valor: r, texto: NOMBRES_ROL[r] })),
        "personal"
    );

    // Estados en el filtro
    let filtro = document.getElementById("filtroEstado");
    ESTADOS.forEach(function (estado) {
        let o = document.createElement("option");
        o.value = estado;
        o.textContent = estado;
        filtro.appendChild(o);
    });

    filtro.addEventListener("change", pintarReportes);
    document.getElementById("formUsuario").addEventListener("submit", crearUsuario);
    document.getElementById("formCategoria").addEventListener("submit", agregarCategoria);

    pintarTodo();
}

function pintarTodo() {
    pintarResumen();
    pintarUsuarios();
    pintarCategorias();
    pintarReportes();
}

// ====== Resumen ======
function pintarResumen() {
    let reportes = obtenerReportes();
    let contar = estado => reportes.filter(r => (r.estado || "Pendiente") === estado).length;

    document.getElementById("statReportes").textContent = reportes.length;
    document.getElementById("statPendientes").textContent = contar("Pendiente");
    document.getElementById("statProceso").textContent = contar("En proceso");
    document.getElementById("statAtendidos").textContent = contar("Atendido");
    document.getElementById("statUsuarios").textContent =
        obtenerUsuarios().filter(u => u.activo !== false).length;
}

// ====== Usuarios ======
function crearUsuario(e) {
    e.preventDefault();

    let nombre = document.getElementById("uNombre").value.trim();
    let correo = document.getElementById("uCorreo").value.trim().toLowerCase();
    let password = document.getElementById("uPassword").value;
    let rol = document.getElementById("uRol").value;

    let usuarios = obtenerUsuarios();

    if (password.length < 6) {
        alert("La contraseña debe tener al menos 6 caracteres");
        return;
    }

    if (usuarios.find(u => u.correo === correo)) {
        alert("Este correo ya está registrado");
        return;
    }

    usuarios.push({
        nombre: nombre,
        correo: correo,
        password: password,
        rol: rol,
        activo: true
    });

    guardarUsuarios(usuarios);
    document.getElementById("formUsuario").reset();
    document.getElementById("uRol").value = "personal";

    pintarTodo();
    alert("Usuario creado correctamente");
}

function pintarUsuarios() {
    let cuerpo = document.getElementById("tablaUsuarios");
    cuerpo.innerHTML = "";

    obtenerUsuarios().forEach(function (u) {
        let esYo = u.correo === usuario.correo;
        let fila = document.createElement("tr");

        fila.appendChild(celda(u.nombre));
        fila.appendChild(celda(u.correo));

        // Cambiar rol
        let selectRol = document.createElement("select");
        llenarSelect(
            selectRol,
            Object.keys(NOMBRES_ROL).map(r => ({ valor: r, texto: NOMBRES_ROL[r] })),
            u.rol
        );
        selectRol.disabled = esYo;
        selectRol.addEventListener("change", function () {
            cambiarRol(u.correo, selectRol.value);
        });
        fila.appendChild(celdaConElemento(selectRol));

        // Estado de la cuenta
        let activo = u.activo !== false;
        fila.appendChild(celdaConElemento(
            crearBadge(activo ? "Activo" : "Desactivado", activo ? "b-verde" : "b-gris")
        ));

        // Activar / desactivar
        let boton = crearBoton(
            activo ? "Desactivar" : "Activar",
            activo ? "btn btn-sm peligro" : "btn btn-sm",
            function () {
                alternarActivo(u.correo);
            }
        );
        boton.disabled = esYo;
        fila.appendChild(celdaConElemento(boton));

        cuerpo.appendChild(fila);
    });
}

function cambiarRol(correo, nuevoRol) {
    let usuarios = obtenerUsuarios();
    let u = usuarios.find(x => x.correo === correo);

    if (!u) return;

    u.rol = nuevoRol;
    guardarUsuarios(usuarios);
    pintarReportes(); // por si cambia la lista de personal asignable
}

function alternarActivo(correo) {
    let usuarios = obtenerUsuarios();
    let u = usuarios.find(x => x.correo === correo);

    if (!u) return;

    u.activo = u.activo === false;
    guardarUsuarios(usuarios);
    pintarTodo();
}

// ====== Categorías ======
function agregarCategoria(e) {
    e.preventDefault();

    let nombre = document.getElementById("cNombre").value.trim();
    let categorias = obtenerCategorias();

    if (nombre === "") return;

    if (categorias.some(c => c.toLowerCase() === nombre.toLowerCase())) {
        alert("Esa categoría ya existe");
        return;
    }

    categorias.push(nombre);
    guardarCategorias(categorias);

    document.getElementById("formCategoria").reset();
    pintarCategorias();
}

function pintarCategorias() {
    let lista = document.getElementById("listaCategorias");
    lista.innerHTML = "";

    obtenerCategorias().forEach(function (nombre) {
        let li = document.createElement("li");
        let texto = document.createElement("span");

        texto.textContent = nombre;

        li.appendChild(texto);
        li.appendChild(crearBoton("Eliminar", "btn btn-sm peligro", function () {
            eliminarCategoria(nombre);
        }));

        lista.appendChild(li);
    });
}

function eliminarCategoria(nombre) {
    if (!confirm("¿Eliminar la categoría \"" + nombre + "\"? Los reportes que ya la usan no se modifican.")) {
        return;
    }

    guardarCategorias(obtenerCategorias().filter(c => c !== nombre));
    pintarCategorias();
}

// ====== Reportes ======
function pintarReportes() {
    let filtro = document.getElementById("filtroEstado").value;
    let cuerpo = document.getElementById("tablaReportes");
    let mensaje = document.getElementById("sinReportes");

    cuerpo.innerHTML = "";

    let reportes = obtenerReportes();
    let visibles = reportes.filter(r => !filtro || (r.estado || "Pendiente") === filtro);

    let personal = obtenerUsuarios().filter(u => u.rol === "personal" && u.activo !== false);

    visibles.forEach(function (r) {
        let fila = document.createElement("tr");

        fila.appendChild(celda(r.id));
        fila.appendChild(celda(r.tipo));
        fila.appendChild(celdaConElemento(badgePrioridad(r.prioridad)));
        fila.appendChild(celda(nombreDeUsuario(r.correo)));

        // Control de estado
        let selectEstado = document.createElement("select");
        llenarSelect(
            selectEstado,
            ESTADOS.map(e => ({ valor: e, texto: e })),
            r.estado || "Pendiente"
        );
        selectEstado.addEventListener("change", function () {
            cambiarEstado(r.id, selectEstado.value);
        });
        fila.appendChild(celdaConElemento(selectEstado));

        // Asignar a personal de atención
        let opciones = [{ valor: "", texto: "Sin asignar" }];
        personal.forEach(p => opciones.push({ valor: p.correo, texto: p.nombre }));

        // Si el reporte está asignado a alguien que ya no está activo, lo mostramos igual
        if (r.asignadoA && !personal.find(p => p.correo === r.asignadoA)) {
            opciones.push({ valor: r.asignadoA, texto: nombreDeUsuario(r.asignadoA) });
        }

        let selectAsignado = document.createElement("select");
        llenarSelect(selectAsignado, opciones, r.asignadoA || "");
        selectAsignado.addEventListener("change", function () {
            asignarReporte(r.id, selectAsignado.value);
        });
        fila.appendChild(celdaConElemento(selectAsignado));

        fila.appendChild(celdaConElemento(
            crearBoton("Eliminar", "btn btn-sm peligro", function () {
                eliminarReporte(r.id);
            })
        ));

        cuerpo.appendChild(fila);
    });

    if (reportes.length === 0) {
        mensaje.textContent = "Todavía no hay reportes registrados.";
    } else if (visibles.length === 0) {
        mensaje.textContent = "No hay reportes con ese estado.";
    } else {
        mensaje.textContent = "";
    }
}

function cambiarEstado(id, nuevoEstado) {
    let reportes = obtenerReportes();
    let reporte = reportes.find(r => r.id === id);

    if (!reporte) return;

    aplicarEstado(reporte, nuevoEstado, usuario.nombre, "");
    guardarReportes(reportes);
    pintarResumen();
}

function asignarReporte(id, correo) {
    let reportes = obtenerReportes();
    let reporte = reportes.find(r => r.id === id);

    if (!reporte) return;

    reporte.asignadoA = correo;

    if (!reporte.acciones) {
        reporte.acciones = [];
    }

    reporte.acciones.push({
        fecha: Date.now(),
        autor: usuario.nombre,
        estado: reporte.estado || "Pendiente",
        texto: correo ? "Reporte asignado a " + nombreDeUsuario(correo) : "Se quitó la asignación del reporte"
    });

    guardarReportes(reportes);
}

function eliminarReporte(id) {
    if (!confirm("¿Eliminar este reporte? Esta acción no se puede deshacer.")) {
        return;
    }

    guardarReportes(obtenerReportes().filter(r => r.id !== id));
    pintarResumen();
    pintarReportes();
}
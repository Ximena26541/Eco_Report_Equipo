document.getElementById("registroForm").addEventListener("submit", function(e) {
    e.preventDefault();

    let nombre = document.getElementById("nombre").value.trim();
    let correo = document.getElementById("correo").value.trim().toLowerCase();
    let password = document.getElementById("password").value;
    let confirmar = document.getElementById("confirmar").value;

    let usuarios = JSON.parse(localStorage.getItem("usuarios")) || [];

    if (password.length < 6) {
        alert("La contraseña debe tener al menos 6 caracteres");
        return;
    }

    if (password !== confirmar) {
        alert("Las contraseñas no coinciden");
        return;
    }

    let existe = usuarios.find(usuario => usuario.correo === correo);

    if (existe) {
        alert("Este correo ya está registrado");
        return;
    }

    let nuevoUsuario = {
        nombre: nombre,
        correo: correo,
        password: password,
        rol: "ciudadano"
    };

    usuarios.push(nuevoUsuario);
    localStorage.setItem("usuarios", JSON.stringify(usuarios));

    alert("Cuenta creada correctamente");
    window.location.href = "login.html";
});
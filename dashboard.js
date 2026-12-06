
let usuario = protegerPagina("ciudadano");

if (usuario) {

    document.getElementById("bienvenida").textContent =
        "Hola, " + usuario.nombre + ". Ya puedes utilizar tu cuenta.";

}

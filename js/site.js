// Abre o diálogo de contato. Sem JavaScript, o link leva à seção #contato.
const dialogo = document.querySelector("#dialogo-contato");

document.querySelectorAll("[data-abrir-contato]").forEach((gatilho) => {
  gatilho.addEventListener("click", (evento) => {
    evento.preventDefault();
    dialogo.showModal();
  });
});

// Clique fora da caixa fecha o diálogo.
dialogo.addEventListener("click", (evento) => {
  if (evento.target === dialogo) dialogo.close();
});

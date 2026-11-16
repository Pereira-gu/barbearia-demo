// Agendamento simulado: todos os dados são fictícios e nada sai do navegador.
// Na versão real para um cliente, confirmar() enviaria o pedido a um backend.

const WHATSAPP =
  "https://wa.me/5511915072940?text=Ol%C3%A1!%20Vi%20o%20agendamento%20de%20demonstra%C3%A7%C3%A3o%20e%20quero%20um%20para%20a%20minha%20barbearia.";

const INTERVALO = 30;
const TOTAL_PASSOS = 5;
const PASSO_CONCLUIDO = 6;

const areaAgenda = document.querySelector("#agenda");
const areaPasso = document.querySelector("#passo");
const areaResumo = document.querySelector("#resumo");

let estado = criarEstadoInicial();

function criarEstadoInicial() {
  // Quem clicou em um serviço da página inicial já começa no passo do barbeiro.
  // "degrade" é o link antigo, de quando Corte e Degradê eram dois serviços.
  const parametro = new URLSearchParams(location.search).get("servico");
  const idServico = parametro === "degrade" ? "corte" : parametro;
  const servico = SERVICOS.some((item) => item.id === idServico) ? idServico : null;
  return { passo: servico ? 2 : 1, servico, barbeiro: null, dia: null, hora: null, indice: 0 };
}

/* Funções de apoio */
const buscarServico = () => SERVICOS.find((item) => item.id === estado.servico);
const buscarBarbeiro = () => BARBEIROS.find((item) => item.id === estado.barbeiro);
// Marca cerca de 30% dos horários como ocupados. O resultado é sempre o mesmo
// para a mesma combinação, para a agenda não mudar a cada clique em "Voltar".
function estaOcupado(dia, minutos) {
  const texto = `${estado.barbeiro}-${dia}-${minutos}`;
  let soma = 0;
  for (const letra of texto) soma = (soma * 31 + letra.charCodeAt(0)) % 1009;
  return soma % 10 < 3;
}

function listarHorarios(dia) {
  const data = paraData(dia);
  const fechamento = FECHAMENTO[data.getDay()];
  if (!fechamento) return [];

  const agora = new Date();
  const eHoje = dia === paraChave(agora);
  const limiteHoje = agora.getHours() * 60 + agora.getMinutes() + 30;
  const { minutos: duracao } = buscarServico();
  const horarios = [];

  for (let inicio = ABERTURA; inicio + duracao <= fechamento; inicio += INTERVALO) {
    if (eHoje && inicio <= limiteHoje) continue;
    horarios.push({ inicio, ocupado: estaOcupado(dia, inicio) });
  }
  return horarios;
}

function listarDias() {
  const hoje = new Date();
  const dias = [];
  for (let i = 0; i < 21 && dias.length < 6; i++) {
    const chave = paraChave(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + i));
    if (listarHorarios(chave).some((horario) => !horario.ocupado)) dias.push(chave);
  }
  return dias;
}

/* Conteúdo de cada passo */
function desenharOpcoes(opcoes) {
  return `<ul class="opcoes">${opcoes
    .map(
      (opcao) => `<li><button class="opcao" type="button" data-acao="${opcao.acao}" data-valor="${opcao.valor}">
        <span class="opcao__nome">${opcao.nome}</span>
        ${opcao.direita ? `<span class="opcao__valor">${opcao.direita}</span>` : ""}
        <span class="opcao__info">${opcao.info}</span>
      </button></li>`
    )
    .join("")}</ul>`;
}

function desenharGrupoHoras(titulo, horarios) {
  if (!horarios.length) return "";
  const botoes = horarios
    .map(({ inicio, ocupado }) =>
      ocupado
        ? `<button class="hora" type="button" disabled>${formatarHora(inicio)}<span class="visivel-leitor"> ocupado</span></button>`
        : `<button class="hora" type="button" data-acao="hora" data-valor="${inicio}">${formatarHora(inicio)}</button>`
    )
    .join("");
  return `<section class="grupo-horas"><h2 class="grupo-horas__titulo">${titulo}</h2><div class="horas">${botoes}</div></section>`;
}

const PASSOS = {
  1: () => ({
    titulo: "Qual serviço você quer?",
    selo: "Preços fictícios",
    corpo: desenharOpcoes(
      SERVICOS.map((item) => ({
        acao: "servico", valor: item.id, nome: item.nome, direita: `R$ ${item.preco}`, info: item.info,
      }))
    ),
  }),

  2: () => ({
    titulo: "Quem vai te atender?",
    selo: "Nomes fictícios",
    corpo: desenharOpcoes(
      BARBEIROS.map((item) => ({ acao: "barbeiro", valor: item.id, nome: item.nome, info: item.info }))
    ),
  }),

  3: () => {
    const dias = listarDias();
    return {
      titulo: "Que dia fica bom?",
      selo: "Agenda simulada",
      corpo: dias.length
        ? desenharOpcoes(
            dias.map((dia) => {
              const { titulo, diaMes } = descreverDia(dia);
              return { acao: "dia", valor: dia, nome: titulo, info: diaMes };
            })
          )
        : `<p class="sem-opcoes">Nenhum dia livre nas próximas semanas. Volte e escolha outro barbeiro.</p>`,
    };
  },

  4: () => {
    const horarios = listarHorarios(estado.dia);
    const livres = horarios.some((horario) => !horario.ocupado);
    const entre = (de, ate) => horarios.filter(({ inicio }) => inicio >= de && inicio < ate);
    return {
      titulo: "Qual horário?",
      selo: "Agenda simulada",
      corpo: livres
        ? desenharGrupoHoras("Manhã", entre(0, 12 * 60)) +
          desenharGrupoHoras("Tarde", entre(12 * 60, 18 * 60)) +
          desenharGrupoHoras("Noite", entre(18 * 60, 24 * 60)) +
          `<p class="legenda-horas">Horários riscados estão ocupados.</p>`
        : `<p class="sem-opcoes">Não há mais horários livres neste dia. Volte e escolha outro dia.</p>`,
    };
  },

  5: () => {
    const servico = buscarServico();
    const dia = descreverDia(estado.dia).completo;
    return {
      titulo: "Está tudo certo?",
      selo: "Simulação",
      corpo: `<dl class="ficha">
          <div class="ficha__linha"><dt>Serviço</dt><dd>${servico.nome}</dd></div>
          <div class="ficha__linha"><dt>Barbeiro</dt><dd>${buscarBarbeiro().nome}</dd></div>
          <div class="ficha__linha"><dt>Dia</dt><dd>${dia}</dd></div>
          <div class="ficha__linha"><dt>Horário</dt><dd>${formatarHora(estado.hora)}</dd></div>
          <div class="ficha__linha"><dt>Valor fictício</dt><dd>R$ ${servico.preco}</dd></div>
        </dl>
        <p class="nota">Nada será enviado ou cobrado. Esta é uma demonstração.</p>
        <button class="botao botao--verde confirmar" type="button" data-acao="confirmar">Confirmar agendamento</button>`,
    };
  },
};

function desenharConcluido() {
  const servico = buscarServico();
  const barbeiro = estado.barbeiro === "sem" ? "o primeiro barbeiro livre" : buscarBarbeiro().nome;
  areaPasso.innerHTML = `
    <span class="selo">Simulação</span>
    <h1 class="passo__titulo" tabindex="-1">Horário marcado</h1>
    <div class="bilhete">
      <p class="bilhete__quando">${descreverDia(estado.dia).completo}, às ${formatarHora(estado.hora)}</p>
      <p class="bilhete__detalhe">${servico.nome} com ${barbeiro}. Valor fictício: R$ ${servico.preco}.</p>
    </div>
    <section class="aviso" aria-labelledby="titulo-aviso">
      <h2 class="aviso__titulo" id="titulo-aviso">Nenhum horário foi marcado de verdade.</h2>
      <p class="aviso__texto">Esta barbearia é fictícia. Quer um agendamento assim para os seus clientes?</p>
      <a class="botao botao--tinta" href="${WHATSAPP}">Chamar no WhatsApp</a>
      <div class="aviso__plano">
        <span class="selo selo--tinta">Plano adicional</span>
        <p>No site de verdade, os agendamentos podem virar números no Painel do barbeiro. Esse painel não faz parte do site básico e é contratado à parte.</p>
        <a class="contato__link" href="painel.html">Ver seu agendamento no painel</a>
      </div>
    </section>
    <div class="agenda__links">
      <a class="contato__link" href="agendar.html">Fazer outro agendamento</a>
      <a class="contato__link" href="index.html">Voltar à página inicial</a>
    </div>`;
  document.title = "Horário marcado (simulação) | Fio Reto";
}

function desenharResumo() {
  const servico = buscarServico();
  const barbeiro = buscarBarbeiro();
  const dia = estado.dia ? descreverDia(estado.dia).completo : null;
  const hora = estado.hora !== null ? formatarHora(estado.hora) : null;

  const linhas = [
    ["Serviço", servico ? `${servico.nome}, R$ ${servico.preco}` : null],
    ["Barbeiro", barbeiro ? barbeiro.nome : null],
    ["Dia", dia],
    ["Horário", hora],
  ];

  areaResumo.innerHTML = `<h2 class="resumo__titulo">Seu agendamento</h2><dl class="resumo__lista">${linhas
    .map(
      ([rotulo, valor]) =>
        `<div class="resumo__item ${valor ? "" : "resumo__item--vazio"}"><dt>${rotulo}</dt><dd>${valor || "A escolher"}</dd></div>`
    )
    .join("")}</dl>`;
}

function desenhar({ focar = true } = {}) {
  const semResumo = estado.passo > 4;
  areaResumo.hidden = semResumo;
  areaAgenda.classList.toggle("agenda--sem-resumo", semResumo);
  if (!semResumo) desenharResumo();

  if (estado.passo === PASSO_CONCLUIDO) {
    desenharConcluido();
  } else {
    const { titulo, selo, corpo } = PASSOS[estado.passo]();
    const botaoVoltar =
      estado.passo === 1
        ? `<a class="voltar" href="index.html">Voltar</a>`
        : `<button class="voltar" type="button" data-acao="voltar">Voltar</button>`;

    areaPasso.innerHTML = `
      <div class="agenda__barra">${botaoVoltar}<span>Passo ${estado.passo} de ${TOTAL_PASSOS}</span></div>
      <div class="progresso" aria-hidden="true"><div class="progresso__fio" style="width:${(estado.passo / TOTAL_PASSOS) * 100}%"></div></div>
      <h1 class="passo__titulo" tabindex="-1">${titulo}</h1>
      <span class="selo passo__selo">${selo}</span>
      ${corpo}`;
    document.title = `${titulo} | Fio Reto, demonstração`;
  }

  if (focar) {
    // Leva o leitor de tela e o teclado para o início da nova etapa.
    window.scrollTo({ top: 0, behavior: "instant" });
    areaPasso.querySelector("h1").focus({ preventScroll: true });
  }
}

/* Navegação: cada etapa entra no histórico, então o botão Voltar do celular funciona */
function avancar(mudancas) {
  estado = { ...estado, ...mudancas, passo: estado.passo + 1, indice: estado.indice + 1 };
  history.pushState(estado, "");
  desenhar();
}

function voltar() {
  if (estado.indice > 0) {
    history.back();
    return;
  }
  // Entrou direto em um passo adiantado, então não há histórico interno para desfazer.
  estado = { ...estado, passo: estado.passo - 1 };
  history.replaceState(estado, "");
  desenhar();
}

function confirmar(botao) {
  botao.disabled = true;
  botao.textContent = "Confirmando...";
  setTimeout(() => {
    if (estado.passo !== 5) return; // A pessoa voltou antes de terminar.
    estado = { ...estado, passo: PASSO_CONCLUIDO };
    salvarAgendamentoSimulado(estado);
    history.replaceState(estado, "");
    desenhar();
  }, 600);
}

areaPasso.addEventListener("click", (evento) => {
  const alvo = evento.target.closest("[data-acao]");
  if (!alvo) return;

  const { acao, valor } = alvo.dataset;
  if (acao === "servico") avancar({ servico: valor });
  if (acao === "barbeiro") avancar({ barbeiro: valor });
  if (acao === "dia") avancar({ dia: valor });
  if (acao === "hora") avancar({ hora: Number(valor) });
  if (acao === "voltar") voltar();
  if (acao === "confirmar") confirmar(alvo);
});

window.addEventListener("popstate", (evento) => {
  if (!evento.state) return;
  estado = evento.state;
  desenhar();
});

history.replaceState(estado, "");
desenhar({ focar: false });

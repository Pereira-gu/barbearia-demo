// Painel do barbeiro (plano adicional): todos os números são fictícios.
// Os agendamentos são gerados uma única vez e todos os blocos leem a mesma lista,
// por isso os números sempre batem entre si. Na versão real, essa lista viria do banco de dados.

const DIAS_PERIODO = 28;
const DIAS_HISTORICO = 56;
const SEMANAS = 8;
const DIAS_ABERTOS = [2, 3, 4, 5, 6];
const ULTIMA_HORA = 19;
const NOMES_DIA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const SIGLAS_DIA = { 2: "Ter", 3: "Qua", 4: "Qui", 5: "Sex", 6: "Sáb" };

// Pesos que dão forma aos dados: sábado e fim de tarde enchem mais.
const PESO_DIA = { 2: 0.6, 3: 0.62, 4: 0.68, 5: 0.85, 6: 1.15 };
const PESO_HORA = { 9: 0.55, 10: 0.8, 11: 0.9, 12: 0.6, 13: 0.5, 14: 0.55, 15: 0.65, 16: 0.75, 17: 0.9, 18: 1, 19: 0.85 };
const PESO_BARBEIRO = { caio: 1, teo: 0.85, rafael: 0.92 };
const PESO_SERVICO = { corte: 38, degrade: 26, barba: 12, combo: 18, sobrancelha: 6 };

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const numero = new Intl.NumberFormat("pt-BR");
const agora = new Date();
const hoje = paraChave(agora);

/* Geração dos dados fictícios */

// Transforma um texto em um número entre 0 e 1. O mesmo texto sempre dá o mesmo número,
// então um dia já gerado não muda quando a página é recarregada.
function sortear(texto) {
  let valor = 2166136261;
  for (const letra of texto) {
    valor ^= letra.charCodeAt(0);
    valor = Math.imul(valor, 16777619);
  }
  valor = Math.imul(valor ^ (valor >>> 15), 2246822507);
  valor = Math.imul(valor ^ (valor >>> 13), 3266489909);
  return ((valor ^ (valor >>> 16)) >>> 0) / 4294967296;
}

function escolherServico(sorteio) {
  const total = SERVICOS.reduce((soma, item) => soma + PESO_SERVICO[item.id], 0);
  let acumulado = 0;
  for (const item of SERVICOS) {
    acumulado += PESO_SERVICO[item.id] / total;
    if (sorteio < acumulado) return item;
  }
  return SERVICOS[0];
}

function gerarAgendamentos(primeiroDia, ultimoDia, chanceDoDia) {
  const lista = [];
  const equipe = BARBEIROS.filter((item) => item.id !== "sem");

  for (let deslocamento = primeiroDia; deslocamento <= ultimoDia; deslocamento++) {
    const data = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + deslocamento);
    const diaSemana = data.getDay();
    const fechamento = FECHAMENTO[diaSemana];
    if (!fechamento) continue;

    const dia = paraChave(data);
    for (const barbeiro of equipe) {
      for (let hora = ABERTURA / 60; hora * 60 + 60 <= fechamento; hora++) {
        const semente = `${dia}-${barbeiro.id}-${hora}`;
        const chance =
          PESO_DIA[diaSemana] * PESO_HORA[hora] * PESO_BARBEIRO[barbeiro.id] * chanceDoDia(deslocamento);
        if (sortear(`${semente}-agenda`) < chance) {
          lista.push({
            deslocamento, dia, diaSemana, hora, barbeiro: barbeiro.id,
            servico: escolherServico(sortear(`${semente}-servico`)),
          });
        }
      }
    }
  }
  return lista;
}

// O passado cresce devagar, para o painel ter uma tendência; o futuro ainda está enchendo.
const historico = gerarAgendamentos(-DIAS_HISTORICO, -1, (dia) => 0.95 * (1 - 0.02 * Math.floor((-dia - 1) / 7)));
const futuros = gerarAgendamentos(0, 6, (dia) => 0.9 - dia * 0.08).filter(
  (item) => item.deslocamento > 0 || item.hora * 60 > agora.getHours() * 60 + agora.getMinutes()
);

function lerSeuAgendamento() {
  const salvo = lerAgendamentoSimulado();
  if (!salvo || salvo.dia < hoje) return null;
  if (salvo.dia === hoje && salvo.hora <= agora.getHours() * 60 + agora.getMinutes()) return null;
  return salvo;
}
const seuAgendamento = lerSeuAgendamento();

/* Funções de apoio */

// Cria elementos sem usar innerHTML: tudo entra como texto, nunca como código.
function el(tag, atributos = {}, ...filhos) {
  const no = document.createElement(tag);
  for (const [chave, valor] of Object.entries(atributos)) {
    if (chave === "classe") no.className = valor;
    else if (chave === "dica") {
      no.dataset.dicaValor = valor[0];
      no.dataset.dicaRotulo = valor[1];
    } else no.setAttribute(chave, valor);
  }
  no.append(...filhos.filter((filho) => filho !== null && filho !== undefined));
  return no;
}

function somar(lista) {
  return lista.reduce((soma, item) => soma + item.servico.preco, 0);
}

function variacao(atual, anterior) {
  if (!anterior) return "sem comparação";
  const percentual = Math.round(((atual - anterior) / anterior) * 100);
  if (percentual === 0) return "0%";
  return `${percentual > 0 ? "+" : "−"}${Math.abs(percentual)}%`;
}

function descreverSemana(deslocamentoInicial) {
  const data = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + deslocamentoInicial);
  return `${doisDigitos(data.getDate())}/${doisDigitos(data.getMonth() + 1)}`;
}

function criarTabela(cabecalho, linhas) {
  return el(
    "table", {},
    el("thead", {}, el("tr", {}, ...cabecalho.map((texto) => el("th", { scope: "col" }, texto)))),
    el("tbody", {}, ...linhas.map((linha) => el("tr", {}, ...linha.map((celula) => el("td", {}, String(celula))))))
  );
}

// Só um item de cada gráfico entra na ordem do Tab. As setas percorrem os demais.
function ativarSetas(marcas, colunas) {
  marcas.forEach((marca, indice) => {
    marca.tabIndex = indice === 0 ? 0 : -1;
    marca.addEventListener("keydown", (evento) => {
      const passos = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: colunas, ArrowUp: -colunas };
      if (!(evento.key in passos)) return;
      evento.preventDefault();
      const proxima = marcas[indice + passos[evento.key]];
      if (!proxima) return;
      marca.tabIndex = -1;
      proxima.tabIndex = 0;
      proxima.focus();
    });
  });
}

/* Desenho de cada bloco */

function desenharIndicadores(atual, anterior, proximosTotal, incluiSeu) {
  const receita = somar(atual);
  const receitaAnterior = somar(anterior);
  const ticket = atual.length ? receita / atual.length : 0;
  const ticketAnterior = anterior.length ? receitaAnterior / anterior.length : 0;

  const criar = (rotulo, valor, detalhe, classe = "") =>
    el("div", { classe: `kpi ${classe}` },
      el("div", { classe: "kpi__rotulo" }, rotulo),
      el("div", { classe: "kpi__valor" }, valor),
      el("div", { classe: "kpi__detalhe" }, detalhe));

  document.querySelector("#indicadores").replaceChildren(
    criar("Faturamento estimado", moeda.format(receita), `${variacao(receita, receitaAnterior)} em relação às 4 semanas anteriores`, "kpi--destaque"),
    criar("Agendamentos", numero.format(atual.length), variacao(atual.length, anterior.length)),
    criar("Ticket médio", moeda.format(ticket), variacao(ticket, ticketAnterior)),
    criar("Próximos 7 dias", numero.format(proximosTotal), incluiSeu ? "inclui o seu agendamento simulado" : "já agendados")
  );
}

function desenharCalor(atual) {
  const contagem = new Map();
  for (const item of atual) {
    const chave = `${item.diaSemana}-${item.hora}`;
    contagem.set(chave, (contagem.get(chave) || 0) + 1);
  }

  const horas = [];
  for (let hora = ABERTURA / 60; hora <= ULTIMA_HORA; hora++) horas.push(hora);
  const aberto = (dia, hora) => hora * 60 + 60 <= FECHAMENTO[dia];

  let pico = null;
  let vale = null;
  for (const hora of horas) {
    for (const dia of DIAS_ABERTOS) {
      if (!aberto(dia, hora)) continue;
      const total = contagem.get(`${dia}-${hora}`) || 0;
      if (!pico || total > pico.total) pico = { dia, hora, total };
      if (!vale || total < vale.total) vale = { dia, hora, total };
    }
  }

  const grade = document.querySelector("#calor");
  const marcas = [];
  const celulas = [el("span"), ...DIAS_ABERTOS.map((dia) => el("span", { classe: "calor__dia" }, SIGLAS_DIA[dia]))];

  for (const hora of horas) {
    celulas.push(el("span", { classe: "calor__hora" }, `${hora}h`));
    for (const dia of DIAS_ABERTOS) {
      const momento = `${NOMES_DIA[dia][0].toUpperCase()}${NOMES_DIA[dia].slice(1)}, ${hora}h`;
      let celula;
      if (aberto(dia, hora)) {
        const total = contagem.get(`${dia}-${hora}`) || 0;
        const nivel = Math.max(1, Math.ceil((total / pico.total) * 5));
        const ePico = dia === pico.dia && hora === pico.hora;
        const texto = `${total} ${total === 1 ? "agendamento" : "agendamentos"}`;
        celula = el("div", {
          classe: `calor__celula calor__celula--${nivel}`,
          role: "img",
          "aria-label": `${momento}: ${texto}`,
          dica: [texto, momento],
        }, ePico ? String(total) : null);
      } else {
        celula = el("div", {
          classe: "calor__celula calor__celula--fechada",
          role: "img",
          "aria-label": `${momento}: fechado`,
          dica: ["Fechado", momento],
        });
      }
      marcas.push(celula);
      celulas.push(celula);
    }
  }

  grade.replaceChildren(...celulas);
  ativarSetas(marcas, DIAS_ABERTOS.length);

  document.querySelector("#achado-calor").textContent =
    `Pico: ${NOMES_DIA[pico.dia]} às ${pico.hora}h. Menos procurado: ${NOMES_DIA[vale.dia]} às ${vale.hora}h, bom horário para uma promoção.`;

  document.querySelector("#tabela-calor").replaceChildren(
    criarTabela(
      ["Hora", ...DIAS_ABERTOS.map((dia) => SIGLAS_DIA[dia])],
      horas.map((hora) => [
        `${hora}h`,
        ...DIAS_ABERTOS.map((dia) => (aberto(dia, hora) ? contagem.get(`${dia}-${hora}`) || 0 : "Fechado")),
      ])
    )
  );
}

function desenharServicos(atual) {
  const linhas = SERVICOS.map((servico) => {
    const quantidade = atual.filter((item) => item.servico.id === servico.id).length;
    return { servico, quantidade, receita: quantidade * servico.preco };
  }).sort((a, b) => b.quantidade - a.quantidade);

  const maior = linhas[0].quantidade || 1;
  const marcas = linhas.map(({ servico, quantidade, receita }) =>
    el("div", {
      classe: "barra",
      role: "img",
      "aria-label": `${servico.nome}: ${quantidade} agendamentos, ${moeda.format(receita)} estimados`,
      dica: [`${quantidade} agendamentos`, `${servico.nome}, ${moeda.format(receita)} estimados`],
    },
      el("span", { classe: "barra__nome" }, servico.nome),
      el("span", { classe: "barra__linha", style: `--proporcao:${quantidade / maior}` },
        el("span", { classe: "barra__preenchimento" }),
        el("span", { classe: "barra__valor" }, String(quantidade))))
  );

  document.querySelector("#barras").replaceChildren(...marcas);
  ativarSetas(marcas, 1);

  const participacao = atual.length ? Math.round((linhas[0].quantidade / atual.length) * 100) : 0;
  document.querySelector("#achado-servicos").textContent =
    `${linhas[0].servico.nome} lidera, com ${participacao}% dos agendamentos.`;

  document.querySelector("#tabela-servicos").replaceChildren(
    criarTabela(
      ["Serviço", "Agendamentos", "Faturamento"],
      linhas.map(({ servico, quantidade, receita }) => [servico.nome, quantidade, moeda.format(receita)])
    )
  );
}

function passoRedondo(maximo) {
  const bruto = maximo / 4;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const fator = bruto / potencia;
  return (fator <= 1 ? 1 : fator <= 2 ? 2 : fator <= 5 ? 5 : 10) * potencia;
}

function desenharSemanas(periodo) {
  const semanas = [];
  for (let i = SEMANAS - 1; i >= 0; i--) {
    const inicio = -7 * (i + 1);
    const fim = -7 * i - 1;
    const lista = periodo.filter((item) => item.deslocamento >= inicio && item.deslocamento <= fim);
    semanas.push({ inicio, fim, receita: somar(lista) });
  }

  const maior = Math.max(...semanas.map((semana) => semana.receita), 1);
  const passo = passoRedondo(maior);
  const topo = Math.ceil(maior / passo) * passo;

  const linhas = [];
  for (let valor = 0; valor <= topo; valor += passo) {
    linhas.push(
      el("div", {
        classe: `grade-linha ${valor === 0 ? "grade-linha--base" : ""}`,
        style: `bottom:${(valor / topo) * 100}%`,
      }, el("span", {}, numero.format(valor)))
    );
  }

  const marcas = semanas.map((semana, indice) => {
    const atual = indice === semanas.length - 1;
    const intervalo = `${descreverSemana(semana.inicio)} a ${descreverSemana(semana.fim)}`;
    return el("div", {
      classe: `faixa-semana ${atual ? "faixa-semana--atual" : ""}`,
      style: `--altura:${(semana.receita / topo) * 100}%`,
      role: "img",
      "aria-label": `${intervalo}: ${moeda.format(semana.receita)}`,
      dica: [moeda.format(semana.receita), `Semana de ${intervalo}`],
    },
      el("span", { classe: "faixa-semana__coluna" }),
      atual ? el("span", { classe: "faixa-semana__valor" }, moeda.format(semana.receita)) : null);
  });

  const eixo = semanas.map((semana, indice) =>
    el("span", { classe: (semanas.length - 1 - indice) % 2 ? "colunas__rotulo--alternado" : "" }, descreverSemana(semana.inicio))
  );

  document.querySelector("#colunas").replaceChildren(
    el("div", { classe: "colunas__plot" }, ...linhas, el("div", { classe: "colunas__faixas" }, ...marcas)),
    el("div", { classe: "colunas__eixo", "aria-hidden": "true" }, ...eixo)
  );
  ativarSetas(marcas, 1);

  const ultima = semanas[semanas.length - 1].receita;
  const penultima = semanas[semanas.length - 2].receita;
  document.querySelector("#achado-semanas").textContent =
    `Os últimos 7 dias somaram ${moeda.format(ultima)}, ${variacao(ultima, penultima)} em relação à semana anterior.`;

  document.querySelector("#tabela-semanas").replaceChildren(
    criarTabela(
      ["Semana", "Faturamento"],
      semanas.map((semana) => [`${descreverSemana(semana.inicio)} a ${descreverSemana(semana.fim)}`, moeda.format(semana.receita)])
    )
  );
}

function descreverBarbeiro(id) {
  return id === "sem" ? "o primeiro barbeiro livre" : BARBEIROS.find((item) => item.id === id).nome;
}

function criarLinhaProximo(item, servico, seu) {
  return el("li", { classe: `proximo ${seu ? "proximo--seu" : ""}` },
    seu ? el("span", { classe: "selo selo--tinta proximo__selo" }, "Seu agendamento simulado") : null,
    el("span", { classe: "proximo__quando" }, `${descreverDia(item.dia).completo}, às ${formatarHora(item.hora)}`),
    el("span", { classe: "proximo__detalhe" }, `${servico.nome} com ${descreverBarbeiro(item.barbeiro)}`),
    el("span", { classe: "proximo__valor" }, moeda.format(servico.preco)));
}

function desenharProximos(lista, mostrarSeu) {
  const ordenados = [...lista].sort((a, b) => a.dia.localeCompare(b.dia) || a.hora - b.hora).slice(0, 4);
  const linhas = ordenados.map((item) => criarLinhaProximo({ ...item, hora: item.hora * 60 }, item.servico, false));

  if (mostrarSeu) {
    const servico = SERVICOS.find((item) => item.id === seuAgendamento.servico);
    linhas.unshift(criarLinhaProximo(seuAgendamento, servico, true));
  }

  document.querySelector("#lista-proximos").replaceChildren(
    ...(linhas.length ? linhas : [el("li", { classe: "proximos__vazio" }, "Nenhum agendamento nos próximos 7 dias.")])
  );
}

function desenharAvisoAgendamento() {
  const area = document.querySelector("#aviso-agendamento");
  if (seuAgendamento) {
    const servico = SERVICOS.find((item) => item.id === seuAgendamento.servico);
    const { completo } = descreverDia(seuAgendamento.dia);
    const quando = completo[0].toLowerCase() + completo.slice(1);
    area.classList.add("aviso-painel--seu");
    area.replaceChildren(
      el("p", { classe: "aviso-painel__titulo" }, "Seu agendamento simulado já aparece aqui."),
      el("p", {}, `${servico.nome}, ${quando}, às ${formatarHora(seuAgendamento.hora)}. É assim que um agendamento feito no site chegaria até o barbeiro.`),
      el("a", { classe: "aviso-painel__link", href: "#proximos" }, "Ver na lista de próximos")
    );
  } else {
    area.replaceChildren(
      el("p", {}, "Faça um agendamento simulado e veja ele chegar a este painel."),
      el("a", { classe: "aviso-painel__link", href: "agendar.html" }, "Fazer um agendamento simulado")
    );
  }
}

function desenhar(barbeiro) {
  const combina = (item) => barbeiro === "todos" || item.barbeiro === barbeiro;
  const periodo = historico.filter(combina);
  const atual = periodo.filter((item) => item.deslocamento >= -DIAS_PERIODO);
  const anterior = periodo.filter((item) => item.deslocamento < -DIAS_PERIODO);
  const proximos = futuros.filter(combina);

  const mostrarSeu = Boolean(seuAgendamento) && combina(seuAgendamento);
  const diaLimite = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 6);
  const contaSeu = mostrarSeu && seuAgendamento.dia <= paraChave(diaLimite);

  desenharIndicadores(atual, anterior, proximos.length + (contaSeu ? 1 : 0), contaSeu);
  desenharCalor(atual);
  desenharServicos(atual);
  desenharSemanas(periodo);
  desenharProximos(proximos, mostrarSeu);
}

/* Dica: a mesma informação com mouse, teclado ou toque */
const dica = document.querySelector("#dica");

function mostrarDica(alvo) {
  dica.replaceChildren(el("strong", {}, alvo.dataset.dicaValor), el("span", {}, alvo.dataset.dicaRotulo));
  dica.hidden = false;
  const area = alvo.getBoundingClientRect();
  const caixa = dica.getBoundingClientRect();
  const margem = 8;
  const x = Math.min(Math.max(area.left + area.width / 2 - caixa.width / 2, margem), innerWidth - caixa.width - margem);
  const acima = area.top - caixa.height - margem;
  const y = acima > 60 ? acima : area.bottom + margem;
  dica.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}

const esconderDica = () => {
  dica.hidden = true;
};

const areaPainel = document.querySelector("#painel");
const marcaDe = (evento) => evento.target.closest("[data-dica-valor]");

areaPainel.addEventListener("pointerover", (evento) => {
  const alvo = marcaDe(evento);
  if (alvo) mostrarDica(alvo);
});
areaPainel.addEventListener("pointerout", (evento) => {
  if (marcaDe(evento) && evento.pointerType !== "touch") esconderDica();
});
areaPainel.addEventListener("focusin", (evento) => {
  const alvo = marcaDe(evento);
  if (alvo) mostrarDica(alvo);
});
areaPainel.addEventListener("focusout", esconderDica);
// Navegando pelo teclado, a página rola até o item focado: a dica acompanha em vez de sumir.
window.addEventListener("scroll", () => {
  const focada = document.activeElement.closest("[data-dica-valor]");
  if (focada) mostrarDica(focada);
  else esconderDica();
}, { passive: true });
document.addEventListener("keydown", (evento) => {
  if (evento.key === "Escape") esconderDica();
});

document.querySelector("#filtro").addEventListener("change", (evento) => {
  esconderDica();
  desenhar(evento.target.value);
});

desenharAvisoAgendamento();
desenhar("todos");

// Dados fictícios e funções de data usados pelo agendamento e pelo painel.

const SERVICOS = [
  { id: "corte", nome: "Corte", preco: 55, minutos: 40, info: "40 minutos, com lavagem e finalização" },
  { id: "degrade", nome: "Degradê", preco: 60, minutos: 45, info: "45 minutos, na máquina e na navalha" },
  { id: "barba", nome: "Barba", preco: 40, minutos: 30, info: "30 minutos, com toalha quente" },
  { id: "combo", nome: "Corte e barba", preco: 85, minutos: 70, info: "1 hora e 10 minutos" },
  { id: "sobrancelha", nome: "Sobrancelha", preco: 20, minutos: 10, info: "10 minutos, na navalha" },
];

const BARBEIROS = [
  { id: "sem", nome: "Sem preferência", info: "O primeiro barbeiro livre no horário" },
  { id: "caio", nome: "Caio Ramos", info: "Degradê e máquina" },
  { id: "teo", nome: "Téo Martins", info: "Barba e navalha" },
  { id: "rafael", nome: "Rafael Lima", info: "Tesoura e cortes clássicos" },
];

// Horários em minutos desde a meia-noite. A chave é o dia da semana (0 = domingo).
const ABERTURA = 9 * 60;
const FECHAMENTO = { 2: 20 * 60, 3: 20 * 60, 4: 20 * 60, 5: 20 * 60, 6: 18 * 60 };

const doisDigitos = (numero) => String(numero).padStart(2, "0");
const paraChave = (data) =>
  `${data.getFullYear()}-${doisDigitos(data.getMonth() + 1)}-${doisDigitos(data.getDate())}`;

function paraData(chave) {
  const [ano, mes, dia] = chave.split("-").map(Number);
  return new Date(ano, mes - 1, dia);
}

function formatarHora(minutos) {
  const resto = minutos % 60;
  return `${Math.floor(minutos / 60)}h${resto ? doisDigitos(resto) : ""}`;
}

function descreverDia(chave) {
  const data = paraData(chave);
  const hoje = new Date();
  const amanha = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1);
  const semana = new Intl.DateTimeFormat("pt-BR", { weekday: "long" }).format(data);
  const diaMes = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long" }).format(data);
  const semanaMaiuscula = semana[0].toUpperCase() + semana.slice(1);

  let titulo = semanaMaiuscula;
  if (chave === paraChave(hoje)) titulo = "Hoje";
  if (chave === paraChave(amanha)) titulo = "Amanhã";
  return { titulo, diaMes, completo: `${semanaMaiuscula}, ${diaMes}` };
}

// O agendamento simulado fica só neste navegador, para aparecer no painel de demonstração.
// O acesso pode falhar em janela anônima, por isso o try/catch.
const CHAVE_AGENDAMENTO = "fioReto.agendamentoSimulado";

function salvarAgendamentoSimulado({ servico, barbeiro, dia, hora }) {
  try {
    localStorage.setItem(CHAVE_AGENDAMENTO, JSON.stringify({ servico, barbeiro, dia, hora }));
  } catch {
    // Sem armazenamento, o painel apenas não mostra o agendamento.
  }
}

function lerAgendamentoSimulado() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_AGENDAMENTO));
    const valido =
      salvo &&
      SERVICOS.some((item) => item.id === salvo.servico) &&
      BARBEIROS.some((item) => item.id === salvo.barbeiro) &&
      /^\d{4}-\d{2}-\d{2}$/.test(salvo.dia) &&
      Number.isInteger(salvo.hora);
    return valido ? salvo : null;
  } catch {
    return null;
  }
}

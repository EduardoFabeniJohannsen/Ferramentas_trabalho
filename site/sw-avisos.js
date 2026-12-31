// ======================================
// SERVICE WORKER: A MINHAS ENTREGAS SEM INTERNET E OS AVISOS DO MOTORISTA
// ======================================
// Registrado pela Minhas entregas a cada abertura (motorista-copia.js; e no 🔔 Ligar,
// motorista-avisos.js) só para a motorista.html (o escopo), para não se misturar com o sw.js da
// agenda. Faz duas coisas: a página abre sem internet (a cópia dela e dos arquivos, também o leitor
// de PDF da NF, pelo sw-copia.js, o mesmo da agenda, numa cópia só dela) e recebe o aviso que a Edge
// Function avisar-motorista manda (o serviço novo, o que mudou, o cancelado e o que passou para outro
// motorista) e mostra a notificação, mesmo com o site fechado e a tela apagada; o toque nela traz a
// Minhas entregas para a frente (ou abre).
//
// A notificação e o toque são os mesmos dos avisos do Admin (sw-notificacoes.js, com o AVISO_PADRAO
// daqui); a mesma tag (o mesmo agendamento) troca a notificação de antes em vez de empilhar. A
// instalação já assume a página (sw-copia.js).

// a cópia da Minhas entregas (mudar o fim começa outra do zero; a de antes sai ao ativar)
const CACHE_SITE = "motorista-offline-v1";

const PAGINAS_OFFLINE = ["motorista.html"];

// usados pelo CSS e pelo leitor de PDF da NF (leitor-pdf.js), que o HTML não cita
const EXTRAS_OFFLINE = ["icon.png", "fonts/inter-latin-wght-normal.woff2", "js/vendor/pdf-3.11.174.min.js", "js/vendor/pdf.worker-3.11.174.min.js"];

// o aviso que chega sem texto (ou com o endereço de outro site) mostra este e abre a Minhas entregas
const AVISO_PADRAO = { titulo: "🚛 Aviso de serviço", corpo: "Abra a Minhas entregas para ver.", url: "motorista.html" };

importScripts("sw-copia.js", "sw-notificacoes.js");


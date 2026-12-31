// ======================================
// SERVICE WORKER: OS AVISOS DO ADMIN
// ======================================
// Registrado pelo 🔔 Ligar do 📱 Aparelhos (admin-avisos.js), só para a admin.html (o escopo), para
// não se misturar com o sw.js da agenda (que fica com o resto do site). Só recebe o aviso que a Edge
// Function avisar-motorista manda ao admin (o 📱 Aparelho novo aguardando liberação) e mostra a
// notificação, mesmo com o site fechado; o toque abre o Admin no 📱 Aparelhos (ou traz para a frente
// o que já está aberto, que abre a aba e lê a lista de novo). Não guarda cópia: o Admin precisa da
// internet. A notificação e o toque são os do sw-notificacoes.js, com o AVISO_PADRAO daqui.


// o aviso que chega sem texto (ou com o endereço de outro site) mostra este e abre o 📱 Aparelhos
const AVISO_PADRAO = { titulo: "📱 Aviso do Admin", corpo: "Abra o 📱 Aparelhos do Admin para ver.", url: "admin.html#aparelhos" };

importScripts("sw-notificacoes.js");


// a versão nova deste service worker vale já, sem esperar fechar o Admin
self.addEventListener("install", () => self.skipWaiting());

// ======================================
// SERVICE WORKER: O SITE ABRE SEM INTERNET
// ======================================
// Registrado pela agenda (agenda-offline-dados.js). Fica na raiz do site para valer em todas as
// páginas (menos a Minhas entregas, que tem o dela, o sw-avisos.js). Diz o que entra na cópia (a
// agenda.html já ao instalar, as outras páginas quando são abertas) e o resto, o mesmo do
// sw-avisos.js, vem do sw-copia.js: com internet, só a página passa por aqui; sem internet, a página
// e os arquivos dela saem da cópia, renovada a cada versão nova do site. Para desligar de vez:
// publicar um sw.js que só chama self.registration.unregister().

// o nome da cópia (mudar o fim começa outra do zero; a de antes sai ao ativar)
const CACHE_SITE = "site-offline-v1";

// as páginas que abrem sem internet desde a instalação (com os arquivos que elas carregam) e que
// são renovadas a cada versão nova, abra qual página abrir
const PAGINAS_OFFLINE = ["agenda.html"];

// usados pelo CSS, que o HTML não cita
const EXTRAS_OFFLINE = ["icon.png", "fonts/inter-latin-wght-normal.woff2"];

importScripts("sw-copia.js");

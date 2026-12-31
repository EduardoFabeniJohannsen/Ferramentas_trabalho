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
// O aviso chega em JSON: { titulo, corpo, tag, url }. A mesma tag (o mesmo agendamento) troca a
// notificação de antes em vez de empilhar (o serviço novo que depois mudou fica só com a mudança).
// Aviso sem texto mostra o padrão: todo aviso que chega vira notificação (o iPhone para de entregar
// avisos ao site que recebe um e não mostra nada). A instalação já assume a página (sw-copia.js).

// a cópia da Minhas entregas (mudar o fim começa outra do zero; a de antes sai ao ativar)
const CACHE_SITE = "motorista-offline-v1";

const PAGINAS_OFFLINE = ["motorista.html"];

// usados pelo CSS e pelo leitor de PDF da NF (leitor-pdf.js), que o HTML não cita
const EXTRAS_OFFLINE = ["icon.png", "fonts/inter-latin-wght-normal.woff2", "js/vendor/pdf-3.11.174.min.js", "js/vendor/pdf.worker-3.11.174.min.js"];

importScripts("sw-copia.js");

const AVISO_PADRAO = { titulo: "🚛 Aviso de serviço", corpo: "Abra a Minhas entregas para ver.", url: "motorista.html" };


function lerAviso(evento){

    if(!evento.data) return AVISO_PADRAO;

    try{

        return { ...AVISO_PADRAO, ...evento.data.json() };

    }catch(erro){

        return { ...AVISO_PADRAO, corpo: evento.data.text() || AVISO_PADRAO.corpo };
    }
}


// o endereço que o toque abre: só do próprio site (outro vira a Minhas entregas)
function enderecoDoAviso(url){

    const padrao = new URL(AVISO_PADRAO.url, self.location.href).href;

    try{

        const endereco = new URL(url || AVISO_PADRAO.url, self.location.href);

        return endereco.origin === self.location.origin ? endereco.href : padrao;

    }catch(erro){

        return padrao;
    }
}


self.addEventListener("push", evento => {

    const aviso = lerAviso(evento);

    evento.waitUntil(
        self.registration.showNotification(String(aviso.titulo || AVISO_PADRAO.titulo), {
            body: String(aviso.corpo || ""),
            icon: "icon-192.png",
            tag: aviso.tag ? String(aviso.tag) : undefined,
            renotify: !!aviso.tag,
            data: { url: enderecoDoAviso(aviso.url) }
        })
    );
});


self.addEventListener("notificationclick", evento => {

    evento.notification.close();

    const destino = evento.notification.data?.url || enderecoDoAviso();

    const semBusca = (endereco) => endereco.split(/[?#]/)[0];

    evento.waitUntil((async () => {

        const janelas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });

        const aberta = janelas.find(janela => semBusca(janela.url) === semBusca(destino));

        if(aberta) return aberta.focus();

        return self.clients.openWindow(destino);
    })());
});

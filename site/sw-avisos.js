// ======================================
// SERVICE WORKER: AVISOS DOS SERVIÇOS DO MOTORISTA
// ======================================
// Registrado pela Minhas entregas (motorista-avisos.js) só para a motorista.html (o escopo), para não
// se misturar com o sw.js da agenda sem internet. Recebe o aviso que a Edge Function avisar-motorista
// manda (o serviço novo, o que mudou, o cancelado e o que passou para outro motorista) e mostra a
// notificação, mesmo com o site fechado e a tela apagada; o toque nela traz a Minhas entregas para a
// frente (ou abre). Não guarda nada e não passa pelas páginas (sem fetch).
//
// O aviso chega em JSON: { titulo, corpo, tag, url }. A mesma tag (o mesmo agendamento) troca a
// notificação de antes em vez de empilhar (o serviço novo que depois mudou fica só com a mudança).
// Aviso sem texto mostra o padrão: todo aviso que chega vira notificação (o iPhone para de entregar
// avisos ao site que recebe um e não mostra nada).

const AVISO_PADRAO = { titulo: "🚛 Aviso de serviço", corpo: "Abra a Minhas entregas para ver.", url: "motorista.html" };


self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", evento => evento.waitUntil(self.clients.claim()));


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

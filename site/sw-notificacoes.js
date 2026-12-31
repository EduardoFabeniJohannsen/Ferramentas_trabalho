// ======================================
// SERVICE WORKER: AS NOTIFICAÇÕES (COMUM)
// ======================================
// O aviso que a Edge Function avisar-motorista manda vira notificação, mesmo com o site fechado e a
// tela apagada, e o toque nela traz a página para a frente (ou abre). Usado pelos dois service
// workers que recebem avisos (importScripts): o sw-avisos.js (a Minhas entregas: o serviço novo, o
// que mudou, o cancelado) e o sw-admin.js (o Admin: o aparelho novo aguardando liberação). Quem usa
// diz, antes do importScripts, o AVISO_PADRAO (o título, o texto e a página do aviso que chega sem
// texto ou com o endereço de outro site).
//
// O aviso chega em JSON: { titulo, corpo, tag, url }. A mesma tag troca a notificação de antes em
// vez de empilhar (o serviço novo que depois mudou fica só com a mudança). Aviso sem texto mostra o
// padrão: todo aviso que chega vira notificação (o iPhone para de entregar avisos ao site que recebe
// um e não mostra nada). Com a página já aberta, o toque traz a aba para a frente e conta para ela
// qual aviso foi tocado (postMessage { aviso: endereço }): o Admin abre o 📱 Aparelhos e lê de novo.


function lerAviso(evento){

    if(!evento.data) return AVISO_PADRAO;

    try{

        return { ...AVISO_PADRAO, ...evento.data.json() };

    }catch(erro){

        return { ...AVISO_PADRAO, corpo: evento.data.text() || AVISO_PADRAO.corpo };
    }
}


// o endereço que o toque abre: só do próprio site (outro vira o do padrão)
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

        if(!aberta) return self.clients.openWindow(destino);

        aberta.postMessage({ aviso: destino });

        return aberta.focus();
    })());
});

/* ============================================================
   cinema.js - player do YouTube sincronizado + fila compartilhada
   O mesmo player serve as abas Cinema e Musica.
   ============================================================ */
(function (global) {
  'use strict';
  var NE = global.NE = global.NE || {};
  var bus = NE.bus, net = NE.net;

  var player = null, pronto = false, suprimir = false, apiPedida = false;
  var videoAtual = null, pendente = null, fila = [];
  var elVazio, elFila, elFaixa, elSub, elTocando, elCapa, elSync;

  function idDoLink(url) {
    url = String(url || '').trim();
    if (/^[\w-]{11}$/.test(url)) return url;
    var m =
      url.match(/[?&]v=([\w-]{11})/) ||
      url.match(/youtu\.be\/([\w-]{11})/) ||
      url.match(/\/embed\/([\w-]{11})/) ||
      url.match(/\/shorts\/([\w-]{11})/) ||
      url.match(/\/live\/([\w-]{11})/);
    return m ? m[1] : null;
  }

  function carregarApi() {
    if (apiPedida) return;
    apiPedida = true;
    global.onYouTubeIframeAPIReady = function () { criarPlayer(); };
    var s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(s);
  }

  function criarPlayer() {
    player = new global.YT.Player('yt', {
      width: '100%', height: '100%',
      playerVars: { rel: 0, modestbranding: 1, playsinline: 1 },
      events: {
        onReady: function () {
          pronto = true;
          if (pendente) { var p = pendente; pendente = null; cinema.tocar(p.id, p.tempo, p.autoplay); }
        },
        onStateChange: aoMudarEstado
      }
    });
  }

  function aoMudarEstado(ev) {
    atualizarFaixa();
    if (suprimir || !sincronizando()) return;
    var E = global.YT.PlayerState;
    if (ev.data === E.PLAYING) {
      net.enviar({ t: 'yt', acao: 'play', tempo: player.getCurrentTime(), id: videoAtual });
      if (elTocando) elTocando.classList.add('ativa');
    } else if (ev.data === E.PAUSED) {
      net.enviar({ t: 'yt', acao: 'pause', tempo: player.getCurrentTime() });
      if (elTocando) elTocando.classList.remove('ativa');
    } else if (ev.data === E.ENDED) {
      if (elTocando) elTocando.classList.remove('ativa');
      if (net.eu.lado === 'a') proximoDaFila();
    }
  }

  function sincronizando() { return !elSync || elSync.checked; }

  // Alguns navegadores bloqueiam o play automatico ate a pessoa clicar.
  // Se isso acontecer, avisamos em vez de deixar os dois fora de sincronia.
  var ultimoAvisoAutoplay = 0;
  function conferirAutoplay() {
    setTimeout(function () {
      if (!pronto || !player) return;
      try {
        if (player.getPlayerState() !== global.YT.PlayerState.PLAYING &&
            Date.now() - ultimoAvisoAutoplay > 60000) {
          ultimoAvisoAutoplay = Date.now();
          NE.chat.sistema('o navegador segurou o play — clique uma vez no vídeo para acompanhar');
        }
      } catch (e) {}
    }, 2000);
  }

  function comSupressao(fn) {
    suprimir = true;
    try { fn(); } catch (e) {}
    setTimeout(function () { suprimir = false; }, 900);
  }

  function atualizarFaixa() {
    if (!elFaixa || !player || !player.getVideoData) return;
    var d = player.getVideoData();
    elFaixa.textContent = (d && d.title) ? d.title : 'Nada tocando';
    if (elSub) {
      elSub.textContent = (d && d.author) ? d.author
        : 'o mesmo player do Cinema, sincronizado — continua tocando nas outras abas';
    }
    if (elCapa && videoAtual) {
      elCapa.innerHTML = '';
      var img = new Image();
      img.alt = '';
      img.src = 'https://i.ytimg.com/vi/' + videoAtual + '/mqdefault.jpg';
      elCapa.appendChild(img);
    }
    if (elVazio) elVazio.classList.toggle('hidden', !!videoAtual);
  }

  function desenharFila() {
    elFila.innerHTML = '';
    fila.forEach(function (item, i) {
      var li = document.createElement('li');
      var nome = document.createElement('span');
      nome.textContent = item.titulo;
      li.appendChild(nome);
      var b = document.createElement('button');
      b.textContent = '✕';
      b.title = 'tirar da fila';
      b.addEventListener('click', function () {
        fila.splice(i, 1);
        desenharFila();
        net.enviar({ t: 'fila', fila: fila });
      });
      var p = document.createElement('button');
      p.textContent = '▶';
      p.title = 'tocar agora';
      p.addEventListener('click', function () { cinema.tocarLink(item.id); });
      li.appendChild(p);
      li.appendChild(b);
      elFila.appendChild(li);
    });
  }

  function proximoDaFila() {
    if (!fila.length) return;
    var prox = fila.shift();
    desenharFila();
    net.enviar({ t: 'fila', fila: fila });
    cinema.tocarLink(prox.id);
  }

  var cinema = {
    tocar: function (id, tempo, autoplay) {
      if (!id) return;
      videoAtual = id;
      if (!pronto || !player) { carregarApi(); pendente = { id: id, tempo: tempo, autoplay: autoplay }; return; }
      comSupressao(function () {
        if (autoplay === false) player.cueVideoById(id, tempo || 0);
        else player.loadVideoById(id, tempo || 0);
      });
      if (elVazio) elVazio.classList.add('hidden');
      setTimeout(atualizarFaixa, 1200);
    },

    tocarLink: function (urlOuId) {
      var id = idDoLink(urlOuId);
      if (!id) { NE.chat.sistema('não reconheci esse link do YouTube'); return null; }
      cinema.tocar(id, 0, true);
      net.enviar({ t: 'yt', acao: 'tocar', id: id, tempo: 0 });
      NE.chat.sistema(net.eu.nome + ' colocou um vídeo para os dois');
      return id;
    },

    adicionarFila: function (urlOuId) {
      var id = idDoLink(urlOuId);
      if (!id) { NE.chat.sistema('não reconheci esse link do YouTube'); return; }
      fila.push({ id: id, titulo: id });
      desenharFila();
      net.enviar({ t: 'fila', fila: fila });
      // tenta descobrir o titulo de verdade, sem chave de API
      fetch('https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=' + id)
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          if (!j || !j.title) return;
          fila.forEach(function (it) { if (it.id === id && it.titulo === id) it.titulo = j.title; });
          desenharFila();
          net.enviar({ t: 'fila', fila: fila });
        })
        .catch(function () {});
    },

    iniciar: function () {
      elVazio = document.getElementById('yt-vazio');
      elFila = document.getElementById('fila');
      elFaixa = document.getElementById('faixa');
      elSub = document.getElementById('faixa-sub');
      elTocando = document.getElementById('tocando');
      elCapa = document.getElementById('capa');
      elSync = document.getElementById('yt-sync');

      function ligar(idBotao, idCampo, acao) {
        var b = document.getElementById(idBotao), c = document.getElementById(idCampo);
        b.addEventListener('click', function () {
          if (acao === 'tocar') cinema.tocarLink(c.value);
          else cinema.adicionarFila(c.value);
          c.value = '';
        });
        c.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); b.click(); }
        });
      }
      ligar('yt-tocar', 'yt-url', 'tocar');
      ligar('yt-fila', 'yt-url', 'fila');
      ligar('mus-tocar', 'mus-url', 'tocar');
      ligar('mus-fila', 'mus-url', 'fila');

      /* ---- o que chega do outro lado ---- */
      bus.on('msg:yt', function (d) {
        if (!sincronizando()) return;
        if (d.acao === 'tocar') { cinema.tocar(d.id, d.tempo || 0, true); conferirAutoplay(); return; }
        if (!pronto || !player) return;
        if (d.acao === 'play') {
          comSupressao(function () {
            if (d.id && d.id !== videoAtual) { videoAtual = d.id; player.loadVideoById(d.id, d.tempo || 0); }
            else { player.seekTo(d.tempo || 0, true); player.playVideo(); }
          });
          conferirAutoplay();
        } else if (d.acao === 'pause') {
          comSupressao(function () { player.seekTo(d.tempo || 0, true); player.pauseVideo(); });
        } else if (d.acao === 'estado') {
          try {
            var meu = player.getCurrentTime();
            if (Math.abs(meu - d.tempo) > 2.2) comSupressao(function () { player.seekTo(d.tempo, true); });
          } catch (e) {}
        }
      });

      bus.on('msg:fila', function (d) {
        if (!Array.isArray(d.fila)) return;
        fila = d.fila.slice(0, 50);
        desenharFila();
      });

      // o lado "a" marca o compasso de vez em quando
      setInterval(function () {
        if (!pronto || !player || net.eu.lado !== 'a' || !sincronizando()) return;
        try {
          if (player.getPlayerState() === global.YT.PlayerState.PLAYING) {
            net.enviar({ t: 'yt', acao: 'estado', tempo: player.getCurrentTime(), id: videoAtual });
          }
        } catch (e) {}
      }, 5000);

      // quando o outro entra, conta o que esta tocando
      bus.on('net:par', function () {
        if (!pronto || !player || !videoAtual) return;
        try {
          net.enviar({ t: 'yt', acao: 'tocar', id: videoAtual, tempo: player.getCurrentTime() });
        } catch (e) {}
        net.enviar({ t: 'fila', fila: fila });
      });

      carregarApi();
    }
  };

  NE.cinema = cinema;
})(window);

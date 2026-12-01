/* ============================================================
   app.js - entrada na sala, abas, transmissao e cola geral
   ============================================================ */
(function (global) {
  'use strict';
  var NE = global.NE = global.NE || {};
  var bus = NE.bus, net = NE.net;

  // tons frios: azul, cinza-azulado, aco, ardosia, grafite, gelo
  var CORES = ['#6ea0d8', '#7ea6c4', '#5f7f9e', '#8891a0', '#4f6a86', '#a9b6c6'];
  var corEscolhida = CORES[0];
  var inicioSessao = Date.now();

  function $(id) { return document.getElementById(id); }
  function guardar(k, v) { try { localStorage.setItem('wd:' + k, v); } catch (e) {} }
  function lembrar(k) { try { return localStorage.getItem('wd:' + k); } catch (e) { return null; } }

  var PALAVRAS = ['norte', 'lento', 'vidro', 'azul', 'cais', 'neve', 'orion', 'maré', 'eco', 'linho', 'fumo', 'tarde'];
  function sortearCodigo() {
    var a = PALAVRAS[Math.floor(Math.random() * PALAVRAS.length)];
    var b = PALAVRAS[Math.floor(Math.random() * PALAVRAS.length)];
    return a + '-' + b + '-' + (10 + Math.floor(Math.random() * 89));
  }

  /* ---------------- tela de entrada ---------------- */
  function montarGate() {
    var elCores = $('cores');
    CORES.forEach(function (c, i) {
      var b = document.createElement('button');
      b.style.background = c;
      b.type = 'button';
      b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
      b.title = 'escolher esta cor';
      b.addEventListener('click', function () {
        corEscolhida = c;
        elCores.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
      });
      elCores.appendChild(b);
    });

    $('nome').value = lembrar('nome') || '';
    $('peerhost').value = lembrar('servidor') || '';
    var daUrl = (location.hash.match(/sala=([\w-]+)/) || [])[1];
    $('sala').value = daUrl || lembrar('sala') || sortearCodigo();
    var corSalva = lembrar('cor');
    if (corSalva && CORES.indexOf(corSalva) >= 0) {
      corEscolhida = corSalva;
      elCores.querySelectorAll('button').forEach(function (x, i) {
        x.setAttribute('aria-pressed', CORES[i] === corSalva ? 'true' : 'false');
      });
    }

    $('dado').addEventListener('click', function () { $('sala').value = sortearCodigo(); });
    $('entrar').addEventListener('click', entrar);
    $('sala').addEventListener('keydown', function (e) { if (e.key === 'Enter') entrar(); });
    $('nome').addEventListener('keydown', function (e) { if (e.key === 'Enter') entrar(); });
  }

  function entrar() {
    var nome = $('nome').value.trim() || 'alguém';
    var sala = net.limpaCodigo($('sala').value);
    var servidor = $('peerhost').value.trim();
    if (!sala) { $('gate-status').textContent = 'escolha um código de sala'; return; }

    guardar('nome', nome); guardar('sala', sala); guardar('cor', corEscolhida); guardar('servidor', servidor);
    if (!lembrar('desde')) guardar('desde', String(Date.now()));

    $('entrar').disabled = true;
    $('gate-status').textContent = 'entrando…';

    net.entrar({ nome: nome, sala: sala, cor: corEscolhida, servidor: servidor })
      .then(function () {
        location.hash = 'sala=' + sala;
        $('gate').classList.add('hidden');
        $('app').classList.remove('hidden');
        iniciarApp();
      })
      .catch(function (e) {
        $('entrar').disabled = false;
        $('gate-status').textContent = 'não deu certo: ' + (e && (e.message || e.type) ? (e.message || e.type) : 'erro') +
          '. Tente de novo ou troque o código da sala.';
      });
  }

  /* ---------------- app ---------------- */
  function iniciarApp() {
    NE.chat.iniciar();
    NE.cinema.iniciar();
    NE.sala.iniciar();
    NE.jogos.iniciar();
    abas();
    midia();
    rodape();

    $('rodape-sala').textContent = 'sala ' + net.sala;
    NE.chat.sistema('você entrou como ' + net.eu.nome);
    NE.chat.sistema('mande o link desta página para a outra pessoa — o código já vai nele');

    bus.on('net:conectado', function () { pill('online', 'conectados'); });
    var parAnunciado = null;
    bus.on('net:par', function (p) {
      pill('online', p.nome);
      if (parAnunciado !== p.nome) {
        parAnunciado = p.nome;
        NE.chat.sistema(p.nome + ' entrou na sala');
      }
    });
    bus.on('net:desconectado', function () {
      pill('esperando', 'aguardando');
      parAnunciado = null;
      NE.chat.sistema('a outra pessoa saiu — a página tenta reconectar sozinha');
      streamRemoto = null;
      atualizarPalco();
    });
    bus.on('net:aviso', function (txt) { NE.chat.sistema(txt); });

    $('sair').addEventListener('click', function () {
      if (!confirm('Sair da sala?')) return;
      net.sairDaSala();
      location.reload();
    });

    pill('esperando', 'aguardando');
  }

  function pill(classe, texto) {
    var p = $('pill');
    p.className = 'pill ' + classe;
    p.textContent = texto;
  }

  function irPara(nome) {
    document.querySelectorAll('.tab').forEach(function (x) { x.classList.toggle('ativo', x.dataset.view === nome); });
    document.querySelectorAll('.view').forEach(function (v) { v.classList.toggle('ativo', v.id === 'view-' + nome); });
  }

  function abas() {
    document.querySelectorAll('.tab').forEach(function (b) {
      b.addEventListener('click', function () { irPara(b.dataset.view); });
    });
  }

  /* ---------------- transmissao ---------------- */
  var streamRemoto = null, streamLocal = null, modoLocal = null;

  /* A tela grande mostra a transmissao da outra pessoa; quando so voce esta
     transmitindo, mostra a sua (sem som, para nao dar eco) para voce ver
     exatamente o que ela esta vendo. */
  /* O navegador bloqueia video com som antes de a pessoa clicar em algo.
     Quando isso acontece o video fica parado no primeiro quadro (tela preta),
     entao pedimos um clique em vez de deixar no escuro. */
  function tocar(el, aoFalhar) {
    var p = el.play();
    if (p && p.catch) p.catch(function () { if (aoFalhar) aoFalhar(); });
  }

  function pedirClique(ligado) {
    var b = $('destravar');
    if (b) b.classList.toggle('hidden', !ligado);
  }

  function destravarVideos() {
    pedirClique(false);
    [$('remoto-grande'), $('remoto')].forEach(function (el) {
      if (el.srcObject) tocar(el);
    });
  }

  function atualizarPalco() {
    var grande = $('remoto-grande'), pequeno = $('remoto');
    var noPalco = streamRemoto || streamLocal;
    var ehMinha = !streamRemoto && !!streamLocal;

    if (grande.srcObject !== (noPalco || null)) {
      grande.srcObject = noPalco || null;
      if (noPalco) tocar(grande, function () { pedirClique(true); });
    }
    grande.muted = ehMinha;
    if (!noPalco) pedirClique(false);

    if (pequeno.srcObject !== (streamRemoto || null)) {
      pequeno.srcObject = streamRemoto || null;
      if (streamRemoto) tocar(pequeno);
    }

    if (streamRemoto) conferirImagem();

    $('transmissao-vazia').classList.toggle('hidden', !!noPalco);
    $('video-vazio').classList.toggle('hidden', !!streamRemoto);
    $('rotulo-remoto').textContent = streamRemoto ? ((net.par && net.par.nome) || 'transmitindo') : 'aguardando';
    $('marquise').textContent = streamRemoto
      ? 'transmissão de ' + ((net.par && net.par.nome) || 'quem está com você')
      : (ehMinha ? 'sua transmissão — é isto que a outra pessoa vê' : '');
  }

  /* se o video chega sem imagem, e melhor dizer do que deixar no preto */
  var jaAvisouPreto = false;
  function conferirImagem() {
    var v = $('remoto-grande');
    setTimeout(function () {
      if (!streamRemoto || jaAvisouPreto) return;
      var faixas = streamRemoto.getVideoTracks();
      if (!faixas.length) {
        jaAvisouPreto = true;
        NE.chat.sistema('chegou só o áudio — a outra pessoa está transmitindo o microfone');
        return;
      }
      if (v.videoWidth === 0 || v.paused) {
        jaAvisouPreto = true;
        pedirClique(true);
        NE.chat.sistema('a imagem não começou sozinha — clique na tela para liberar');
      }
    }, 3500);
  }

  /* luz ambiente: o proprio video desenhado bem pequeno e borrado atras da tela */
  function ambilight() {
    var cv = $('ambilight'), c = cv.getContext('2d'), v = $('remoto-grande');
    setInterval(function () {
      if (!v.srcObject || v.readyState < 2 || !$('view-transmissao').classList.contains('ativo')) return;
      try { c.drawImage(v, 0, 0, cv.width, cv.height); } catch (e) {}
    }, 220);
  }

  function midia() {
    var vLocal = $('local');
    var grupos = [
      { tela: $('btn-tela'), cam: $('btn-cam'), mic: $('btn-mic'), parar: $('btn-parar') },
      { tela: $('btn-tela-g'), cam: $('btn-cam-g'), mic: $('btn-mic-g'), parar: $('btn-parar-g') }
    ];

    function marcar(modo) {
      grupos.forEach(function (g) {
        ['tela', 'cam', 'mic'].forEach(function (k) { g[k].classList.toggle('ativo', k === modo); });
        g.parar.classList.toggle('hidden', !modo);
      });
    }

    grupos.forEach(function (g) {
      ['tela', 'cam', 'mic'].forEach(function (modo) {
        g[modo].addEventListener('click', function () {
          if (net.modoMidia === modo) { net.pararMidia(); return; }
          net.compartilhar(modo).catch(function (e) {
            NE.chat.sistema('não consegui: ' + (e && e.message ? e.message : 'permissão negada'));
          });
        });
      });
      g.parar.addEventListener('click', function () { net.pararMidia(); });
    });

    var bt = $('destravar');
    if (bt) bt.addEventListener('click', destravarVideos);
    $('tela-cinema').addEventListener('click', function () {
      if (!$('destravar').classList.contains('hidden')) destravarVideos();
    });

    $('btn-cheia').addEventListener('click', function () {
      var alvo = $('tela-cinema');
      if (document.fullscreenElement) document.exitFullscreen();
      else if (alvo.requestFullscreen) alvo.requestFullscreen().catch(function () {});
    });

    bus.on('midia:local', function (d) {
      vLocal.srcObject = d.stream || null;
      streamLocal = d.stream || null;
      modoLocal = d.modo || null;
      marcar(d.modo);
      atualizarPalco();
      if (d.modo) {
        NE.chat.sistema('você está transmitindo ' + nomeModo(d.modo));
        if (d.modo !== 'mic') irPara('transmissao');
      }
    });

    bus.on('midia:remota', function (d) {
      streamRemoto = d.stream || null;
      atualizarPalco();
      if (d.stream) irPara('transmissao');
    });

    bus.on('msg:midia', function (d) {
      if (d.modo) {
        NE.chat.sistema(((net.par && net.par.nome) || 'a outra pessoa') + ' está transmitindo ' + nomeModo(d.modo));
      } else {
        streamRemoto = null;
        atualizarPalco();
      }
    });

    ambilight();
  }

  function nomeModo(m) {
    return m === 'tela' ? 'a tela' : m === 'cam' ? 'a câmera' : 'o microfone';
  }

  function rodape() {
    var el = $('contador');
    function pinta() {
      var min = Math.floor((Date.now() - inicioSessao) / 60000);
      el.textContent = min < 1 ? 'conectado agora' : min + ' min nesta sala';
    }
    pinta();
    setInterval(pinta, 20000);
  }

  document.addEventListener('DOMContentLoaded', montarGate);
})(window);

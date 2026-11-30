/* ============================================================
   app.js - entrada na sala, abas, botoes de midia e cola tudo
   ============================================================ */
(function (global) {
  'use strict';
  var NE = global.NE = global.NE || {};
  var bus = NE.bus, net = NE.net;

  var CORES = ['#ff6fae', '#9b7bff', '#55d6a0', '#ffd166', '#5ec8ff', '#ff8f5e', '#f06ad6', '#9fe870'];
  var corEscolhida = CORES[0];
  var inicioSessao = Date.now();

  function $(id) { return document.getElementById(id); }
  function guardar(k, v) { try { localStorage.setItem('ne:' + k, v); } catch (e) {} }
  function lembrar(k) { try { return localStorage.getItem('ne:' + k); } catch (e) { return null; } }

  var PALAVRAS = ['lua', 'sol', 'mel', 'estrela', 'cafe', 'nuvem', 'chuva', 'gato', 'mar', 'bolo', 'fogo', 'neve'];
  function sortearCodigo() {
    var a = PALAVRAS[Math.floor(Math.random() * PALAVRAS.length)];
    var b = PALAVRAS[Math.floor(Math.random() * PALAVRAS.length)];
    return a + '-e-' + b + '-' + (10 + Math.floor(Math.random() * 89));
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
    var nome = $('nome').value.trim() || 'alguem';
    var sala = net.limpaCodigo($('sala').value);
    var servidor = $('peerhost').value.trim();
    if (!sala) { $('gate-status').textContent = 'escolha um codigo de sala'; return; }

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
        $('gate-status').textContent = 'nao deu: ' + (e && (e.message || e.type) ? (e.message || e.type) : 'erro') +
          ' — tente de novo ou troque o codigo da sala.';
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
    contador();

    NE.chat.sistema('você entrou como ' + net.eu.nome + ' (sala ' + net.sala + ')');
    NE.chat.sistema('mande o link desta página para a outra pessoa — o código já vai nele');

    bus.on('net:conectado', function () {
      pill('online', 'conectados');
      NE.chat.sistema('💞 vocês dois estão na sala');
    });
    bus.on('net:par', function (p) { pill('online', 'com ' + p.nome); });
    bus.on('net:desconectado', function () {
      pill('esperando', 'esperando…');
      NE.chat.sistema('a outra pessoa saiu — a página tenta reconectar sozinha');
      document.getElementById('remoto').srcObject = null;
      document.getElementById('rotulo-remoto').textContent = 'esperando';
    });
    bus.on('net:aviso', function (txt) { NE.chat.sistema(txt); });

    $('sair').addEventListener('click', function () {
      if (!confirm('Sair da sala?')) return;
      net.sairDaSala();
      location.reload();
    });

    pill('esperando', 'esperando o par…');
  }

  function pill(classe, texto) {
    var p = $('pill');
    p.className = 'pill ' + classe;
    p.textContent = texto;
  }

  function abas() {
    document.querySelectorAll('.tab').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('.tab').forEach(function (x) { x.classList.remove('ativo'); });
        document.querySelectorAll('.view').forEach(function (v) { v.classList.remove('ativo'); });
        b.classList.add('ativo');
        $('view-' + b.dataset.view).classList.add('ativo');
      });
    });
  }

  function midia() {
    var vLocal = $('local'), vRemoto = $('remoto'), rot = $('rotulo-remoto');
    var btns = { tela: $('btn-tela'), cam: $('btn-cam'), mic: $('btn-mic') };

    function marcar(modo) {
      Object.keys(btns).forEach(function (k) { btns[k].classList.toggle('ativo', k === modo); });
      $('btn-parar').classList.toggle('hidden', !modo);
    }

    Object.keys(btns).forEach(function (modo) {
      btns[modo].addEventListener('click', function () {
        if (net.modoMidia === modo) { net.pararMidia(); return; }
        net.compartilhar(modo).catch(function (e) {
          NE.chat.sistema('nao consegui: ' + (e && e.message ? e.message : 'permissao negada'));
        });
      });
    });

    $('btn-parar').addEventListener('click', function () { net.pararMidia(); });

    bus.on('midia:local', function (d) {
      vLocal.srcObject = d.stream || null;
      marcar(d.modo);
      if (d.modo) NE.chat.sistema('você começou a transmitir ' +
        (d.modo === 'tela' ? 'a tela' : d.modo === 'cam' ? 'a câmera' : 'o microfone'));
    });

    bus.on('midia:remota', function (d) {
      vRemoto.srcObject = d.stream || null;
      if (d.stream) {
        vRemoto.play().catch(function () {});
        rot.textContent = ((net.par && net.par.nome) || 'ele') + ' transmitindo';
      } else {
        rot.textContent = 'esperando';
      }
    });

    bus.on('msg:midia', function (d) {
      if (d.modo) {
        NE.chat.sistema(((net.par && net.par.nome) || 'ele') + ' está transmitindo ' +
          (d.modo === 'tela' ? 'a tela' : d.modo === 'cam' ? 'a câmera' : 'o microfone'));
      } else {
        $('remoto').srcObject = null;
        rot.textContent = 'esperando';
      }
    });
  }

  function contador() {
    var el = $('contador');
    var desde = Number(lembrar('desde') || Date.now());
    setInterval(function () {
      var dias = Math.floor((Date.now() - desde) / 86400000);
      var min = Math.floor((Date.now() - inicioSessao) / 60000);
      el.textContent = '💞 ' + (dias > 0 ? dias + (dias === 1 ? ' dia' : ' dias') + ' de cantinho · ' : '') +
        'juntos aqui há ' + (min < 1 ? 'pouquinho' : min + (min === 1 ? ' minuto' : ' minutos'));
    }, 10000);
    el.textContent = '💞 nosso cantinho';
  }

  document.addEventListener('DOMContentLoaded', montarGate);
})(window);

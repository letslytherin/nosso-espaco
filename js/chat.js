/* ============================================================
   chat.js - mensagens, "esta digitando" e reacoes voadoras
   ============================================================ */
(function (global) {
  'use strict';
  var NE = global.NE = global.NE || {};
  var bus = NE.bus, net = NE.net;

  var elMsgs, elForm, elTexto, elDigitando, elVoadores;
  var timerDigitando = null, ultimoAviso = 0;

  function escapar(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function linkar(s) {
    return escapar(s).replace(/(https?:\/\/[^\s]+)/g, function (u) {
      return '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + u + '</a>';
    });
  }

  function bolha(classe, quem, texto) {
    var div = document.createElement('div');
    div.className = 'msg ' + classe;
    var corpo = classe === 'sistema' ? escapar(texto) : linkar(texto);
    div.innerHTML = (quem ? '<span class="quem">' + escapar(quem) + '</span>' : '') + corpo;
    elMsgs.appendChild(div);
    elMsgs.scrollTop = elMsgs.scrollHeight;
    while (elMsgs.children.length > 400) elMsgs.removeChild(elMsgs.firstChild);
  }

  var chat = {
    sistema: function (txt) { bolha('sistema', '', txt); },

    enviar: function (texto) {
      texto = String(texto || '').trim();
      if (!texto) return;
      // comando local: mostra o estado da conexao de video sem enviar nada
      if (texto === '/diag' || texto === '/diagnostico') {
        chat.sistema('— diagnóstico —');
        NE.net.diagnostico().then(function (txt) {
          String(txt).split(String.fromCharCode(10)).forEach(function (l) { chat.sistema(l); });
        });
        return;
      }
      bolha('eu', net.eu.nome, texto);
      net.enviar({ t: 'chat', texto: texto });
      bus.emit('chat:meu', { texto: texto });
    },

    reagir: function (emoji) {
      chat.voar(emoji);
      net.enviar({ t: 'reacao', e: emoji });
    },

    voar: function (emoji) {
      var s = document.createElement('span');
      s.className = 'voador';
      s.textContent = emoji;
      s.style.left = (10 + Math.random() * 75) + 'vw';
      s.style.bottom = (8 + Math.random() * 18) + 'vh';
      elVoadores.appendChild(s);
      setTimeout(function () { s.remove(); }, 2700);
    },

    iniciar: function () {
      elMsgs = document.getElementById('mensagens');
      elForm = document.getElementById('form-chat');
      elTexto = document.getElementById('texto');
      elDigitando = document.getElementById('digitando');
      elVoadores = document.getElementById('voadores');

      elForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        chat.enviar(elTexto.value);
        elTexto.value = '';
      });

      elTexto.addEventListener('input', function () {
        var agora = Date.now();
        if (agora - ultimoAviso > 1500) {
          ultimoAviso = agora;
          net.enviar({ t: 'digitando' });
        }
      });

      document.querySelectorAll('.reacoes button').forEach(function (b) {
        b.addEventListener('click', function () { chat.reagir(b.dataset.r); });
      });

      bus.on('msg:chat', function (d) {
        bolha('ele', (net.par && net.par.nome) || 'ele', String(d.texto || '').slice(0, 500));
        bus.emit('chat:dele', { texto: d.texto });
      });

      bus.on('msg:reacao', function (d) { chat.voar(String(d.e || '❤️').slice(0, 4)); });

      bus.on('msg:digitando', function () {
        elDigitando.textContent = ((net.par && net.par.nome) || 'ele') + ' esta digitando…';
        clearTimeout(timerDigitando);
        timerDigitando = setTimeout(function () { elDigitando.textContent = ''; }, 2500);
      });
    }
  };

  NE.chat = chat;
})(window);

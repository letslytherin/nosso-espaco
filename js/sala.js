/* ============================================================
   sala.js - o "quartinho" estilo Habbo: dois avatares que andam,
   moveis, balao de fala e emotes. Tudo em canvas 2D.
   ============================================================ */
(function (global) {
  'use strict';
  var NE = global.NE = global.NE || {};
  var bus = NE.bus, net = NE.net;

  var COLS = 16, LINS = 10, T = 60;           // grade e tamanho do tile
  var cv, ctx, raf = null;

  var moveis = [
    { e: '🛋️', x: 2, y: 2, w: 2, bloqueia: true,  nome: 'sofa' },
    { e: '📺', x: 7, y: 0, w: 2, bloqueia: true,  nome: 'tv' },
    { e: '🪴', x: 0, y: 0, w: 1, bloqueia: true,  nome: 'planta' },
    { e: '🛏️', x: 13, y: 1, w: 2, bloqueia: true, nome: 'cama' },
    { e: '🪞', x: 15, y: 5, w: 1, bloqueia: true, nome: 'espelho' },
    { e: '🍿', x: 6, y: 4, w: 1, bloqueia: false, nome: 'pipoca' },
    { e: '🎧', x: 9, y: 4, w: 1, bloqueia: false, nome: 'fone' },
    { e: '🕯️', x: 11, y: 6, w: 1, bloqueia: false, nome: 'vela' },
    { e: '🐱', x: 3, y: 7, w: 1, bloqueia: false, nome: 'gato' },
    { e: '🪟', x: 4, y: 0, w: 1, bloqueia: true,  nome: 'janela' },
    { e: '🧸', x: 1, y: 8, w: 1, bloqueia: false, nome: 'urso' },
    { e: '🖼️', x: 10, y: 0, w: 1, bloqueia: true, nome: 'quadro' }
  ];

  function bloqueado(x, y) {
    if (x < 0 || y < 0 || x >= COLS || y >= LINS) return true;
    return moveis.some(function (m) {
      return m.bloqueia && y === m.y && x >= m.x && x < m.x + m.w;
    });
  }

  function novoAvatar(tx, ty, cor, nome) {
    return { tx: tx, ty: ty, px: tx * T, py: ty * T, cor: cor, nome: nome, bolha: '', ate: 0, emote: '', visivel: false };
  }

  var eu = novoAvatar(5, 6, '#ff6fae', 'você');
  var par = novoAvatar(10, 6, '#9b7bff', 'ele');
  var alvo = null, ultimoPasso = 0;

  function andar(dx, dy) {
    var nx = eu.tx + dx, ny = eu.ty + dy;
    if (bloqueado(nx, ny)) return;
    if (par.visivel && par.tx === nx && par.ty === ny) return;
    eu.tx = nx; eu.ty = ny;
    net.enviar({ t: 'pos', x: nx, y: ny });
  }

  function passoParaAlvo(agora) {
    if (!alvo || agora - ultimoPasso < 150) return;
    var dx = Math.sign(alvo.x - eu.tx), dy = Math.sign(alvo.y - eu.ty);
    if (!dx && !dy) { alvo = null; return; }
    ultimoPasso = agora;
    if (dx && !bloqueado(eu.tx + dx, eu.ty)) andar(dx, 0);
    else if (dy && !bloqueado(eu.tx, eu.ty + dy)) andar(0, dy);
    else alvo = null;
  }

  /* ---------------- desenho ---------------- */
  function piso() {
    for (var y = 0; y < LINS; y++) {
      for (var x = 0; x < COLS; x++) {
        var par2 = (x + y) % 2 === 0;
        ctx.fillStyle = par2 ? '#2b2042' : '#271c3c';
        ctx.fillRect(x * T, y * T, T, T);
      }
    }
    // parede de cima
    var g = ctx.createLinearGradient(0, 0, 0, T);
    g.addColorStop(0, 'rgba(155,123,255,.30)');
    g.addColorStop(1, 'rgba(155,123,255,.03)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, COLS * T, T);
    // tapete
    ctx.fillStyle = 'rgba(255,111,174,.14)';
    ctx.beginPath();
    ctx.ellipse(8 * T, 5.6 * T, 3.4 * T, 1.8 * T, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function desenharMoveis() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    moveis.forEach(function (m) {
      ctx.font = Math.round(T * (m.w > 1 ? 1.25 : 0.9)) + 'px "Segoe UI Emoji",sans-serif';
      ctx.fillText(m.e, (m.x + m.w / 2) * T, (m.y + 0.55) * T);
    });
  }

  function desenharAvatar(a, agora) {
    var cx = a.px + T / 2, base = a.py + T * 0.95;
    var pulo = a.emote === 'dancar' ? Math.abs(Math.sin(agora / 160)) * 10 : 0;
    base -= pulo;

    // sombra
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath();
    ctx.ellipse(cx, a.py + T * 0.96, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // corpo
    ctx.fillStyle = a.cor;
    ctx.beginPath();
    ctx.moveTo(cx - 13, base);
    ctx.quadraticCurveTo(cx - 15, base - 30, cx, base - 32);
    ctx.quadraticCurveTo(cx + 15, base - 30, cx + 13, base);
    ctx.closePath();
    ctx.fill();

    // cabeca
    ctx.fillStyle = '#ffd9bf';
    ctx.beginPath();
    ctx.arc(cx, base - 42, 12, 0, Math.PI * 2);
    ctx.fill();
    // cabelo
    ctx.fillStyle = a.cor;
    ctx.beginPath();
    ctx.arc(cx, base - 46, 12, Math.PI, Math.PI * 2);
    ctx.fill();
    // olhinhos
    ctx.fillStyle = '#2b1b33';
    ctx.beginPath(); ctx.arc(cx - 4.5, base - 41, 1.8, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 4.5, base - 41, 1.8, 0, 7); ctx.fill();
    // boquinha
    ctx.strokeStyle = '#b4607a'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(cx, base - 37, 3.2, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();

    // nome
    ctx.font = '600 12px "Segoe UI",sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,.5)';
    var larg = ctx.measureText(a.nome).width + 10;
    ctx.fillRect(cx - larg / 2, base + 2, larg, 16);
    ctx.fillStyle = '#fff';
    ctx.fillText(a.nome, cx, base + 10);

    // emote
    if (a.emote === 'dancar') {
      ctx.font = '22px "Segoe UI Emoji",sans-serif';
      ctx.fillText('🎶', cx + 24, base - 46 - pulo);
    }

    // balao de fala
    if (a.bolha && agora < a.ate) {
      var txt = a.bolha.length > 42 ? a.bolha.slice(0, 41) + '…' : a.bolha;
      ctx.font = '13px "Segoe UI",sans-serif';
      var w = ctx.measureText(txt).width + 18, h = 26;
      var bx = Math.min(Math.max(cx - w / 2, 4), COLS * T - w - 4);
      var by = base - 72;
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(bx, by, w, h, 10); ctx.fill(); }
      else ctx.fillRect(bx, by, w, h);
      ctx.beginPath();
      ctx.moveTo(cx - 5, by + h); ctx.lineTo(cx + 5, by + h); ctx.lineTo(cx, by + h + 7);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2b1b33';
      ctx.fillText(txt, bx + w / 2, by + h / 2);
    }
  }

  function quadro(agora) {
    passoParaAlvo(agora);
    [eu, par].forEach(function (a) {
      a.px += (a.tx * T - a.px) * 0.22;
      a.py += (a.ty * T - a.py) * 0.22;
    });

    ctx.clearRect(0, 0, cv.width, cv.height);
    piso();
    desenharMoveis();

    var lista = par.visivel ? [eu, par] : [eu];
    lista.sort(function (a, b) { return a.py - b.py; }).forEach(function (a) { desenharAvatar(a, agora); });

    if (!par.visivel) {
      ctx.font = '14px "Segoe UI",sans-serif';
      ctx.fillStyle = 'rgba(244,236,255,.45)';
      ctx.textAlign = 'center';
      ctx.fillText('esperando a outra pessoa entrar na sala…', cv.width / 2, cv.height - 16);
    }

    raf = requestAnimationFrame(quadro);
  }

  var sala = {
    falar: function (quem, texto) {
      var a = quem === 'eu' ? eu : par;
      a.bolha = String(texto || '');
      a.ate = Date.now() + 5000;
    },

    iniciar: function () {
      cv = document.getElementById('piso');
      ctx = cv.getContext('2d');
      eu.cor = net.eu.cor;
      eu.nome = net.eu.nome;
      if (net.eu.lado === 'b') { eu.tx = 10; eu.ty = 6; eu.px = 10 * T; eu.py = 6 * T; }

      document.addEventListener('keydown', function (e) {
        if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
        var mapa = {
          ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
          w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
          W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0]
        };
        var m = mapa[e.key];
        if (!m) return;
        e.preventDefault();
        alvo = null;
        andar(m[0], m[1]);
      });

      cv.addEventListener('click', function (ev) {
        var r = cv.getBoundingClientRect();
        var x = Math.floor((ev.clientX - r.left) / r.width * COLS);
        var y = Math.floor((ev.clientY - r.top) / r.height * LINS);
        if (!bloqueado(x, y)) alvo = { x: x, y: y };
      });

      document.getElementById('dancar').addEventListener('click', function () {
        eu.emote = eu.emote === 'dancar' ? '' : 'dancar';
        net.enviar({ t: 'emote', e: eu.emote });
      });

      bus.on('msg:pos', function (d) {
        par.visivel = true;
        par.tx = Math.max(0, Math.min(COLS - 1, d.x | 0));
        par.ty = Math.max(0, Math.min(LINS - 1, d.y | 0));
      });
      bus.on('msg:emote', function (d) { par.emote = d.e === 'dancar' ? 'dancar' : ''; });
      bus.on('net:par', function (p) {
        par.visivel = true;
        par.nome = p.nome;
        par.cor = p.cor;
        net.enviar({ t: 'pos', x: eu.tx, y: eu.ty });
      });
      bus.on('net:desconectado', function () { par.visivel = false; });
      bus.on('chat:meu', function (d) { sala.falar('eu', d.texto); });
      bus.on('chat:dele', function (d) { sala.falar('par', d.texto); });

      if (!raf) raf = requestAnimationFrame(quadro);
    }
  };

  NE.sala = sala;
})(window);

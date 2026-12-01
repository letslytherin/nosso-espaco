/* ============================================================
   sala.js - a sala em pixel art, vista de cima.
   Tudo e desenhado num canvas pequeno (320x192) e ampliado sem
   suavizacao, entao cada ponto vira um pixel quadrado de verdade.
   ============================================================ */
(function (global) {
  'use strict';
  var NE = global.NE = global.NE || {};
  var bus = NE.bus, net = NE.net;

  var T = 16;                 // tamanho do tile em pixels
  var COLS = 20, LINS = 12;   // grade
  var PAREDE = 3;             // linhas de parede no topo
  var LARG = COLS * T, ALT = LINS * T;
  var ESCALA = 4;

  var cv, ctx, mini, fctx, cenario, raf = null, hover = null;

  /* ---------------- paleta fria ---------------- */
  var P = {
    paredeAlta: '#2d3a4a', parede: '#3b4b5f', paredePapel: '#47596f',
    rodape: '#4e6178', rodapeLuz: '#5f7489',
    pisoA: '#2f3742', pisoB: '#2d3540', pisoLinha: '#262d36', pisoMancha: '#333c47',
    madEsc: '#39424f', mad: '#4a5565',
    metal: '#1d242e', tela: '#6ea0d8', telaEsc: '#38516e',
    tecido: '#4a6e9c', branco: '#c9d6e4',
    verde: '#5d7a68', verdeEsc: '#455c50', vidro: '#55708f'
  };

  var TRACO = '#1b222b';
  function px(x, y, w, h, cor) { fctx.fillStyle = cor; fctx.fillRect(x, y, w, h); }
  /* contorno escuro e sombrinha no chao: o que da o ar de pixel art de jogo */
  function bloco(x, y, w, h) {
    px(x - 1, y - 1, w + 2, h + 2, TRACO);
    px(x - 1, y + h + 1, w + 2, 2, 'rgba(0,0,0,.22)');
  }

  /* ---------------- cenario ---------------- */
  function desenharParede() {
    px(0, 0, LARG, PAREDE * T, P.parede);
    px(0, 0, LARG, 6, P.paredeAlta);
    for (var y = 10; y < PAREDE * T - 8; y += 8) {
      for (var x = (y % 16 === 0 ? 4 : 10); x < LARG; x += 12) px(x, y, 2, 2, P.paredePapel);
    }
    px(0, PAREDE * T - 6, LARG, 4, P.rodape);
    px(0, PAREDE * T - 6, LARG, 1, P.rodapeLuz);
    px(0, PAREDE * T - 2, LARG, 2, '#232b35');
  }

  function janela(tx) {
    var x = tx * T, y = 8;
    px(x - 3, y - 3, 54, 32, TRACO);
    px(x - 2, y - 2, 52, 30, '#67788c');
    px(x, y, 48, 26, P.vidro);
    px(x, y, 48, 13, '#5f7c9c');
    px(x + 23, y, 2, 26, '#4d5a6b');
    px(x, y + 12, 48, 2, '#4d5a6b');
    px(x + 3, y + 3, 10, 6, '#7a97b8');
    px(x - 4, y + 26, 56, 3, '#5a6878');
  }

  function quadroParede(tx, tipo) {
    var x = tx * T, y = 11;
    px(x - 1, y - 1, 22, 26, TRACO);
    px(x, y, 20, 24, '#6a7a8c');
    px(x + 2, y + 2, 16, 20, tipo === 1 ? '#3d5a7a' : '#4a5a52');
    if (tipo === 1) {
      px(x + 4, y + 13, 12, 7, '#2f4a68');
      px(x + 7, y + 6, 6, 6, '#8fb0d4');
    } else {
      px(x + 5, y + 14, 10, 6, '#3d5247');
      px(x + 9, y + 5, 2, 10, '#6d8a76');
      px(x + 6, y + 8, 8, 3, '#6d8a76');
    }
  }

  function luminaria(tx) {
    var x = tx * T, y = 16;
    px(x + 7, y, 2, 6, '#4d5a6b');
    px(x + 2, y + 6, 12, 7, '#b7c6d8');
    px(x + 3, y + 13, 10, 2, '#8fa0b4');
  }

  function desenharPiso() {
    for (var ty = PAREDE; ty < LINS; ty++) {
      for (var tx = 0; tx < COLS; tx++) {
        px(tx * T, ty * T, T, T, (tx + ty) % 2 === 0 ? P.pisoA : P.pisoB);
      }
    }
    for (var y = PAREDE * T; y < ALT; y += T) {
      px(0, y, LARG, 1, P.pisoLinha);
      for (var x = ((y / T) % 2 === 0 ? 0 : T); x < LARG; x += T * 2) px(x, y, 1, T, P.pisoLinha);
    }
    [[40, 80], [120, 150], [210, 70], [280, 130], [70, 170], [180, 110], [300, 62]].forEach(function (p) {
      px(p[0], p[1], 6, 3, P.pisoMancha);
      px(p[0] + 2, p[1] - 2, 3, 2, P.pisoMancha);
    });
  }

  /* ---------------- moveis ---------------- */
  function tapete(tx, ty, w, h) {
    var x = tx * T, y = ty * T, lw = w * T, lh = h * T;
    px(x - 1, y - 1, lw + 2, lh + 2, '#2b3c52');
    px(x, y, lw, lh, '#3f5a7d');
    px(x + 2, y + 2, lw - 4, lh - 4, '#47658a');
    px(x + 5, y + 5, lw - 10, lh - 10, '#3f5a7d');
    for (var i = x + 8; i < x + lw - 10; i += 10) {
      for (var j = y + 8; j < y + lh - 10; j += 8) px(i, j, 5, 4, '#4e6f96');
    }
  }

  function sofa(tx, ty, w) {
    var x = tx * T, y = ty * T, lw = w * T;
    bloco(x - 3, y, lw + 6, 27);
    px(x, y, lw, 10, '#405c84');
    px(x + 2, y + 2, lw - 4, 6, '#4a6e9c');
    px(x, y + 10, lw, 14, '#44658f');
    for (var i = 0; i < w; i++) px(x + 3 + i * T, y + 12, T - 6, 9, '#4f74a3');
    px(x - 3, y + 6, 5, 18, '#3b587f');
    px(x + lw - 2, y + 6, 5, 18, '#3b587f');
    px(x, y + 24, lw, 3, '#2f455f');
  }

  function mesaCentro(tx, ty) {
    var x = tx * T, y = ty * T;
    bloco(x, y + 4, 30, 18);
    px(x, y + 4, 30, 14, P.mad);
    px(x + 1, y + 5, 28, 5, '#56637a');
    px(x + 2, y + 18, 4, 4, P.madEsc);
    px(x + 24, y + 18, 4, 4, P.madEsc);
    px(x + 9, y + 1, 5, 5, '#7f93ad');
    px(x + 17, y + 2, 7, 4, '#8aa0bb');
  }

  function tvRack(tx, ty) {
    var x = tx * T, y = ty * T;
    bloco(x, y + 18, 44, 10);
    bloco(x + 4, y - 4, 36, 24);
    px(x, y + 18, 44, 10, P.mad);
    px(x + 2, y + 20, 40, 3, '#56637a');
    px(x + 4, y - 4, 36, 24, P.metal);
    px(x + 6, y - 2, 32, 19, P.telaEsc);
    px(x + 7, y - 1, 30, 10, P.tela);
    px(x + 7, y - 1, 13, 10, '#8dbaea');
    px(x + 18, y + 20, 8, 2, '#2a323d');
  }

  function cama(tx, ty) {
    var x = tx * T, y = ty * T;
    bloco(x, y, 44, 60);
    px(x, y, 44, 6, P.madEsc);
    px(x + 1, y + 1, 42, 3, '#515d70');
    px(x, y + 6, 44, 54, P.mad);
    px(x + 2, y + 8, 40, 50, '#5a6a80');
    px(x + 4, y + 10, 16, 10, P.branco);
    px(x + 23, y + 10, 16, 10, P.branco);
    px(x + 2, y + 24, 40, 34, P.tecido);
    px(x + 2, y + 24, 40, 3, '#5b82b4');
    for (var i = 0; i < 4; i++) px(x + 6 + i * 10, y + 30, 6, 22, '#4269a0');
  }

  function estante(tx, ty) {
    var x = tx * T, y = ty * T;
    bloco(x, y - 22, 34, 46);
    px(x, y - 22, 34, 46, P.madEsc);
    px(x + 2, y - 20, 30, 42, '#434d5d');
    var cores = ['#6ea0d8', '#7ea6c4', '#8d97a6', '#5f7f9e', '#a9b6c6'];
    [0, 14, 28].forEach(function (dy, k) {
      px(x + 3, y - 19 + dy, 28, 12, '#39424f');
      for (var i = 0; i < 7; i++) {
        if ((i + k) % 5 === 3) continue;
        px(x + 4 + i * 4, y - 18 + dy, 3, 10, cores[(i + k) % cores.length]);
      }
    });
    px(x, y + 22, 34, 3, '#2d3540');
  }

  function planta(tx, ty) {
    var x = tx * T, y = ty * T;
    bloco(x + 4, y + 12, 12, 10);
    px(x + 4, y + 12, 12, 10, '#55606f');
    px(x + 5, y + 13, 10, 3, '#616d7e');
    px(x + 8, y + 2, 3, 11, P.verdeEsc);
    px(x + 2, y + 2, 7, 5, P.verde);
    px(x + 10, y, 7, 5, P.verde);
    px(x + 4, y + 7, 6, 4, P.verde);
    px(x + 11, y + 6, 6, 4, P.verdeEsc);
  }

  function abajurChao(tx, ty) {
    var x = tx * T, y = ty * T;
    bloco(x + 1, y - 2, 14, 27);
    px(x + 6, y + 6, 3, 16, '#4d5a6b');
    px(x + 2, y + 22, 11, 3, '#444f5e');
    px(x + 1, y - 2, 14, 9, '#b7c6d8');
    px(x + 2, y - 1, 12, 4, '#d3dde8');
  }

  function comoda(tx, ty) {
    var x = tx * T, y = ty * T;
    bloco(x, y + 2, 32, 20);
    px(x, y + 2, 32, 20, P.mad);
    px(x + 1, y + 3, 30, 4, '#56637a');
    px(x + 3, y + 9, 26, 5, '#3f4958');
    px(x + 3, y + 16, 26, 5, '#3f4958');
    px(x + 14, y + 10, 4, 2, '#7f8ea2');
    px(x + 14, y + 17, 4, 2, '#7f8ea2');
    px(x + 6, y - 4, 7, 6, '#7ea6c4');
  }

  var MOVEIS = [
    { d: function () { tapete(6, 8, 5, 3); }, blocos: [] },
    { d: function () { estante(1, 4); }, blocos: [[1, 3], [2, 3], [1, 4], [2, 4]] },
    { d: function () { tvRack(5, 3); }, blocos: [[5, 3], [6, 3], [7, 3], [5, 4], [6, 4], [7, 4]] },
    { d: function () { cama(14, 3); }, blocos: [[14, 3], [15, 3], [16, 3], [14, 4], [15, 4], [16, 4], [14, 5], [15, 5], [16, 5], [14, 6], [15, 6], [16, 6]] },
    { d: function () { sofa(3, 8, 3); }, blocos: [[3, 8], [4, 8], [5, 8], [3, 9], [4, 9], [5, 9]] },
    { d: function () { mesaCentro(7, 9); }, blocos: [[7, 9], [8, 9]] },
    { d: function () { planta(18, 4); }, blocos: [[18, 4]] },
    { d: function () { abajurChao(12, 9); }, blocos: [[12, 9]] },
    { d: function () { comoda(17, 10); }, blocos: [[17, 10], [18, 10]] }
  ];

  var bloqueio = {};
  MOVEIS.forEach(function (m) { m.blocos.forEach(function (b) { bloqueio[b[0] + ',' + b[1]] = true; }); });

  function bloqueado(x, y) {
    if (x < 0 || y < PAREDE || x >= COLS || y >= LINS) return true;
    return !!bloqueio[x + ',' + y];
  }

  /* ---------------- avatares ---------------- */
  function novoAvatar(tx, ty, cor, nome) {
    return { tx: tx, ty: ty, fx: tx, fy: ty, cor: cor, nome: nome, bolha: '', ate: 0, emote: '', visivel: false, passo: 0 };
  }
  var eu = novoAvatar(8, 7, '#6ea0d8', 'você');
  var par = novoAvatar(11, 7, '#7ea6c4', '');
  var alvo = null, ultimoPasso = 0;

  function tom(hex, f) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.min(255, ((n >> 16) & 255) * f);
    var g = Math.min(255, ((n >> 8) & 255) * f);
    var b = Math.min(255, (n & 255) * f);
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }

  function sprite(a, agora) {
    var x = Math.round(a.fx * T) + 2;
    var y = Math.round(a.fy * T) - 5;
    var dancando = a.emote === 'dancar';
    var bal = dancando ? (Math.floor(agora / 180) % 2) : (a.passo % 2);
    if (dancando) y -= bal;

    var pele = '#d8b79b', peleEsc = '#b1917a';
    var cabelo = tom(a.cor, .42);

    // sombra no chao
    px(x + 2, y + 19, 9, 2, 'rgba(0,0,0,.3)');
    px(x + 3, y + 21, 7, 1, 'rgba(0,0,0,.18)');

    // contorno geral
    px(x + 1, y + 1, 11, 20, TRACO);

    // pernas e sapatos
    px(x + 3, y + 14, 3, 4, '#3c4757');
    px(x + 7, y + 14, 3, 4, '#3c4757');
    px(x + 3, y + 18, 3, 2, '#2a323d');
    px(x + 7, y + 18 - (bal ? 1 : 0), 3, 2, '#2a323d');

    // tronco
    px(x + 2, y + 8, 9, 6, a.cor);
    px(x + 2, y + 8, 9, 1, tom(a.cor, 1.3));
    px(x + 2, y + 13, 9, 1, tom(a.cor, .72));
    // bracos
    px(x + 1, y + 9, 1, 4, tom(a.cor, .8));
    px(x + 11, y + 9, 1, 4, tom(a.cor, .8));
    px(x + 1, y + 13, 1, 1, pele);
    px(x + 11, y + 13, 1, 1, pele);

    // cabeca
    px(x + 3, y + 3, 7, 6, pele);
    px(x + 3, y + 8, 7, 1, peleEsc);
    // cabelo
    px(x + 2, y + 1, 9, 3, cabelo);
    px(x + 2, y + 4, 1, 4, cabelo);
    px(x + 10, y + 4, 1, 4, cabelo);
    px(x + 3, y + 4, 2, 1, cabelo);
    // rosto
    px(x + 4, y + 5, 1, 2, '#2b2f36');
    px(x + 8, y + 5, 1, 2, '#2b2f36');
    px(x + 6, y + 7, 2, 1, peleEsc);

    if (dancando) {
      px(x + 13, y + (bal ? 2 : 4), 1, 4, '#8dbaea');
      px(x + 14, y + (bal ? 5 : 7), 2, 1, '#8dbaea');
    }
  }

  /* ---------------- textos (alta resolucao) ---------------- */
  function arredondado(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function etiquetas(a, agora) {
    var cx = (a.fx * T + T / 2) * ESCALA;
    var topo = (a.fy * T - 2) * ESCALA;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '500 13px ui-sans-serif,"Segoe UI",sans-serif';
    var w = ctx.measureText(a.nome).width + 14;
    ctx.fillStyle = 'rgba(14,17,22,.8)';
    arredondado(cx - w / 2, topo + 76, w, 18, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(228,232,238,.9)';
    ctx.fillText(a.nome, cx, topo + 85.5);

    if (a.bolha && agora < a.ate) {
      var txt = a.bolha.length > 44 ? a.bolha.slice(0, 43) + '…' : a.bolha;
      ctx.font = '13px ui-sans-serif,"Segoe UI",sans-serif';
      var bw = Math.min(ctx.measureText(txt).width + 20, 320), bh = 26;
      var bx = Math.min(Math.max(cx - bw / 2, 6), cv.width - bw - 6);
      var by = Math.max(topo - 30, 4);
      ctx.fillStyle = 'rgba(232,236,242,.97)';
      arredondado(bx, by, bw, bh, 7);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 5, by + bh - 1); ctx.lineTo(cx + 5, by + bh - 1); ctx.lineTo(cx, by + bh + 6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#161b22';
      ctx.fillText(txt, bx + bw / 2, by + bh / 2);
    }
  }

  /* ---------------- movimento ---------------- */
  function andar(dx, dy) {
    var nx = eu.tx + dx, ny = eu.ty + dy;
    if (bloqueado(nx, ny)) return;
    if (par.visivel && par.tx === nx && par.ty === ny) return;
    eu.tx = nx; eu.ty = ny; eu.passo++;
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

  /* ---------------- laco ---------------- */
  function loop(agora) {
    passoParaAlvo(agora);
    [eu, par].forEach(function (a) {
      a.fx += (a.tx - a.fx) * 0.25;
      a.fy += (a.ty - a.fy) * 0.25;
    });

    fctx.clearRect(0, 0, LARG, ALT);
    fctx.drawImage(cenario, 0, 0);
    if (hover && !bloqueado(hover.x, hover.y)) {
      fctx.fillStyle = 'rgba(110,160,216,.22)';
      fctx.fillRect(hover.x * T + 1, hover.y * T + 1, T - 2, T - 2);
    }
    var lista = par.visivel ? [eu, par] : [eu];
    lista.sort(function (a, b) { return a.fy - b.fy; }).forEach(function (a) { sprite(a, agora); });

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(mini, 0, 0, LARG, ALT, 0, 0, cv.width, cv.height);

    lista.forEach(function (a) { etiquetas(a, agora); });
    if (!par.visivel) {
      ctx.font = '13px ui-sans-serif,"Segoe UI",sans-serif';
      ctx.fillStyle = 'rgba(139,150,166,.6)';
      ctx.textAlign = 'center';
      ctx.fillText('a sala está esperando a outra pessoa', cv.width / 2, cv.height - 18);
    }

    raf = requestAnimationFrame(loop);
  }

  function tileDoEvento(ev) {
    var r = cv.getBoundingClientRect();
    return {
      x: Math.floor((ev.clientX - r.left) / r.width * COLS),
      y: Math.floor((ev.clientY - r.top) / r.height * LINS)
    };
  }

  var sala = {
    falar: function (quem, texto) {
      var a = quem === 'eu' ? eu : par;
      a.bolha = String(texto || '');
      a.ate = Date.now() + 5200;
    },

    iniciar: function () {
      cv = document.getElementById('piso');
      cv.width = LARG * ESCALA;
      cv.height = ALT * ESCALA;
      ctx = cv.getContext('2d');

      mini = document.createElement('canvas');
      mini.width = LARG; mini.height = ALT;
      fctx = mini.getContext('2d');

      // cenario fixo: desenhado uma unica vez
      cenario = document.createElement('canvas');
      cenario.width = LARG; cenario.height = ALT;
      var guarda = fctx;
      fctx = cenario.getContext('2d');
      desenharParede();
      janela(8);
      quadroParede(3, 1);
      quadroParede(13, 2);
      luminaria(6);
      luminaria(16);
      desenharPiso();
      MOVEIS.forEach(function (m) { m.d(); });
      fctx = guarda;

      eu.cor = net.eu.cor;
      eu.nome = net.eu.nome;
      if (net.eu.lado === 'b') { eu.tx = eu.fx = 11; par.tx = par.fx = 8; }

      document.addEventListener('keydown', function (e) {
        if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
        if (!document.getElementById('view-sala').classList.contains('ativo')) return;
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

      cv.addEventListener('mousemove', function (ev) { hover = tileDoEvento(ev); });
      cv.addEventListener('mouseleave', function () { hover = null; });
      cv.addEventListener('click', function (ev) {
        var t = tileDoEvento(ev);
        if (!bloqueado(t.x, t.y)) alvo = t;
      });

      document.getElementById('dancar').addEventListener('click', function (e) {
        eu.emote = eu.emote === 'dancar' ? '' : 'dancar';
        e.currentTarget.classList.toggle('ativo', eu.emote === 'dancar');
        net.enviar({ t: 'emote', e: eu.emote });
      });

      bus.on('msg:pos', function (d) {
        par.visivel = true;
        par.tx = Math.max(0, Math.min(COLS - 1, d.x | 0));
        par.ty = Math.max(PAREDE, Math.min(LINS - 1, d.y | 0));
        par.passo++;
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

      if (!raf) raf = requestAnimationFrame(loop);
    }
  };

  NE.sala = sala;
})(window);

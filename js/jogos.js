/* ============================================================
   jogos.js - jogo da velha sincronizado + cartas de perguntas
   ============================================================ */
(function (global) {
  'use strict';
  var NE = global.NE = global.NE || {};
  var bus = NE.bus, net = NE.net;

  var elVelha, elStatus, elCarta;
  var tab = ['', '', '', '', '', '', '', '', ''];
  var vez = 'X';
  var meuSimbolo = 'X';

  var LINHAS = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];

  var CARTAS = [
    'Qual foi a melhor coisa que te aconteceu esta semana?',
    'Que música você está ouvindo sem parar ultimamente?',
    'Um filme que você assistiria de novo hoje mesmo.',
    'Café, chá, ou nenhum dos dois?',
    'Que lugar você quer conhecer um dia?',
    'Qual talento inútil você tem?',
    'Como é o seu domingo ideal?',
    'Praia ou montanha? E por quê?',
    'Qual série você largou no meio e nunca terminou?',
    'O que te faz rir sem falhar?',
    'Uma comida que você faz bem.',
    'Qual foi a última coisa que te surpreendeu?',
    'Você prefere planejar tudo ou improvisar?',
    'Que matéria você odiava na escola?',
    'Um livro, podcast ou vídeo que você recomendaria agora.',
    'Qual lugar da sua cidade você mais gosta?',
    'Se o dia tivesse uma hora a mais, o que você faria com ela?',
    'Qual presente você guardaria para sempre?',
    'O que você estava fazendo uma hora antes de entrar aqui?',
    'Qual é o pedido que você sempre repete no bar ou no café?',
    'Que jogo ou brincadeira marcou a sua infância?',
    'Qual habilidade você gostaria de aprender este ano?'
  ];

  function desenhar() {
    elVelha.innerHTML = '';
    tab.forEach(function (v, i) {
      var b = document.createElement('button');
      b.textContent = v === 'X' ? '✕' : v === 'O' ? '○' : '';
      b.className = v === 'X' ? 'x' : v === 'O' ? 'o' : '';
      b.disabled = !!v || !!vencedor() || vez !== meuSimbolo;
      b.addEventListener('click', function () { jogar(i, true); });
      elVelha.appendChild(b);
    });
    status();
  }

  function vencedor() {
    for (var i = 0; i < LINHAS.length; i++) {
      var l = LINHAS[i];
      if (tab[l[0]] && tab[l[0]] === tab[l[1]] && tab[l[1]] === tab[l[2]]) return tab[l[0]];
    }
    return tab.every(function (c) { return c; }) ? 'empate' : null;
  }

  function status() {
    var v = vencedor();
    var meu = meuSimbolo === 'X' ? '✕' : '○';
    if (v === 'empate') elStatus.textContent = 'Empatou.';
    else if (v) elStatus.textContent = (v === meuSimbolo ? 'Você ganhou.' : 'Dessa vez foi do seu par.');
    else elStatus.textContent = (vez === meuSimbolo ? 'Sua vez (' + meu + ')' : 'Vez do seu par…');
  }

  function jogar(i, meu) {
    if (tab[i] || vencedor()) return;
    if (meu && vez !== meuSimbolo) return;
    tab[i] = vez;
    vez = vez === 'X' ? 'O' : 'X';
    desenhar();
    if (meu) net.enviar({ t: 'velha', i: i });
  }

  function novoJogo(meu) {
    tab = ['', '', '', '', '', '', '', '', ''];
    vez = 'X';
    desenhar();
    if (meu) net.enviar({ t: 'velha-novo' });
  }

  function mostrarCarta(i) {
    elCarta.textContent = CARTAS[i % CARTAS.length];
  }

  var jogos = {
    iniciar: function () {
      elVelha = document.getElementById('velha');
      elStatus = document.getElementById('velha-status');
      elCarta = document.getElementById('carta');
      meuSimbolo = net.eu.lado === 'a' ? 'X' : 'O';

      document.getElementById('velha-novo').addEventListener('click', function () { novoJogo(true); });
      document.getElementById('carta-nova').addEventListener('click', function () {
        var i = Math.floor(Math.random() * CARTAS.length);
        mostrarCarta(i);
        net.enviar({ t: 'carta', i: i });
        NE.chat.sistema(net.eu.nome + ' puxou uma pergunta');
      });

      bus.on('msg:velha', function (d) { jogar(d.i | 0, false); });
      bus.on('msg:velha-novo', function () { novoJogo(false); });
      bus.on('msg:carta', function (d) { mostrarCarta(d.i | 0); });

      desenhar();
    }
  };

  NE.jogos = jogos;
})(window);

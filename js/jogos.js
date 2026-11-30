/* ============================================================
   jogos.js - jogo da velha sincronizado + cartas de casal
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
    'Qual foi a primeira coisa que você pensou de mim?',
    'Conte uma coisa que te deu saudade hoje.',
    'Se a gente tivesse um dia inteiro junto amanhã, o que faríamos?',
    'Qual música te lembra de nós?',
    'Que mania minha você acha engraçada?',
    'Um lugar para onde você quer viajar comigo.',
    'Qual foi o nosso melhor momento até agora?',
    'Diga três coisas que você admira em mim.',
    'O que te deixa mais calmo quando o dia foi ruim?',
    'Como você imagina a nossa casa?',
    'Que comida você quer cozinhar comigo?',
    'Qual medo você ainda não me contou?',
    'O que eu faço que te faz sentir amado?',
    'Conte um sonho que você teve comigo.',
    'Qual filme a gente tem que assistir junto antes do fim do ano?',
    'Se eu estivesse aí agora, a primeira coisa que faríamos seria…',
    'Que apelido secreto você me daria?',
    'O que você quer que a gente faça diferente daqui pra frente?',
    'Qual mensagem minha você releu mais de uma vez?',
    'Descreva um dia perfeito de domingo a dois.'
  ];

  function desenhar() {
    elVelha.innerHTML = '';
    tab.forEach(function (v, i) {
      var b = document.createElement('button');
      b.textContent = v === 'X' ? '❌' : v === 'O' ? '⭕' : '';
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
    var meu = meuSimbolo === 'X' ? '❌' : '⭕';
    if (v === 'empate') elStatus.textContent = 'Empatou! 🤝';
    else if (v) elStatus.textContent = (v === meuSimbolo ? 'Você ganhou! 🎉' : 'Essa foi dele(a). 😤');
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
        NE.chat.sistema('🎴 ' + net.eu.nome + ' puxou uma carta');
      });

      bus.on('msg:velha', function (d) { jogar(d.i | 0, false); });
      bus.on('msg:velha-novo', function () { novoJogo(false); });
      bus.on('msg:carta', function (d) { mostrarCarta(d.i | 0); });

      desenhar();
    }
  };

  NE.jogos = jogos;
})(window);

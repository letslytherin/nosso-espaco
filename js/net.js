/* ============================================================
   net.js - conexao direta entre os dois navegadores (WebRTC)
   Nada passa por servidor nosso: o servidor de sinalizacao so
   apresenta um navegador ao outro. Depois disso e ponto a ponto.
   ============================================================ */
(function (global) {
  'use strict';

  /* ---------- barramento de eventos simples ---------- */
  var ouvintes = {};
  var bus = {
    on: function (nome, fn) {
      (ouvintes[nome] = ouvintes[nome] || []).push(fn);
    },
    emit: function (nome, dado) {
      (ouvintes[nome] || []).forEach(function (fn) {
        try { fn(dado); } catch (e) { console.error('[bus]', nome, e); }
      });
    }
  };

  var net = {
    eu: { nome: 'alguem', cor: '#ff6fae', lado: null },
    par: null,          // { nome, cor } quando o outro chega
    conectado: false,
    sala: '',
    peer: null,
    conn: null,
    idOutro: null,
    streamLocal: null,
    chamadaSaindo: null,
    chamadaEntrando: null,
    modoMidia: null     // 'tela' | 'cam' | 'mic' | null
  };

  function limpaCodigo(txt) {
    return String(txt || '')
      .toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 24);
  }

  /* ---------- entrar na sala ---------- */
  net.entrar = function (opcoes) {
    net.eu.nome = (opcoes.nome || 'alguem').slice(0, 18);
    net.eu.cor = opcoes.cor || '#ff6fae';
    net.sala = limpaCodigo(opcoes.sala);
    net.servidor = (opcoes.servidor || '').trim();

    if (!net.sala) return Promise.reject(new Error('codigo de sala invalido'));
    if (typeof global.Peer !== 'function') {
      return Promise.reject(new Error('a biblioteca PeerJS nao carregou (sem internet?)'));
    }

    // Quem chega primeiro fica com o lado "a"; o segundo vira "b" e liga para o "a".
    return tentarLado('a').catch(function (erro) {
      if (erro && erro.type === 'unavailable-id') return tentarLado('b');
      throw erro;
    });
  };

  /* STUN descobre o endereco publico de cada um. Quando a rede dos dois
     bloqueia a conexao direta, o TURN retransmite os pacotes (que seguem
     criptografados de ponta a ponta; o relay so repassa). */
  var ICE = {
    iceServers: [
      { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
      { urls: 'stun:global.stun.twilio.com:3478' },
      {
        urls: [
          'turn:openrelay.metered.ca:80',
          'turn:openrelay.metered.ca:443',
          'turn:openrelay.metered.ca:443?transport=tcp'
        ],
        username: 'openrelayproject',
        credential: 'openrelayproject'
      }
    ]
  };

  function opcoesPeer() {
    var o = { debug: 1, config: ICE };
    if (net.servidor) {
      var limpo = net.servidor.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
      var partes = limpo.split(':');
      o.host = partes[0];
      o.port = partes[1] ? Number(partes[1]) : 443;
      o.secure = o.port === 443;
      o.path = '/';
    }
    return o;
  }

  function tentarLado(lado) {
    return new Promise(function (resolve, reject) {
      var meuId = 'ne-' + net.sala + '-' + lado;
      var peer = new global.Peer(meuId, opcoesPeer());
      var resolvido = false;

      peer.on('open', function () {
        resolvido = true;
        net.peer = peer;
        net.eu.lado = lado;
        net.idOutro = 'ne-' + net.sala + '-' + (lado === 'a' ? 'b' : 'a');
        bus.emit('net:pronto', { lado: lado });

        peer.on('connection', function (c) { usarConexao(c); });
        peer.on('call', function (ch) { receberChamada(ch); });
        peer.on('disconnected', function () {
          bus.emit('net:aviso', 'reconectando ao servidor de sinalizacao…');
          try { peer.reconnect(); } catch (e) {}
        });
        peer.on('error', function (e) {
          if (e && e.type === 'peer-unavailable') return; // o outro ainda nao chegou
          bus.emit('net:aviso', 'erro: ' + (e && e.type ? e.type : e));
        });

        // o lado "b" chama o "a"; o "a" tambem tenta, para o caso de o outro
        // ja estar la quando entrarmos
        chamarOutro();
        setInterval(function () { if (!net.conectado) chamarOutro(); }, 4000);
        resolve(lado);
      });

      peer.on('error', function (e) {
        if (!resolvido) { try { peer.destroy(); } catch (x) {} reject(e); }
      });
    });
  }

  function chamarOutro() {
    if (!net.peer || net.conectado || !net.idOutro) return;
    var c = net.peer.connect(net.idOutro, { reliable: true });
    usarConexao(c);
  }

  function usarConexao(c) {
    if (!c) return;
    c.on('open', function () {
      // se ja existe uma conexao viva, fica com a primeira
      if (net.conn && net.conn.open && net.conn !== c) { try { c.close(); } catch (e) {} return; }
      net.conn = c;
      net.conectado = true;
      bus.emit('net:conectado', {});
      net.enviar({ t: 'ola', nome: net.eu.nome, cor: net.eu.cor });
      // se eu ja estava compartilhando algo, reenvia
      if (net.streamLocal) ligarMidia();
    });
    c.on('data', function (dados) {
      if (!dados || typeof dados !== 'object') return;
      if (dados.t === 'ola') {
        net.par = { nome: String(dados.nome || 'alguem').slice(0, 18), cor: dados.cor || '#9b7bff' };
        bus.emit('net:par', net.par);
        net.enviar({ t: 'ola2', nome: net.eu.nome, cor: net.eu.cor });
        return;
      }
      if (dados.t === 'ola2') {
        net.par = { nome: String(dados.nome || 'alguem').slice(0, 18), cor: dados.cor || '#9b7bff' };
        bus.emit('net:par', net.par);
        return;
      }
      if (dados.t === 'recebi') { net.chegou = true; }
      if (dados.t === 'semimagem' && net.streamLocal) {
        // nao derruba uma negociacao que ainda esta em andamento
        var est = net.pcMidia && net.pcMidia.iceConnectionState;
        var idade = Date.now() - (net.desdeChamada || 0);
        if (est === 'checking' && idade < 15000) {
          bus.emit('net:aviso', 'ainda negociando o vídeo com a outra ponta…');
          return;
        }
        if (idade < 8000) return;
        bus.emit('net:aviso', 'a imagem não chegou do outro lado; reenviando…');
        ligarMidia(true);
      }
      bus.emit('msg:' + dados.t, dados);
      bus.emit('msg', dados);
    });
    c.on('close', function () {
      if (net.conn === c) {
        net.conn = null;
        net.conectado = false;
        net.par = null;
        bus.emit('net:desconectado', {});
      }
    });
    c.on('error', function () {});
  }

  net.enviar = function (obj) {
    if (net.conn && net.conn.open) {
      try { net.conn.send(obj); return true; } catch (e) { return false; }
    }
    return false;
  };

  /* ---------- video / audio ---------- */
  net.compartilhar = function (modo) {
    var pedido;
    if (modo === 'tela') {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
        return Promise.reject(new Error('este navegador nao transmite tela'));
      }
      pedido = navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
    } else if (modo === 'cam') {
      pedido = navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    } else {
      pedido = navigator.mediaDevices.getUserMedia({ audio: true });
    }

    return pedido.then(function (stream) {
      net.pararMidia(true);
      net.streamLocal = stream;
      net.modoMidia = modo;
      stream.getTracks().forEach(function (t) {
        t.addEventListener('ended', function () { net.pararMidia(); });
      });
      bus.emit('midia:local', { stream: stream, modo: modo });
      ligarMidia();
      net.enviar({ t: 'midia', modo: modo });
      return stream;
    });
  };

  var tentativas = 0, timerTentativa = null;

  function ligarMidia(retentativa) {
    if (!net.peer || !net.idOutro || !net.streamLocal) return;
    if (!retentativa) tentativas = 0;
    net.chegou = false;
    try { if (net.chamadaSaindo) net.chamadaSaindo.close(); } catch (e) {}
    var ch = net.peer.call(net.idOutro, net.streamLocal);
    net.chamadaSaindo = ch;
    if (ch) {
      ch.on('stream', function (remoto) { bus.emit('midia:remota', { stream: remoto }); });
      ch.on('close', function () {});
      ch.on('error', function () { bus.emit('net:aviso', 'a transmissão não chegou do outro lado'); });
      vigiarConexao(ch);
    }

    // se o outro lado nao confirmar que recebeu, tenta de novo algumas vezes
    clearTimeout(timerTentativa);
    timerTentativa = setTimeout(function () {
      if (!net.streamLocal || net.chegou) return;
      if (tentativas++ < 3) {
        bus.emit('net:aviso', 'a confirmação não voltou; reenviando a transmissão…');
        ligarMidia(true);
      } else {
        bus.emit('net:aviso', 'a outra pessoa continua sem receber a imagem — peça para ela clicar em "Reconectar" na aba Transmissão');
      }
    }, 15000);
  }

  function receberChamada(ch) {
    try { if (net.chamadaEntrando) net.chamadaEntrando.close(); } catch (e) {}
    net.chamadaEntrando = ch;
    ch.answer(net.streamLocal || undefined);
    ch.on('stream', function (remoto) {
      bus.emit('midia:remota', { stream: remoto });
    });
    ch.on('close', function () { bus.emit('midia:remota', { stream: null }); });
    ch.on('error', function () { bus.emit('net:aviso', 'erro ao receber a transmissão'); });
    vigiarConexao(ch);
  }

  /* avisa quando a rota de video nao fecha (NAT fechado dos dois lados) */
  function vigiarConexao(ch) {
    var pc = ch && ch.peerConnection;
    if (!pc) return;
    net.pcMidia = pc;
    net.desdeChamada = Date.now();
    pc.addEventListener('iceconnectionstatechange', function () {
      if (pc.iceConnectionState === 'failed') {
        bus.emit('net:aviso', 'a rede bloqueou a rota de vídeo entre vocês; tentem outra conexão (ex.: sair do Wi-Fi corporativo) ou usem a aba Cinema');
      }
    });
  }

  /* quem assiste pede, quando a imagem nao vem; refaz a chamada do zero */
  net.religarMidia = function () {
    if (!net.streamLocal) return false;
    ligarMidia(true);
    return true;
  };

  net.pararMidia = function (silencioso) {
    if (net.streamLocal) {
      net.streamLocal.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
    }
    clearTimeout(timerTentativa);
    net.streamLocal = null;
    net.modoMidia = null;
    net.chegou = false;
    try { if (net.chamadaSaindo) net.chamadaSaindo.close(); } catch (e) {}
    net.chamadaSaindo = null;
    if (!silencioso) {
      bus.emit('midia:local', { stream: null, modo: null });
      net.enviar({ t: 'midia', modo: null });
    }
  };

  net.sairDaSala = function () {
    net.pararMidia(true);
    try { if (net.conn) net.conn.close(); } catch (e) {}
    try { if (net.peer) net.peer.destroy(); } catch (e) {}
    net.conn = null; net.peer = null; net.conectado = false; net.par = null;
  };

  /* relatorio curto do estado da conexao de video, para quando a tela fica preta */
  var QUEBRA = String.fromCharCode(10);
  net.diagnostico = function () {
    var pc = net.pcMidia;
    var linhas = [];
    linhas.push('conexão de dados: ' + (net.conn && net.conn.open ? 'aberta' : 'fechada'));
    linhas.push('lado: ' + net.eu.lado + ' · transmitindo: ' + (net.modoMidia || 'nada'));
    if (!pc) {
      linhas.push('sem chamada de vídeo ativa');
      return Promise.resolve(linhas.join(QUEBRA));
    }
    linhas.push('ice: ' + pc.iceConnectionState + ' · conexão: ' + pc.connectionState);
    var recebidos = 0;
    try {
      (pc.getReceivers() || []).forEach(function (r) {
        if (r.track) recebidos++;
      });
    } catch (e) {}
    linhas.push('faixas recebidas: ' + recebidos);

    if (!pc.getStats) return Promise.resolve(linhas.join(QUEBRA));
    return pc.getStats().then(function (stats) {
      var cand = {}, parEscolhido = null, video = null;
      stats.forEach(function (r) {
        if (r.type === 'local-candidate' || r.type === 'remote-candidate') cand[r.id] = r;
        if (r.type === 'candidate-pair' && (r.selected || r.state === 'succeeded')) parEscolhido = r;
        if (r.type === 'inbound-rtp' && r.kind === 'video') video = r;
      });
      if (parEscolhido) {
        var l = cand[parEscolhido.localCandidateId] || {}, rm = cand[parEscolhido.remoteCandidateId] || {};
        linhas.push('rota: ' + (l.candidateType || '?') + ' → ' + (rm.candidateType || '?'));
      } else {
        linhas.push('rota: nenhuma fechada');
      }
      if (video) {
        linhas.push('vídeo recebido: ' + (video.bytesReceived || 0) + ' bytes · ' +
                    (video.framesDecoded || 0) + ' quadros');
      } else {
        linhas.push('vídeo recebido: nada');
      }
      return linhas.join(QUEBRA);
    }).catch(function () { return linhas.join(QUEBRA); });
  };

  net.limpaCodigo = limpaCodigo;

  global.NE = global.NE || {};
  global.NE.bus = bus;
  global.NE.net = net;
})(window);

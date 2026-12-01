# web·date

Uma sala online para **duas pessoas**: andar com avatares em pixel art, assistir vídeo em sincronia,
ouvir música, transmitir a tela num cinema improvisado, conversar e jogar. Site estático,
publicado no GitHub Pages.

## Como funciona

- **Sem servidor próprio.** São dois navegadores conversando direto (WebRTC). O servidor público do
  PeerJS só apresenta um ao outro; vídeo, áudio, mensagens e posições não passam por ele.
- **Sala por código.** Quem entra primeiro fica com o lado `a`, o segundo com o `b`. Só cabem dois
  por código; um terceiro com o mesmo código não entra.
- **O código vai no link.** Depois de entrar, a URL fica `...#sala=norte-vidro-72`. Quem receber
  esse link cai direto na sala certa.

## O que tem

| Aba | O que dá para fazer |
|---|---|
| Sala | Dois avatares em pixel art que andam (setas/WASD ou clique no chão), balão de fala, botão de dançar |
| Transmissão | Tela ou câmera do outro em tela grande, com moldura de cinema, luz ambiente e botão de tela cheia |
| Cinema | Link do YouTube com play, pausa e avanço sincronizados + fila compartilhada |
| Música | O mesmo player, com capa e indicador de faixa; continua tocando nas outras abas |
| Jogos | Jogo da velha sincronizado e cartas de perguntas para quebrar o gelo |
| Lateral | Botões de tela/câmera/microfone, chat com reações e miniatura do que está sendo transmitido |

## Rodar no seu computador

```powershell
python -m http.server 8080
```

Abra `http://localhost:8080`. Abrir o `index.html` com dois cliques também funciona, mas servir por
HTTP é mais confiável para câmera e tela.

## Publicar

O repositório já está ligado ao GitHub Pages (branch `main`, raiz). Depois de um `git push`, o site
atualiza sozinho em um ou dois minutos. Precisa ser HTTPS (ou localhost) para o navegador liberar
câmera, microfone e transmissão de tela — o Pages já é HTTPS.

> O repositório pode ser público: não há nada pessoal no código. O que é privado é o código da sala,
> que só as duas pessoas sabem. Escolha um código difícil de adivinhar.

## Servidor de sinalização próprio (opcional)

O servidor público do PeerJS às vezes fica instável. Se quiser o seu, suba um
[PeerServer](https://github.com/peers/peerjs-server) (roda de graça em Render, Fly ou Railway) e
coloque o endereço em **Opções avançadas**, na tela de entrada.

## Limites conhecidos

- **Transmitir tela com som**: no Chrome e no Edge dá para marcar "compartilhar áudio da aba". No
  Firefox e no Safari o áudio da tela normalmente não vai junto.
- **Netflix, Prime, Disney+**: a tela transmitida fica preta (proteção de conteúdo). Para esses, use
  a aba Cinema com YouTube.
- **Redes muito fechadas** podem impedir a conexão direta; nesse caso seria preciso um servidor TURN
  (o PeerJS aceita um via `config.iceServers`).
- Celular funciona — o layout se adapta —, mas transmitir a tela é coisa de computador.

## Arquivos

```
index.html      estrutura e telas
css/style.css   visual (cinza e azul)
js/net.js       conexão P2P, chat de dados e chamadas de vídeo
js/chat.js      mensagens, "está digitando" e reações
js/cinema.js    player do YouTube sincronizado e fila
js/sala.js      a sala em pixel art e os avatares
js/jogos.js     jogo da velha e perguntas
js/app.js       entrada, abas, transmissão
```

Os arquivos são carregados com `?v=<número>` no `index.html`. Ao publicar uma mudança, troque esse
número para que ninguém fique com a versão antiga em cache.

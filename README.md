# 💞 Nosso Espaço

Um cantinho online **só para duas pessoas**: andar com avatares numa salinha estilo Habbo,
assistir vídeo junto (play/pausa sincronizados), ouvir música, transmitir a tela ou a câmera,
conversar e jogar. Site estático, publicável no GitHub Pages.

## Como funciona

- **Sem servidor seu.** São dois navegadores conversando direto (WebRTC). O servidor público do
  PeerJS só apresenta um ao outro; vídeo, áudio, mensagens e posições não passam por ele.
- **Sala privada por código.** Quem entra primeiro vira o lado `a`, o segundo vira `b`. Só cabem
  dois por código — um terceiro com o mesmo código não consegue entrar.
- **O código vai no link.** Depois de entrar, a URL fica `...#sala=lua-e-sol-72`. Mande esse link
  para a outra pessoa e ela já cai na sala certa.

## O que tem

| Aba | O que dá para fazer |
|---|---|
| 🛋️ Sala | Dois avatares que andam (setas/WASD ou clique no chão), balão de fala, botão de dançar |
| 🍿 Cinema | Link do YouTube com play, pausa e avanço sincronizados + fila compartilhada |
| 🎧 Música | O mesmo player, modo discoteca, continua tocando em outras abas |
| 🎲 Jogos | Jogo da velha sincronizado e cartas de perguntas para os dois |
| Lateral | Transmissão de tela / câmera / microfone, chat, reações voando na tela |

## Rodar no seu computador

```powershell
cd nosso-espaco; python -m http.server 8080
```

Abra `http://localhost:8080`. Abrir o `index.html` com dois cliques também funciona, mas
servir por HTTP é mais confiável para câmera e tela.

## Publicar no GitHub Pages

```powershell
git remote add origin https://github.com/SEU-USUARIO/nosso-espaco.git; git push -u origin main
```

No repositório: **Settings → Pages → Branch: `main` / root → Save**. Em um ou dois minutos o site
fica em `https://SEU-USUARIO.github.io/nosso-espaco/`. Precisa ser HTTPS (ou localhost) para o
navegador liberar câmera, microfone e transmissão de tela — o Pages já é HTTPS.

> O repositório pode ser público sem problema: não há nada pessoal no código. O que é privado é o
> código da sala, que só vocês dois sabem. Escolha um código difícil de adivinhar.

## Servidor de sinalização próprio (opcional)

O servidor público do PeerJS às vezes fica instável. Se quiser o seu, suba um
[PeerServer](https://github.com/peers/peerjs-server) (roda de graça em Render, Fly, Railway) e
coloque o endereço em **Avançado → Servidor de sinalização próprio** na tela de entrada.

## Limites conhecidos

- **Transmitir tela com som**: no Chrome/Edge dá para marcar "compartilhar áudio da aba". No
  Firefox e no Safari o áudio da tela normalmente não vai.
- **Netflix, Prime, Disney+**: a tela transmitida fica preta (proteção de conteúdo dos serviços).
  Para esses, o jeito é a aba Cinema com YouTube, ou assistir cada um na sua e usar o chat.
- **Dois dispositivos atrás de redes muito fechadas** podem não fechar a conexão direta.
  Nesse caso é preciso um servidor TURN (o PeerJS aceita um via `config.iceServers`).
- Celular funciona (layout se adapta), mas transmitir a tela é coisa de computador.

## Arquivos

```
index.html      estrutura e telas
css/style.css   visual
js/net.js       conexão P2P, chat de dados, chamadas de vídeo
js/chat.js      mensagens, "está digitando", reações
js/cinema.js    player do YouTube sincronizado e fila
js/sala.js      salinha em canvas com os avatares
js/jogos.js     jogo da velha e cartas
js/app.js       entrada, abas, botões de mídia
```

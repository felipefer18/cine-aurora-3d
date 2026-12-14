<div align="center">

# 🎬 Cine Aurora 3D

### Escolha sua poltrona e veja o filme dali antes de comprar

Plataforma de venda de ingressos de cinema **imersiva**: o cliente gira a sala em 3D, clica numa
poltrona livre e enxerga a tela **exatamente daquele lugar**, com distância, ângulo de visão e até
as cabeças de quem já comprou na frente.

![React](https://img.shields.io/badge/React_19-20232a?logo=react&logoColor=61dafb)
![Three.js](https://img.shields.io/badge/Three.js-000?logo=threedotjs&logoColor=fff)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=fff)
![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=fff)
![Celular](https://img.shields.io/badge/funciona_no-celular-e5323b)

![Vista da poltrona com o filme passando](docs/vista-filme.jpg)

</div>

> Projeto de portfólio. O **Cine Aurora**, os filmes, preços, ocupação e pagamento são fictícios.
> Irmão do [Nilton Santos 3D](https://github.com/felipefer18/nilton-santos-3d), que faz o mesmo para estádio.

---

## ✨ Por que isso importa

Comprar ingresso olhando só um mapinha de quadradinhos é um chute: ninguém sabe se a fila C é
perto demais ou se a lateral fica torta. Aqui a pessoa **vê antes de pagar**. Para o cinema isso
significa mais confiança na compra, menos reclamação e espaço para vender as poltronas
**Prime** (centrais e mais caras) mostrando por que elas valem a diferença.

## 🍿 Como funciona

| 1. Escolha o filme e veja a sala | 2. Sente na poltrona | 3. Apague as luzes |
| --- | --- | --- |
| ![Sala em 3D](docs/sala.jpg) | ![Luzes acesas](docs/vista-luzes.jpg) | ![Filme começando](docs/vista-filme.jpg) |
| Sala inteira em 3D com corte nas paredes, mapa 2D sincronizado e lugares livres em vermelho | A câmera vai até o lugar escolhido. Dá para olhar em volta e trocar de poltrona pelas setas | A sessão começa: luzes caem, o filme aparece na tela curva e o feixe do projetor surge |

| Fundo da sala | Na lateral | Ingresso pronto |
| --- | --- | --- |
| ![Fila K](docs/vista-orbita.jpg) | ![Lateral](docs/vista-lateral.jpg) | ![Ingresso](docs/ingresso.jpg) |
| Cada poltrona ganha uma **nota de visão** de 0 a 100 | Lugares laterais mostram a tela em diagonal, e a nota avisa | Carrinho, bomboniere, pagamento simulado e ingresso com QR code |

<div align="center">

| No celular | |
| --- | --- |
| <img src="docs/celular-sala.jpg" width="260"> | <img src="docs/celular-vista.jpg" width="260"> |

</div>

## 🎯 O que dá para fazer

- **Girar e aproximar** a sala em 3D; paredes e teto somem sozinhos quando a câmera está do lado de fora
- **Escolher a poltrona** clicando no 3D ou no mapa 2D (os dois andam juntos)
- **Ver a visão real** daquele lugar, com nota de 0 a 100, distância até a tela, campo de visão e desvio do centro
- **Plateia simulada** nos lugares já vendidos, para ver se alguma cabeça atrapalha
- **Luzes da sala**: acesas (antes do filme) ou apagadas (sessão começando, com o feixe do projetor)
- **Melhor lugar livre** em um clique
- **3 filmes e 7 sessões**, cada uma com ocupação diferente
- **Inteira ou meia**, poltronas **Prime** (+R$ 12), carrinho e taxa de conveniência
- **Bomboniere** (pipoca e combos) e **pagamento simulado** por Pix ou cartão
- **Ingresso com QR code** e voucher da bomboniere
- **Celular**: painel na parte de baixo, toque para escolher, pinça para zoom

## 🏗️ A sala

Montada por código a partir de imagens de referência, sem modelo pronto:

- **162 poltronas reclináveis** em 11 fileiras (A–K) e 3 blocos (5‑6‑5 na frente, 4‑6‑4 atrás)
- Piso em degraus (stadium seating), corredores com luz de degrau e corredor transversal
- **Tela curva de 15 m**, painéis acústicos com frisos de LED, caixas de som, cabine de projeção e saídas

## 🛠️ Destaques técnicos

- **Sala paramétrica** (`src/lib/layout.ts`): mudar fileiras, espaçamento ou tamanho da tela refaz tudo, 3D e mapa
- **Poltronas instanciadas** (um único desenho para as 162) com veludo em material físico (sheen)
- **Vista em corte automática**: cada parede some quando a câmera passa para o lado de fora dela
- **Luz da tela** com RectAreaLight na cor do filme, e feixe do projetor em shader próprio
- **Nota de visão** com base nas recomendações de campo de visão para salas imersivas (~40–54°)
- **Leve**: sem pós-processamento e com resolução limitada, para rodar bem em vídeo integrado e celular
- **Versão em arquivo único** (`npm run pacote`): um HTML de ~2 MB que abre com dois cliques, sem servidor

## 🚀 Rodar

```bash
npm install
npm run dev       # http://localhost:5174
npm run build     # versão de produção (dist/)
npm run pacote    # arquivo único em entrega/Cinema3D.html
```

Quer só ver? Baixe [`entrega/Cinema3D.html`](entrega/Cinema3D.html) e abra no Chrome ou no Edge.

## 📁 Organização

```
src/
├── lib/
│   ├── layout.ts     # sala, poltronas e nota de visão
│   ├── sessions.ts   # filmes, sessões, preços e ocupação (fictícios)
│   └── store.ts      # estado: sessão, poltrona, carrinho
├── three/
│   ├── Room.tsx      # piso, degraus, paredes, teto
│   ├── Seats.tsx     # poltronas e plateia
│   ├── Screen.tsx    # tela curva, feixe do projetor e luzes
│   ├── CameraRig.tsx # câmera da sala e da poltrona
│   └── textures.ts   # carpete, tecido e as imagens dos filmes
└── ui/               # painéis, mapa de assentos, carrinho, pagamento, ingresso
scripts/              # arquivo único e geração das imagens do README
```

## 🔌 Para usar com um cinema de verdade

Com a planta real da sala, basta trocar a lista gerada em `layout.ts` pelas posições das poltronas.
A ocupação e os preços em `sessions.ts` viram chamadas à API da bilheteria. O 3D, o mapa e o carrinho
continuam iguais, e a mesma base serve para teatro e casa de shows.

---

<div align="center">

Feito por **Felipe Fernandes** · React, Three.js e React Three Fiber · desenvolvido com apoio de IA (Claude)

</div>

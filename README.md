# Cine Aurora 3D — escolha de poltrona com visão real

Demo de portfólio (mesma base do Estádio Nilton Santos 3D): o cliente escolhe sessão, vê a sala em 3D,
clica numa poltrona livre e enxerga a tela exatamente daquele lugar antes de comprar.

## Rodar
    npm install
    npm run dev        # http://localhost:5174
    npm run pacote     # gera entrega/Cinema3D.html (arquivo único, abre com dois cliques)

## O que tem
- Sala 3D gerada por parâmetros (`src/lib/layout.ts`): 162 poltronas reclináveis, 11 fileiras (A–K),
  3 blocos, piso em degraus, tela curva de 15 m, painéis acústicos com LED, caixas de som, cabine de projeção.
- Vista em corte: paredes e teto somem quando a câmera está do lado de fora (`Wall` em `Room.tsx`).
- Mapa 2D sincronizado com o 3D; dica ao passar o mouse; “melhor lugar livre”.
- Vista da poltrona: nota de visão (distância, campo de visão, desvio do centro), plateia simulada
  nos lugares vendidos, luzes da sala acendem/apagam (filme começa, feixe do projetor aparece).
- 3 filmes fictícios × horários, ocupação simulada por sessão, poltronas Prime (+R$ 12), inteira/meia,
  carrinho, bomboniere, pagamento simulado (Pix/cartão) e ingresso com QR.
- Celular: painel inferior, toque escolhe a poltrona, pinça dá zoom.

Filmes, cinema e preços são fictícios. `referencias/` guarda as imagens usadas como base.

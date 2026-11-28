# 3D — antes e depois (jogo real, não imagens conceituais)

Todas as capturas são do jogo executando:

- Corinthians × São Paulo no Lab ("Partida completa", motor V6, o das competições), jogado pelo teclado;
- partida multiplayer completa pelo fluxo da carreira.

Ferramentas: `frontend/scripts/visual-bench.cjs` e `frontend/scripts/verify-match-full.cjs` (`GPU=nvidia|intel`).

## Desempenho

Medido em GPU real, 1600×900, qualidade alta, 22 atletas, sombras ligadas.

| GPU | | FPS médio | FPS pior 5% | Triângulos/quadro | Draw calls |
|---|---|---|---|---|---|
| RTX 3050 Laptop | antes | 59,6 | 58,6 | 221 mil | 117 |
| RTX 3050 Laptop | depois | 59,6 | 58,7 | 213 mil | 122 |
| Intel UHD integrada | antes | 57,4 | 48,0 | 212 mil | 116 |
| Intel UHD integrada | depois | 50,8 | 43,4 | 209 mil | 123 |

Partida completa com **dois clientes 3D na mesma RTX** (`partida-cor-sao/timing.json`): FPS mediano de ~60, pior 5% de ~54, e 51–59 MB de memória JavaScript por cliente.

## O que mudou

- **Estádio:**
  - arquibancadas em degraus reais (34 fileiras de concreto), com um cartão de torcida por fileira apoiado no degrau, o que dá profundidade e paralaxe;
  - torcida mais viva e com predominância das cores do mandante;
  - placas de LED vivas, sem iluminação, com marcas fictícias (RESENHA, BRASILEIRÃO);
  - muro frontal baixo em concreto claro. A faixa azul-escura entre o campo e a torcida sumiu.
- **Gramado:** material PBR com relevo fino de lâminas, mapa de normais procedural repetido a cada 1,5 m, sobre as faixas de corte e as marcações.
- **Atletas:**
  - uniforme em 512 px, com patrocinador fictício RESENHA, escudo fictício nas cores do clube e painéis laterais;
  - material PBR com trama de tecido e aspereza diferente para tecido e pele;
  - variação de mechas no cabelo;
  - **corrigido um vinco no meio do rosto:** a costura da esfera da cabeça ficava na frente e agora fica na nuca;
  - cabelo mais rente, sem efeito de tigela.
- **Animações:** os 30 clipes existentes com esqueleto real de 21 ossos (`depois/animacoes.jpg`). Na partida os mergulhos do goleiro recebem a rotação do corpo; no laboratório, não.
- **Câmera e jogabilidade:** sem alteração. A câmera de transmissão, os passes, os chutes, os lançamentos e as ordens são os mesmos.

## Limites honestos

- O atleta é gerado por código. Está bem melhor, mas **não tem o nível de um PES 2013**: não há rosto fotográfico, mãos com dedos nem tecido simulado.
- Na gola aparece uma pequena mancha clara em close extremo: a textura interpola na fronteira entre camisa e pele.
- Não há variação de clima nem estádio noturno.

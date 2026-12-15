# Lavi Rico Relógios: novo site

Proposta de site renovado para lavirico.com.br, com os produtos, preços, fotos e contatos da loja atual
(levantados em 14/12/2026).

- `index.html`: página inicial (marcas, destaques, Forlan Swiss Made, automáticos Technos, presentes, como comprar)
- `catalogo.html`: os 47 relógios com preço, com filtros por marca e por masculino/feminino
- Cada relógio leva à página dele na loja atual (lavirico.com.br/produtos/...), onde fica o carrinho

## Editar

Os produtos ficam em `data/products.mjs` (nome, marca, preço, preço "de", foto). Os textos ficam em `src/`.
Depois de editar, gere as páginas de novo:

    node build.mjs

Para abrir: dê dois cliques em `index.html`.

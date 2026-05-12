# O que cada coisa do `/admin/cache` significa

Explicação em português simples, sem jargão.

## Conceitos básicos

- **Cache** = uma "memória rápida" que guarda respostas que demoram pra calcular, pra reusar depois.
- **HIT** = a resposta tava no cache, não precisou consultar o banco.
- **MISS** = a resposta não tava no cache, foi preciso consultar o banco.
- **Mongo** = o banco de dados "lento" (relativamente).
- **Memcached** = o cache "rápido", que guarda tudo em memória.

Quanto mais HITs e menos MISSes, melhor — o cache está economizando trabalho do banco.

---

## Aplicação

São contadores **do seu código**, atualizados a cada vez que alguém clica num link curto (`/r/algo`).

| Campo | O que é |
|---|---|
| **Cache HIT** | Quantas vezes a redireção foi resolvida só com o Memcached. |
| **Cache MISS** | Quantas vezes precisou ir até o Mongo pra achar o link. |
| **Total** | Soma de HITs + MISSes (total de redirects feitos). |
| **Hit rate** | Porcentagem que veio do cache. Idealmente >90% num app real. |

Esses números **só são zerados** quando você clica em "Zerar métricas".

---

## Ações

| Botão | O que faz |
|---|---|
| **Forçar flush** | Pega os cliques que estão acumulados em memória e grava no Mongo agora, sem esperar o ciclo de 30s. Útil pra demo. |
| **Zerar métricas** | Volta HIT e MISS pra zero. Não apaga links nem cliques — só os contadores dessa tela. |

---

## Top 10 links

Os 10 links mais clicados, em ordem decrescente.

A lista também é cacheada (por 5 minutos), pra não ter que recalcular a cada visita:

- **Badge "do cache"** = a lista veio do Memcached (rápido).
- **Badge "recalculado"** = o cache expirou ou foi invalidado, e a lista foi recriada consultando o Mongo.

Sempre que um flush acontece (cliques persistidos no Mongo), o Top 10 é invalidado — porque o ranking pode ter mudado.

---

## Servidor Memcached

Estatísticas internas do **processo do Memcached** rodando no Docker. São diferentes dos contadores da Aplicação — aqui é o ponto de vista do servidor.

| Campo | O que é |
|---|---|
| **Chaves armazenadas** | Quantos itens existem no cache neste momento. |
| **Total já criadas** | Quantos itens já existiram desde o boot (inclui os que expiraram). |
| **Memória usada** | Quanto de RAM os valores estão ocupando agora. |
| **GETs com sucesso** | Quantas vezes alguém pediu uma chave e ela existia. |
| **GETs sem chave** | Quantas vezes alguém pediu uma chave e ela não existia (ou já tinha expirado). |
| **Total de GETs** | Soma dos dois acima. |
| **Total de SETs** | Quantas vezes algo foi **gravado** no cache desde o boot. |
| **Uptime** | Há quanto tempo o servidor Memcached está ligado. |
| **Versão** | A versão do Memcached em execução. |

> Esses números **só zeram quando o container é reiniciado** (`bun run down && bun run up`).

---

## "Por que o Total de GETs sobe sozinho?"

A tela `/admin/cache` se atualiza a cada 1 segundo. Cada atualização faz ~3 GETs no Memcached (pra ler `metrics:hits`, `metrics:misses`, `top10`). Então só de deixar a aba aberta, esse número infla. É esperado — feche a aba e ele para de subir.

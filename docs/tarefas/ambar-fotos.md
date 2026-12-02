# Tarefa · Âmbar — fotos da barbearia (Google Maps)

Leia `docs/tarefas/v2-direcao.md`. Seu único destino de escrita: `assets/fotos/` e `docs/relatorios/ambar.md`.

1. Use o portal **"Maps Zeca"** (`maestri portal ...`). Abra "Ver fotos" da Barbershop Zeca Braun.
2. Escolha **8 a 12 fotos boas** (nítidas, bem iluminadas, sem rosto de cliente em close): pelo menos 1 fachada (a placa "Barbershop Zeca Braun"), 3 do interior (ripas de madeira, espelhos com LED, cadeiras), 2 de cortes/trabalho, 1 de produtos. Evite fotos tortas ou escuras.
3. Pegue a URL do CDN de cada uma (`lh3.googleusercontent.com/...` ou `lh5...`): com `maestri portal evaluate` leia o `background-image`/`src` do elemento e troque o sufixo de tamanho por `=w1600-h1600-k-no` (ou `=s1600`). Baixe com `curl -L -o assets/fotos/<nome>.jpg "<url>"`. Nomes: `fachada-1.jpg`, `interior-1.jpg`, `cadeira-1.jpg`, `corte-1.jpg`, `produtos-1.jpg`...
4. Confira cada arquivo: abra/olhe, tamanho > 80 KB, largura ≥ 1000 px (`node -e` com leitura do cabeçalho JPEG, ou `file`). Apague o que vier pequeno ou errado.
5. Escreva `assets/fotos/fotos.json` (formato na direção v2), com `unitId: "cidade-alta"` e o autor exibido no Maps.
6. Relatório em `docs/relatorios/ambar.md` (acrescente) e: `maestri ask "Barbearia" "Ambar baixou N fotos em assets/fotos"`.

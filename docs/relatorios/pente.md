# Pente · Hora Marcada v4 · 02/12/2026

## Entrega

- `app/explorar.tsx` lista negócios publicados pelo Supabase com logo ou inicial, nome, segmento e cidade disponível. Busca por nome ignora caixa e acentos. O filtro é por segmento, a seleção atual é identificada e o toque abre o negócio no Início.
- `app/contato.tsx` reúne os canais do negócio aberto. O WhatsApp leva uma mensagem pronta. Instagram aparece quando cadastrado. Cada unidade exibe endereço, telefone quando disponível, rota, horário semanal e situação atualizada durante a exibição. A rota usa coordenadas quando disponíveis e endereço nos demais casos.
- `app/novo-negocio.tsx` preserva o destino no redirecionamento para login, valida o formulário e registra a primeira unidade. Após o cadastro, atualiza as permissões, seleciona o negócio e abre o painel com `boasVindas=1`. O cadastro exige WhatsApp com DDD e nome da unidade. O bairro é opcional.

## Provas

- `npx.cmd --no-install tsc --noEmit` terminou com código 0 e saída vazia após os módulos do painel ficarem disponíveis.
- `maestri portal resize "Zeca Mobile" 390 844` retornou `390x844`. Após navegação, `snapshot` e `info` registraram viewport efetivo de `390x836`. O Expo servido na porta 8081 foi reutilizado. O Orquestrador reiniciou a instância existente para atualizar as rotas. Durante a implementação do painel, houve HTTP 500 por módulo ausente. O problema deixou de ocorrer com o módulo disponível e o bundle recompilado.
- No portal, a busca por `zEcA` combinada com Barbearia mostrou a Zeca Braun. Salão de beleza exibiu o estado vazio para a mesma busca. Após a criação de Teste Pente, Explorar marcou o negócio novo como atual. Tocar na Zeca Braun voltou ao Início (`/`) e gravou `zeca-braun` como slug aberto.
- Contato exibiu Centro e Cidade Alta, status “Aberto agora”, horários semanais e telefones. “Como chegar” abriu o Maps pelo endereço no Centro e pelas coordenadas `-17.8610144,-41.5130459` na Cidade Alta. WhatsApp abriu com o número cadastrado e a mensagem preenchida. A mensagem ficou sem envio.
- Acesso sem sessão a `/novo-negocio` levou a `/entrar?depois=novo-negocio`. Criei a conta pelo app e o formulário abriu em seguida. Ao enviar sem endereço e cidade, a tela exibiu “Preencha o endereço e a cidade.” Com os campos preenchidos, o app abriu `/painel?negocio=ae7f4735-f36b-4f47-a94c-641fbb5e9025&boasVindas=1`. O botão “Cadastre seus serviços” abriu a aba Serviços.
- `maestri portal logs-start` e `maestri portal logs` registraram buffer vazio nos trechos validados do app. As medições de Explorar, Contato e painel registraram `innerWidth=390` e `scrollWidth=390`.
- Capturas do Zeca Mobile abertas e inspecionadas visualmente em `docs/capturas/v4/`: `pente-explorar.png`, `pente-contato.png`, `pente-contato-horarios.png`, `pente-novo-negocio-login.png`, `pente-novo-negocio.png`, `pente-novo-negocio-unidade.png` e `pente-novo-negocio-painel.png`.

## Dados para limpeza

- Conta de teste **Teste Pente**, celular **(33) 90000-0076** (`5533900000076`). Sessão encerrada no portal depois da validação.
- Negócio publicado **Teste Pente**, slug `teste-pente`, ID `ae7f4735-f36b-4f47-a94c-641fbb5e9025`, com a unidade **Unidade de teste**. O RPC criou também o vínculo de dono e o profissional inicial. Nenhum serviço ou agendamento foi criado.

## Limites da validação

- Validação em Expo Web via Zeca Mobile. O discador nativo ficou sem teste. A Zeca Braun veio sem Instagram cadastrado no cenário observado, então a abertura desse canal ficou sem teste.

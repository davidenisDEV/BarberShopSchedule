# BarberShopSchedule · Barbearia do João

Agenda móvel para uma barbearia de bairro com uma cadeira. O cliente escolhe serviço e horário sem criar conta. O barbeiro acompanha os pedidos e registra recebimentos.

[Experimentar a demonstração](https://barbershopschedule.vercel.app/?demo) · [Agenda](https://barbershopschedule.vercel.app/) · [Painel do barbeiro](https://barbershopschedule.vercel.app/?admin)

## Uso no celular

1. Escolha o serviço e o dia. Toque em uma hora livre, informe nome e WhatsApp com DDD e reserve.
2. Se abrir o WhatsApp, toque em **Enviar**. A reserva já está pendente na agenda. Aguarde a resposta do barbeiro.
3. No painel, selecione o dia e use **Atualizar**. Confirme o pedido e use o link do WhatsApp para responder ao cliente.
4. **Cancelar** arquiva o pedido como cancelado e libera a vaga. **Recebi** marca o serviço integral como pago a partir do início do atendimento. O total diário soma apenas pagamentos registrados. Não há cobrança bancária.
5. Em aparelhos compartilhados, toque em **Sair** para remover a senha da sessão da aba.

O modo de demonstração usa horários fictícios e não solicita telefone nem grava pedidos.

## Regras e consistência

- Horários de uma hora de segunda a sábado, das 8h às 19h, com pausa das 12h às 13h. Fuso de Fortaleza (UTC−3). Janela de 30 dias e uma reserva por telefone por dia.
- Cada dia é um documento privado no Vercel Blob. A primeira gravação impede sobrescrita. As seguintes usam a versão ETag com ifMatch. Uma disputa relê a agenda e oferece alternativas sem apagar o formulário.
- Uma chave por tentativa permite repetir o mesmo pedido em caso de perda de conexão. A indisponibilidade do WhatsApp não desfaz o agendamento.
- Reservas pendentes ocupam a vaga até cancelamento manual. Antes de ampliar o piloto, defina política de retenção de dados, controle de abuso e expiração de pedidos abandonados.

## Instalação

Requer Node.js 24, Vercel CLI e um projeto Vercel com Blob privado conectado. Use armazenamento separado para desenvolvimento.

~~~sh
npm ci
npm test
vercel dev
~~~

Configure as variáveis no servidor. Não coloque segredos em arquivos públicos, commits ou planilhas.

| Variável | Uso |
| --- | --- |
| ADMIN_PASSWORD | Senha exclusiva do painel. Troque antes de entregar a operação. |
| SHOP_PHONE | Número de destino com DDI e DDD, apenas dígitos |
| BLOB_READ_WRITE_TOKEN | Credencial do armazenamento privado |
| SHEET_ID | Identificador da planilha do catálogo |
| REPORT_KEY | Chave aleatória exclusiva do relatório agregado |
| WA_TOKEN, WA_PHONE_ID | Token da API e identificador do telefone remetente |
| WA_VERSION, WA_TEMPLATE | Versão da Graph API e nome do modelo aprovado |

## Google Sheets

A primeira aba (gid 0) fornece os preços em B2 a B4, na ordem Corte, Barba e Corte + barba. Use valores inteiros positivos. Para planilhas restritas, configure a conta de serviço descrita abaixo. O catálogo mantém cache de um minuto e recorre aos últimos valores em memória ou aos preços locais de catalog.js se a consulta falhar.

A aba Movimento usa IMPORTDATA para ler /api/movimento?key=CHAVE a partir da URL publicada. A aba Resumo soma as contagens por serviço. O Google controla a frequência de atualização. Não edite as linhas importadas. O relatório reconstrói o estado atual de cada dia, excluindo cancelados. Não é um histórico de alterações.

Quem possui o link da planilha pode consultar as contagens e a fórmula. O relatório não inclui nome, telefone, hora individual, valores recebidos ou credenciais da agenda. Nunca reutilize REPORT_KEY para outro acesso.

## Base restrita de agendamentos

O Blob privado é a fonte operacional e evita reservas duplicadas. A aba Agendamentos recebe uma cópia para análise com ID, data, hora, cliente, WhatsApp, serviço, preço, situação, recebido e última atualização. Inclui cancelamentos feitos a partir desta versão. Não altere a aba manualmente. A sincronização substitui A2:J.

1. Defina o acesso geral da planilha como Restrito. Mantenha somente usuários individuais autorizados.
2. No Google Cloud, habilite as APIs Sheets e Drive para uma conta de serviço dedicada. Compartilhe apenas a planilha do projeto como editora com o client_email dessa conta.
3. Na Vercel do projeto, salve o JSON completo em GOOGLE_SERVICE_ACCOUNT_JSON como variável sensível de produção. Não compartilhe a chave em chat ou código. Faça novo deploy.
4. No painel, abra Planilha de análise e toque em Sincronizar histórico. Confira a aba Agendamentos. Cada alteração dispara nova sincronização em segundo plano. Se houver falha ou gravações simultâneas, o botão permite reconstruir o relatório.

Se a verificação de permissões falhar ou apontar acesso por link, domínio ou grupo, a cópia é bloqueada. Não reabra o acesso após gravar dados pessoais. Para outra planilha, ajuste também o identificador interno da aba Agendamentos (102 em sheets.js).

## Aviso ao barbeiro

Com as quatro variáveis WA configuradas, o servidor solicita o envio de um modelo pt_BR após gravar a reserva. O modelo deve aceitar cinco parâmetros de texto nesta ordem.

> Novo pedido de {{1}} para {{2}} em {{3}} às {{4}}. WhatsApp do cliente {{5}}.

Use um remetente habilitado, distinto do destino. O aceite da API não comprova leitura ou entrega. Sem configuração ou em caso de falha, o cliente recebe o link para enviar a mensagem manualmente. A confirmação do horário cabe ao barbeiro.

## Testes

O comando npm test simula concorrência, bloqueios de data, autenticação, recebimento, cancelamento, conteúdo do aviso e campos do relatório. Não envia mensagens reais.

# BarberShopSchedule
Agenda móvel de uma cadeira para a Barbearia do João.

- Cliente em / escolhe serviço, dia e horário. O pedido bloqueia a vaga até cancelamento. A pessoa toca em Enviar no WhatsApp. O link não comprova envio.
- João entra em /?admin com a senha do ambiente. Use Atualizar para ver novos pedidos. Confirme no painel e responda pelo WhatsApp. Cancele pedidos abandonados para liberar vagas. Recebi registra o preço integral como pago a partir da hora marcada, sem integração bancária. Os totais são diários.
- Para sair de um aparelho compartilhado toque em Sair. A senha fica na sessão da aba.
- Protótipo de teste. Use dados fictícios. Antes do uso real valide preços, horários e contato, planeje retenção de dados, controle de abuso e tratamento de faltas. Há um pedido por telefone por dia. Domingo fechado. Fuso UTC-3.
- Em api/agenda.js edite services e hours. Atualize o texto do expediente em public/index.html.
- Vercel com projeto Other e Blob privado conectado. Variáveis BLOB_READ_WRITE_TOKEN, SHOP_PHONE (DDI + DDD + número, só dígitos) e ADMIN_PASSWORD configuradas no servidor. Não publique credenciais. Um JSON privado por dia com escrita condicional por ETag.
- Node 24+, npm ci, npm test. Para executar localmente use vercel dev com armazenamento separado de testes.

# APP Cronoanálise

MVP web para cadastro de famílias e base inicial de cronoanálise.

## Tecnologias
Next.js, TypeScript e PostgreSQL (Neon recomendado). O acesso ao banco ocorre apenas pela API do servidor.

## Banco
O esquema completo está em `database/schema.sql`. Execute o arquivo uma vez no SQL Editor de um banco PostgreSQL vazio.

## Rodar localmente
1. Instale Node.js 20+.
2. Copie `.env.example` para `.env.local` e configure `DATABASE_URL`.
3. Execute `npm install` e depois `npm run dev`.
4. Acesse http://localhost:3000.

A interface inicial implementa cadastro e listagem de famílias conectados ao PostgreSQL. O próximo incremento funcional deve incluir CRUD de peças, fluxogramas/etapas e estudos com ciclos e cálculo do tempo padrão.

**Antes de uso real:** adicionar autenticação, autorização por perfil, testes, proteção contra abuso e configuração de deploy. Nunca publique `DATABASE_URL` nem a exponha em variável `NEXT_PUBLIC_*`.

## Autenticação (implementação inicial)

- Login por e-mail e senha, hash bcrypt (12 rounds), sessão JWT assinada e cookie `HttpOnly` com validade de 7 dias.
- A tela `/login` permite criar o primeiro usuário; o endpoint bloqueia novos cadastros após existir uma conta.
- Configure `AUTH_SECRET` e `DATABASE_URL` como variáveis secretas no ambiente de execução.
- Rode novamente `database/schema.sql` no Neon para criar a tabela `app_users` (o arquivo usa `CREATE TABLE IF NOT EXISTS`).

**Status:** código inicial e autenticação foram adicionados ao repositório, mas ainda não foi feito build/teste, não foi conectado ao banco Neon e não há deploy publicado. Antes de uso real, revisar segurança (incluindo limitação de tentativas de login e fluxo de convite/recuperação de senha) e testar em ambiente de desenvolvimento.

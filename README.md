# shortener

Encurtador de URLs com Bun + Elysia + React + MongoDB + Memcached + Postfix (SMTP relay para Gmail).

## Setup

```bash
cp .env.example .env
```

Edite `.env` e preencha:

- `GMAIL_USER` — sua conta Gmail.
- `GMAIL_APP_PASSWORD` — App Password de 16 caracteres ([criar aqui](https://myaccount.google.com/apppasswords), exige 2FA ativo).
- `MAIL_FROM` — geralmente `"Nome <mesmoemail@gmail.com>"`.

```bash
bun install        # dependências
bun run up         # Mongo, Memcached e Postfix via docker compose
bun run db:push    # sincroniza schema do Prisma
bun run dev        # API em :3000, web em :5173
```

Abra http://localhost:5173.

## Comandos úteis

| | |
|---|---|
| `bun run dev`     | API + web em watch mode |
| `bun run up`      | Sobe containers (mongo, memcached, postfix) |
| `bun run down`    | Para containers |
| `bun run logs`    | Logs dos containers |
| `bun run db:push` | Aplica schema do Prisma no Mongo |
| `bun run db:studio` | Prisma Studio |

# Matadouro JF

Sistema de gestão do matadouro: abates, clientes, usuários com permissões e painel.
Next.js + Supabase + Vercel.

## Rodar

```bash
npm install
cp .env.example .env.local   # preencha com o projeto Supabase
npm run dev
```

`npm test` roda os testes. O banco está em `supabase/migrations`, a função de usuários em `supabase/functions`.

Planilhas e dados de clientes não entram neste repositório.

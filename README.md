# Mimo Shop CRM

Painel independente da vendedora da Mimo Shop, construído com React, TypeScript,
TanStack Start, Vite e Tailwind CSS. A rota `/` encaminha para o login privado;
após autenticar, o painel abre em `/painel`.

## Desenvolvimento

```sh
npm install
npm run dev
```

Verificações:

```sh
npm test
npm run build
```

## Acesso e dados

O login remoto usa Supabase. Configure `VITE_SUPABASE_URL`,
`VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_ANON_KEY` e `VITE_SELLER_EMAILS`
no ambiente de execução.
`VITE_ADMIN_EMAILS` é aceito como nome legado da lista de e-mails autorizados.
OAuth Google e recuperação de senha também dependem da configuração de
redirecionamentos no projeto Supabase.

O atalho local de edição é habilitado por padrão em desenvolvimento e quando o
Supabase não está configurado; pode ser controlado com
`VITE_ALLOW_ISABELA_QUICK_LOGIN`. Em produção com Supabase configurado, mantenha-o
desativado. Os dados operacionais do painel são armazenados localmente no
navegador; produtos e kits também são sincronizados com a tabela `products` no
Supabase. A migração `drizzle/migrations/0002_catalog_b2b_product_images.sql`
configura campos B2B, imagens e atualizações em tempo real do catálogo.

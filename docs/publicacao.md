# Publicação gratuita: Vercel (site + API) e Neon (banco)

Arquitetura: **Neon** (PostgreSQL com PostGIS) <- **API na Vercel** (projeto `ecomapa-df-api`) <- **site na Vercel** (projeto `ecomapa-df`) <- Google Maps.

Limites a conhecer (planos gratuitos, conferidos em 2026):
- Vercel Hobby: só uso pessoal/não comercial; 100 mil invocações de função e 100 GB de banda por mês.
- Neon Free: sem cartão; ~0,5 a 1 GB de armazenamento; 100 CU-horas/mês; o banco "dorme" após 5 min sem uso (a primeira consulta depois demora 1 a 3 s).
- Google Maps: 10 mil carregamentos de mapa grátis por mês (conta de cobrança exigida).

Nunca cole URLs de banco nem chaves em chats, e-mails ou repositórios públicos.

## 1. Banco no Neon
1. Crie conta em https://neon.com (sem cartão) e um projeto `ecomapa-df` (região São Paulo, se disponível).
2. No botão **Connect**, copie duas URLs: **com** "Connection pooling" ligado (host com `-pooler`) = URL do **site/API**, e **sem** pooling = URL **direta** (para carregar dados).
3. Na URL do pooler, garanta no final: `?sslmode=require&pgbouncer=true&connect_timeout=15`.

## 2. Carregar tabelas e pontos no Neon (no seu Mac)
```bash
cd ~/Documents/ecomapa-df/backend
npm pkg set scripts.postinstall="prisma generate"
read -s "DB?Cole a URL DIRETA do Neon e aperte Enter: "
export DATABASE_URL="$DB"; unset DB
npx prisma migrate deploy
npm run db:postgis
npm run db:seed
npm run import:csv -- data/oleo-papa-entulho.geocoded.csv
npm run import:csv -- data/pontos-sema.csv
```
Feche esse terminal depois (a variável aponta para o banco de produção).

## 3. API na Vercel
```bash
cd ~/Documents/ecomapa-df/backend
npx vercel          # login pelo navegador; projeto: ecomapa-df-api; pasta: ./
```
No painel (Project > Settings > Environment Variables, ambiente Production):
- `DATABASE_URL` = URL do **pooler** do Neon
- `CORS_ORIGINS` = endereço do site (passo 4), sem barra no final
- `INCLUDE_DEMO` = false
- `HTTP_USER_AGENT` = EcoMapaDF/1.0 (contato: seu-email)
- **Não** defina `JWT_SECRET` (o painel admin fica desligado).
```bash
npx vercel --prod
curl https://SEU-API.vercel.app/api/health
```

## 4. Site na Vercel
```bash
cd ~/Documents/ecomapa-df/frontend
npx vercel          # projeto: ecomapa-df; pasta: ./
```
Variáveis (Production): `NEXT_PUBLIC_API_URL` = `https://SEU-API.vercel.app/api`; `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`; (opcional) `NEXT_PUBLIC_GOOGLE_MAP_ID`.
```bash
npx vercel --prod
```

## 5. Ajustes finais
1. Volte ao projeto da API, ajuste `CORS_ORIGINS` para o endereço de produção do site e rode `npx vercel --prod` de novo na pasta `backend`.
2. No Google Cloud, em Credenciais > sua chave > Sites, acrescente `https://SEU-SITE.vercel.app/*`.
3. Abra o site e teste: ONLINE, mapa, pontos, filtros, rota.

## Problemas comuns
- **Erro de CORS no console**: `CORS_ORIGINS` diferente do endereço do site (https, sem barra final) ou API não reimplantada.
- **"O Google recusou a chave"**: endereço do site ausente nas restrições da chave.
- **API retorna erro 500**: `DATABASE_URL` sem `pgbouncer=true` ou com a URL direta; confira nos logs do projeto.
- **Primeira abertura lenta**: o banco do Neon estava dormindo; é normal.

# EcoMapa DF

Site com mapa interativo para encontrar **pontos de coleta de pilhas, baterias e óleo vegetal usado no Distrito Federal**.

O que o usuário pode fazer:

- Ver no mapa os pontos de coleta do DF, agrupados em clusters, com cores diferentes por material. O site usa o **Google Maps** quando há uma chave válida e troca sozinho para o **OpenStreetMap** (grátis, sem chave) quando a chave falta ou é recusada.
- **Filtrar** por material (pilhas, baterias, óleo vegetal), por região administrativa e por distância (até 1, 5, 10 ou 20 km).
- **Buscar** por nome, endereço ou região, com autocompletar.
- Usar a **geolocalização** do navegador para listar os pontos mais próximos (avisa se a pessoa estiver fora do DF).
- Ver um card de cada ponto com endereço, horário, telefone, **fonte da informação e data da última atualização**.
- **Indicar um novo ponto**. A indicação entra como pendente e só é publicada depois de verificada.

Regra central do projeto: **nenhum ponto é inventado**. Todo ponto precisa de endereço, fonte e data. A API pública mostra apenas os pontos com status `VERIFIED`.

Fontes usadas hoje (detalhes em [`docs/pontos-pesquisados.md`](docs/pontos-pesquisados.md)):

- **SLU-DF**: 28 Papa-Entulhos que recebem óleo de cozinha (`oleo-papa-entulho.geocoded.csv`).
- **Sema-DF**: mapa de Pontos de Entrega Voluntária da logística reversa, com 92 pontos de pilhas e baterias e, em `pontos-sema.csv`, também pontos de óleo.
- **Green Eletron**: lista antiga de 2021, marcada como `PENDING` e não publicada até ser confirmada.

## Tecnologias

| Camada | Tecnologias |
|---|---|
| Frontend | Next.js 14 (App Router), React 18, Bootstrap 5, Framer Motion, lucide-react. Mapa: Google Maps JavaScript API com MarkerClusterer, ou Leaflet + OpenStreetMap com leaflet.markercluster como alternativa gratuita |
| Backend | Node.js 20+, Express 4, Prisma 6, Zod (validação), Pino (logs), Helmet, CORS, rate limit |
| Banco | PostgreSQL 16 com PostGIS, `unaccent` e `pg_trgm` (busca por proximidade e por texto sem acento) |
| Infra | Docker Compose para o banco local. Em produção: Vercel (site e API) e Neon (banco) |

## Pré-requisitos

- **Node.js 20 ou mais recente**
- **Docker** (para subir o PostgreSQL com PostGIS localmente)
- Opcional: uma **chave da Google Maps JavaScript API** (exige conta de faturamento no Google Cloud). Sem ela, o site usa o OpenStreetMap automaticamente. Passo a passo em [`docs/google-maps.md`](docs/google-maps.md).

## Instalação

### 1. Banco de dados

Na raiz do projeto:

```bash
docker compose up -d
```

Isso sobe o container `ecomapa-db` (PostGIS 16) na porta `5432`, com usuário `ecomapa`, senha `ecomapa_dev` e banco `ecomapa`. Essas credenciais servem só para desenvolvimento.

### 2. Backend (API)

```bash
cd backend
cp .env.example .env
npm install
npm run setup
```

O `npm run setup` executa, nesta ordem:

1. `prisma generate`: gera o cliente do Prisma.
2. `prisma migrate dev`: cria as tabelas.
3. `db:postgis`: ativa as extensões PostGIS, `unaccent` e `pg_trgm` e cria o índice espacial.
4. `db:seed`: cadastra os 3 materiais e as 35 regiões administrativas. **O seed não cria pontos de coleta.**

Em seguida, importe os pontos:

```bash
npm run import:csv -- data/oleo-papa-entulho.geocoded.csv
npm run import:csv -- data/pontos-sema.csv
```

Acrescente `--dry-run` para validar o CSV sem gravar nada no banco.

### 3. Frontend (site)

```bash
cd frontend
cp .env.example .env.local
npm install
```

No `.env.local`, preencha `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` se quiser usar o Google Maps. Se deixar vazio, o mapa usa o OpenStreetMap.

## Como rodar

Use dois terminais, com o banco já rodando (`docker compose up -d`):

```bash
# Terminal 1: API em http://localhost:4000/api
cd backend
npm run dev

# Terminal 2: site em http://localhost:3000
cd frontend
npm run dev
```

Para confirmar que a API está no ar: `curl http://localhost:4000/api/health`.

Para rodar em modo de produção: `npm start` no backend, e `npm run build && npm start` no frontend.

## Variáveis de ambiente

### `backend/.env`

| Variável | Padrão | Descrição |
|---|---|---|
| `DATABASE_URL` | (obrigatória) | URL de conexão do PostgreSQL |
| `PORT` | `4000` | Porta da API |
| `NODE_ENV` | `development` | `development`, `test` ou `production` |
| `CORS_ORIGINS` | `http://localhost:3000` | Origens permitidas, separadas por vírgula |
| `INCLUDE_DEMO` | `false` | Se `true`, exibe pontos marcados como demonstração (`isDemo`) |
| `LOG_LEVEL` | `info` | Nível de log do Pino |
| `NOMINATIM_CONTACT` | (nenhum) | Seu e-mail. Obrigatório só para o script `geocode:csv` |
| `HTTP_USER_AGENT` | `EcoMapaDF/0.3` | User-Agent usado nas consultas ao Nominatim |

### `frontend/.env.local`

| Variável | Descrição |
|---|---|
| `NEXT_PUBLIC_API_URL` | URL absoluta da API, terminando em `/api` (padrão: `http://localhost:4000/api`) |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Opcional. Chave da Google Maps JavaScript API. Vazia ou recusada pelo Google = OpenStreetMap |
| `NEXT_PUBLIC_GOOGLE_MAP_ID` | Opcional. Map ID com estilo escuro, recomendado em produção |

## Endpoints da API

Todas as rotas ficam sob `/api`. Há limite de 120 requisições por minuto por IP, e as respostas `GET` vão com cache de 30 segundos.

| Método | Rota | Parâmetros |
|---|---|---|
| GET | `/health` | |
| GET | `/collection-points` | `material?`, `region?`, `page`, `limit` (máx. 500) |
| GET | `/collection-points/nearby` | `lat`, `lng`, `radiusKm?` (máx. 100), `material?`, `limit?` |
| GET | `/collection-points/search` | `q` (mín. 2 caracteres), `material?`, `page`, `limit` |
| GET | `/collection-points/suggest` | `q` (para autocompletar) |
| GET | `/collection-points/:id` | `id` (UUID) |
| GET | `/materials` | |
| GET | `/regions` | Cada região vem com `pointCount`, o número de pontos públicos |
| POST | `/suggestions` | `name`, `address`, `materials[]`, `region?`, `phone?`, `notes?`. Limite de 5 por hora por IP |

- `material` aceita os slugs `pilhas`, `baterias` e `oleo-vegetal`.
- `region` aceita o slug da região, por exemplo `taguatinga` ou `aguas-claras`.

## Scripts de dados (backend)

| Comando | O que faz |
|---|---|
| `npm run import:csv -- <arquivo.csv> [--dry-run]` | Importa pontos de um CSV. Valida cada linha, exige fonte e data e rejeita coordenadas fora do DF |
| `npm run geocode:csv -- <arquivo.csv> [--force]` | Preenche latitude e longitude a partir do endereço, via Nominatim. Gera `*.geocoded.csv` e imprime um link para conferir cada ponto |
| `node scripts/fill-coords-slu.js <pagina.html> <csv>` | Pega as coordenadas exatas dos links Google Maps/Waze da página de Papa-Entulhos do SLU |
| `node scripts/sema-kml-to-csv.js <mapa.kml> [--list] [--with-oleo] [--skip-near=<csv>] [--status=...]` | Converte o mapa da Sema-DF (KML exportado do Google My Maps) em CSV, identificando a região de cada ponto |
| `npm run db:seed` | Cadastra ou atualiza materiais e regiões |

O modelo de CSV está em [`backend/data/collection-points.template.csv`](backend/data/collection-points.template.csv). Na coluna `materials`, separe os valores com `|` (por exemplo, `pilhas|baterias`).

Fluxo recomendado para dados novos: coletar, preencher o CSV, geocodificar, conferir os links no mapa, rodar `--dry-run` e então importar. Mais detalhes em [`docs/fontes-de-dados.md`](docs/fontes-de-dados.md).

## Estrutura de pastas

```
ecomapa-df/
├── docker-compose.yml          PostgreSQL 16 + PostGIS para desenvolvimento
├── backend/                    API REST (Express + Prisma)
│   ├── index.js                Entrada para deploy na Vercel (exporta o app Express)
│   ├── src/
│   │   ├── server.js           Entrada local: sobe o servidor e faz o encerramento gracioso
│   │   ├── app.js              Monta o Express (helmet, CORS, compressão, rate limit, rotas)
│   │   ├── config/env.js       Lê e valida as variáveis de ambiente com Zod
│   │   ├── lib/                Instâncias do Prisma e do logger (Pino)
│   │   ├── middlewares/        Validação de requisições e tratamento de erros
│   │   ├── routes/             collection-points, materials, regions, suggestions, health
│   │   ├── services/           pointsService: consultas de listagem, proximidade (PostGIS) e busca
│   │   └── utils/              Cache em memória, geografia (limites do DF, distância) e texto
│   ├── prisma/
│   │   ├── schema.prisma       Modelos: Region, Material, CollectionPoint, UserSuggestion
│   │   ├── migrations/         Migrações do banco
│   │   ├── postgis.sql         Extensões e índice espacial
│   │   └── seed.js             Materiais e regiões administrativas
│   ├── scripts/                Importação, geocodificação e conversão de fontes (SLU, Sema)
│   └── data/                   CSVs de pontos pesquisados e o modelo de CSV
├── frontend/                   Site (Next.js)
│   ├── vercel.json             Configuração de deploy na Vercel
│   └── src/
│       ├── app/                layout.js, page.js (página única) e globals.css
│       ├── components/         Header, Hero, SearchBox, MapSection, FiltersPanel, ResultsList,
│       │                       PointCard, SuggestForm, AboutContact, ...
│       │                       CollectionMap escolhe o mapa: GoogleMap ou OsmMap (OpenStreetMap)
│       ├── hooks/              usePoints, useGeolocation, useDebounce
│       └── lib/                Cliente da API, carregamento do Google Maps, constantes e formatação
├── docs/
│   ├── fontes-de-dados.md      Política de dados e fontes candidatas
│   ├── pontos-pesquisados.md   O que já foi pesquisado, com fonte e data
│   ├── google-maps.md          Como criar e restringir a chave do Google Maps
│   └── publicacao.md           Publicação gratuita na Vercel + Neon
└── ecomapa-df/                 Cópia antiga e parcial do projeto (rotas OSRM e painel admin), não usada pelo app atual
```

## Publicação

O passo a passo para publicar de graça (banco no Neon, API e site na Vercel) está em [`docs/publicacao.md`](docs/publicacao.md).

## Observações

- O `package.json` do backend ainda lista os scripts `geocode:regions` e `admin:create`, mas os arquivos correspondentes não existem em `backend/scripts/`. Eles só aparecem na pasta antiga `ecomapa-df/`.
- O frontend já tem estilos e suporte no mapa para desenhar rotas, mas o backend atual não tem o endpoint `/route`.

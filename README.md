## 📚 Nosso TBR

**Nosso TBR** é uma aplicação para organização e acompanhamento de leituras, feita para ajudar leitores a gerenciar listas de livros, acompanhar o progresso, registrar citações, criar cronogramas de leitura e visualizar estatísticas.

Este `README` é o **documento de referência do projeto** e deve ser mantido sempre atualizado – tanto por pessoas quanto por novos agentes de IA.

---

### 🎯 Objetivo deste README (para pessoas e agentes)

- **Documentar o contexto do produto** (o que o sistema resolve e para quem).
- **Mapear as principais funcionalidades e fluxos de uso**.
- **Explicar a arquitetura e organização de pastas**.
- **Servir como guia de contribuição** (como criar novas features e como documentá‑las aqui).

Sempre que uma nova feature for criada, **atualize, no mínimo**:

- **Mapa de funcionalidades** (seção “Funcionalidades principais”).
- **Fluxos principais** (se alterarem a jornada do usuário).
- **Arquitetura / módulos** (se surgir um novo módulo em `src/modules` ou um novo serviço em `src/services`).

---

## 🚀 Como rodar o projeto

### 📦 Instalação

```bash
git clone https://github.com/seu-usuario/nosso-tbr.git
cd nosso-tbr
yarn install
```

### ▶️ Execução em desenvolvimento

```bash
yarn dev
```

### 🏗 Build e produção

```bash
# Criar a build
yarn build

# Rodar a build
yarn start
```

### 🧪 Testes

```bash
# Rodar testes com coverage
yarn test

# Rodar testes em modo watch
yarn test:watch

# UI do Vitest
yarn test:ui
```

---

## 🛠 Tecnologias e ferramentas

Projeto construído principalmente com:

- **Next.js 15** (App Router, `src/app`, `next dev --turbopack`)
- **React 19** + **TypeScript**
- **Supabase** (`@supabase/supabase-js`, `@supabase/ssr`) – banco de dados e autenticação
- **TanStack Query** (`@tanstack/react-query`) – cache e orquestração de chamadas assíncronas
- **Zustand** – store de estado global (`userStore`, hooks de autenticação etc.)
- **React Hook Form** + **Zod** – formulários tipados e validação
- **Tailwind CSS 4** + **shadcn/ui** + **Radix UI** – design system e componentes de UI
- **Vitest** + **Testing Library** – testes unitários/comportamentais

**Identidade visual:** o favicon e o ícone da aba usam a marca dos três livros (violeta, teal e rosa) já presente no `LogoIcon` do header. Arquivos em `src/app/icon.svg`, `src/app/icon.png`, `src/app/apple-icon.png` e `public/favicon.ico`.

Script útil relacionado ao Supabase:

```bash
yarn update-types
```

Gera os tipos do banco em `src/types/supabase.ts` a partir do projeto configurado no Supabase.

---

## 🏗 Arquitetura geral

- **Rotas (camada de página)**
  - Local: `src/app/(main)/**/page.tsx` e `src/app/(auth)/**/page.tsx`.
  - Responsáveis por orquestrar dados de servidor/SSR e renderizar os módulos de tela.

- **Módulos de funcionalidade**
  - Local: `src/modules/<feature>/`.
  - Cada módulo concentra **componentes de tela**, **hooks**, **tipos** e, às vezes, **services específicos da feature**.
  - Ex.: leitura coletiva em `src/modules/collectiveReading` (rota `(main)/collective-reading/...`, API `collective-reading-comments`).

- **Serviços de domínio**
  - Exemplo: `src/services/books/` com:
    - `bookQuery.builder.ts`: construção fluente de queries (filtros de gênero, leitores, status, paginação, busca textual etc.).
    - `books.mapper.ts`: mapeamento entre dados do banco (Supabase) e o domínio (`BookDomain`).
    - `books.service.ts`: orquestração de consultas, aplicação de filtros e tratamento de erros.

- **Estado global e stores**
  - Local: `src/stores/**`.
  - Ex.: `useUserStore`, hooks de autenticação como `useIsLoggedIn`, controle de logout, etc.

- **Componentes compartilhados**
  - Local: `src/components/**`.
  - Exemplos: `ListGrid`, `confirmDialog`, componentes de UI (`button`, `card`, `pagination`, `skeleton`), etc.

> **Regra importante**: mantenha a lógica de negócio em **hooks** e **services**, deixando os componentes focados em **renderização** e **interação com o usuário**.

---

## 📚 Funcionalidades principais

Abaixo um mapa das principais telas e domínios da aplicação. Sempre que uma nova tela/fluxo importante for criado, **adicione um item aqui**.

### 🏠 Home (`/`)

- Lista de **todos os livros** cadastrados para visitantes e, para usuários logados, visões combinadas pela seção **Visão** na própria home.
- Abas **`Todos`** / **`Leituras conjuntas`** / **`Seguindo`** (`?view=` `todos` \| `joint` \| `seguindo`) usando `router.replace` na query string (**SPA**, sem reload de página inteira): ao alternar, o React Query dispara nova busca pela chave atualizada.
- **`Seguindo`**: lista livros relacionados apenas a **`following_id`** em `user_followers` para o usuário atual (consulta restrita aos IDs obtidos pelo `UserSocialService.getFollowingIds`), **excluindo** livros em que o próprio usuário aparece em **`readers`** ou é **`chosen_by`**. Leituras **individuais privadas** (RN56) permanecem ocultas para quem não segue o dono; **seguidores** enxergam esses livros na aba Seguindo e no perfil do membro. Nessa visão o `BookCard` **não** exibe favoritar nem o menu **⋮** (o livro não é do usuário logado) e mostra **Adicionar à biblioteca**.
- **`Todos`** (usuário logado): continua unindo você e perfis que você segue nos chips de leitor.
- **Filtros avançados** usando `BookQueryBuilder`:
  - Gênero (`gender`)
  - Leitores (ex.: “Matheus”, “John Doe”)
  - Status da leitura (`not_started`, `reading`, `finished`)
  - Busca textual (título, autor, etc.).
- **Paginação** com tamanho de página fixo.
- Ações principais:
  - **Criar/editar livro** via modal `BookUpsert`. Após criar (ou cancelar), o formulário — inclusive a busca automática por título/ISBN — volta ao estado vazio.
  - **Importar vários livros** no mesmo modal, na opção **Vários livros**: envia um .csv ou .txt do modelo Nosso TBR ou um export do Goodreads (`POST /api/books/import`). Cada linha inválida fica de fora; a importação não gera notificação de novos livros.
  - **Avaliar leitura finalizada com 1–5 estrelas** (tabela `book_reading_ratings`, apenas para o próprio usuário): convite opcional depois de marcar como **Terminei a Leitura** e ajustes no próprio cartão quando o livro não está em modo estante.
  - **Criar/editar estante** via modal `CreateEditBookshelves`.
  - **Adicionar livro à estante** a partir do card (`AddBookToShelf`): persiste na API e exibe toast de confirmação **sem redirecionar** para `/bookshelves/[id]`; o acesso à tela de estantes continua pelo menu ou links explícitos.
  - **Favoritar** (coração) e **menu ⋮** do `BookCard` só para quem **participa** do livro (`user_id`, `chosen_by` ou `readers`). Favoritar exige ainda status `finished`. Livros de outras pessoas continuam visíveis (detalhes, leitores, status), sem esses controles, e ganham o botão **Adicionar à biblioteca** (cria uma cópia sua em `not_started`, sem alterar o livro original).
  - **Recap de leitura** (módulo `src/modules/readingRecap`, só com sessão): botão **Compartilhar leituras** no chrome da Home (não no dock de Adicionar livro / Indicação com IA) abre um modal com o mesmo título, filtro próprio de dia, mês ou ano (default: ano civil de hoje) e gênero opcional, oculto até o leitor habilitar. O modal só troca o skeleton pelo conteúdo quando as capas da primeira vista já carregaram. Gera PNG 9:16 com todas as leituras `finished` cujo `end_date` cai no período (sem capa cadastrada entra o placeholder); preview e download usam os mesmos livros e a mesma capa (Open Library inclusive; o proxy da PNG segue o CDN `archive.org`); falha de load não remove ninguém. Só o leitor tira um livro pelo X no preview. Até 12 capas por imagem (3×4, tamanho do BookCard); com mais de uma PNG o preview navega na horizontal com setas e dots (uma imagem, vazio, carregamento ou erro não mostra controles); o app baixa o arquivo e não publica nem abre rede social. Independente do filtro de ano da Home.
  - **Tutorial de boas-vindas** (módulo `src/modules/onboarding`): no **primeiro login** (`users.welcome_tutorial_seen_at` nulo) a Home abre um dialog com três passos — seguir leitores, cadastrar livros e Indicação com IA. A marca de visto é gravada ao exibir; contas já existentes recebem backfill na migration. Reabertura manual em **Meu perfil**.
  - **Aviso de zero-seguindo**: se o leitor ainda não segue ninguém, a Home abre um **modal** com recomendações (até 5) por afinidade de gênero; ele pode seguir vários da lista sem o modal fechar — só fecha ao dispensar ou ir à Comunidade. Empty states de rede apontam para `/community`.

### 📖 Minhas Leituras (`/my-books`)

- Lista de livros **associados ao usuário logado**.
- Mesma experiência de filtros da Home (gênero, leitores, status, busca).
- Paginação própria usando o componente de `Pagination`.
- Ações principais:
- Criar/editar livro via `BookUpsert`.
  - Criar/editar estantes associadas aos livros.

### 🧘 Foco de leitura (`/focus`)

- Tela pública para reservar um período de leitura, com alternância entre **Timer regressivo** e **Cronômetro livre**.
- O Leitor pode vincular um livro em leitura (capa, título, autor e progresso) ou usar o **modo livre**. A lista vem dos livros com `status: reading` do usuário.
- Com um livro vinculado, o Leitor informa a **página atual** e a **página pretendida**; a meta de páginas é derivada do intervalo entre elas. No modo livre, a meta é informada diretamente, com preenchimento rápido (5, 10 e 20) ou valor livre. A duração é sugerida automaticamente (`ceil(páginas restantes / velocidade)`) e pode ser aceita em um clique ou editada; sem meta, a tela mostra quantas páginas o tempo selecionado deve render (`floor(minutos × velocidade)`) e o tempo estimado até a página pretendida ou até o fim do livro.
- A velocidade começa em 1,0 página/minuto e passa a ser calculada pela média páginas/minuto das sessões registradas após três sessões válidas.
- Controles de **Iniciar foco**, **Pausar** / **Continuar**, **Começar de novo**, **Encerrar e registrar** e **Reiniciar**. O tempo e uma barra de progresso acompanham a sessão; o mudo fica na própria tela.
- Ao chegar a zero ou ao encerrar manualmente uma sessão de pelo menos 1 minuto, um diálogo pré-sugere a página final (página atual + meta ou páginas estimadas). O registro salva duração efetiva, livro, meta, páginas lidas e data; ao atingir a última página, o livro é finalizado pela regra existente de transição de status.
- Estado ativo (início, término previsto, livro, página pretendida, meta, pausa e mudo) fica persistido no navegador e é restaurado após recarregamento. Página atual e histórico de sessões também são locais, por usuário; o resumo da PR relaciona a migração de banco necessária para torná-los canônicos.
- O Aviso sonoro do foco usa Web Audio API, é desbloqueado no clique de iniciar/continuar e não pede notificação do sistema. O cronômetro usa o horário de término como referência, então também acerta o fim após a aba ficar em segundo plano.

### 🗂 Estantes (`/shelves` e `/bookshelves/[id]`)

- **`/shelves`** – gestão de estantes:
  - Lista de estantes (`ListGrid<BookshelfDomain>`).
  - Criação/edição de estantes (`CreateEditBookshelves`).
  - Adição de livros a uma estante via `AddBookToBookshelfDialog` (o mesmo livro não pode ser associado duas vezes à mesma estante: validação na API `POST /api/shelves/[id]/books/[bookId]`, índice único `(shelf_id, book_id)` e feedback genérico *Não é possível adicionar o livro.* quando a ação não é permitida).
- **`/bookshelves/[id]`** – livros de uma estante específica:
  - Carrega livros de uma estante com `BookshelfServiceBooks`.
  - Chips de ordenação (`SortFilterChips` com `variant="shelf"`): por **data de início** e **data de finalização** da leitura (`start_date_*` / `end_date_*`, mais antigo ↔ mais recente) e por **páginas**; escolha sincronizada à query `?sort=...` para persistir ao recarregar.
  - Renderiza os livros usando `BookCard` com contexto de estante (`isShelf`).
  - Remover pelo menu do card tira só o vínculo com aquela estante (confirmação deixa explícito que o livro não é excluído da biblioteca); a lista atualiza via invalidação da query `bookshelf-books`.

### ✍️ Autores (`/authors`)

- Tela de **CRUD de autores** com paginação, search e contagem de livros.
- Usa `AuthorsService` + `TanStack Query` para:
  - Listar autores com total de livros.
  - Buscar por nome com debounce.
  - Criar/editar autor via modal `AuthorUpsert`.
  - Deletar autores com `ConfirmDialog` e feedback via `toast`.
- Ação extra:
  - Ver livros de um autor redirecionando para a Home filtrada por `authorId`.
- Acesso exclusivo de **admin** (gestão completa); criação pontual de autor no fluxo de livro permanece para autenticados.

### 🛡 Administração (`/admin`)

- Lista todos os usuários (`display_name`, `email`, `tier`) com ações de **promover a admin** e **excluir**.
- **Convites de cadastro:** gera links `/register?invite=…` com validade de **24 horas** (`register_invites`), lista os ativos e permite copiar. Cadastro multi-uso até expirar.
- APIs: `GET /api/admin/users`, `GET|POST /api/admin/invites`, mutações em `/api/admin/users/[id]`.

### 💬 Citações (`/quotes/[title]/[id]`)

- Tela de **citações ligadas a um livro específico**.
- Usa o hook `useQuotes` para:
  - Buscar citações do livro.
  - Criar/editar citação via `UpsertQuoteModal`.
  - Deletar citação com confirmação (`ConfirmDialog`).
- Interface:
  - Cards por citação (`Card` + `CardDescription`).
  - Indicação de página (`quote.page`).
  - Esqueleton loading enquanto carrega.

### 👥 Leitura coletiva (`/collective-reading/[id]/[title]`)

- Espaço para livros com **mais de um leitor** em `readers`, acessível pelo link no `BookCard` (usuário logado e participante do livro).
- Exibe o **próximo dia do cronograma** do usuário atual (primeira linha não concluída; se tudo concluído, último dia; sem cronograma, convite para criar em `/schedule/...`).
- **Comentários** persistidos em `collective_reading_comments`; criação via `POST /api/collective-reading-comments` e remoção pelo autor via `DELETE /api/collective-reading-comments/[id]` (**RN59** no Obsidian). **Curtir / não curtir** por comentário: tabela `collective_reading_comment_reactions`, `POST /api/collective-reading-comment-reactions` (um voto por utilizador, comutável). Atualização **em tempo real** entre clientes via Supabase **Realtime** (`postgres_changes` em comentários e reações).

### 📅 Cronograma de Leitura (`/schedule/[id]/[title]`)

- Criação e acompanhamento de **cronogramas de leitura** por livro.
- Usa `useSchedule` para:
  - Criar um novo cronograma (`CreateScheduleForm`).
  - Listar cronogramas existentes em tabela (`ScheduleTable`).
  - Marcar capítulos como concluídos.
  - Excluir itens do cronograma.
- Diferencia entre:
  - Estado vazio (`emptySchedule`) → exibe formulário de criação.
  - Cronograma existente (`shouldDisplayScheduleTable`) → exibe tabela com ações.

### 📊 Estatísticas de Leitura (`/stats`)

- Dashboard com **métricas agregadas de leitura por leitor**:
  - Total de livros.
  - Total de páginas lidas.
  - Gênero mais lido (usando `getGenderLabel`), pelo volume de páginas dos livros concluídos.
  - Autor mais lido, pelo volume de páginas dos livros concluídos.
  - Ranking de autores e ranking de gêneros do leitor logado, abaixo do ranking de leitura, com até 5 itens por página.
- Visualizações:
  - **Gráfico de barras** (`BarChart`) – livros por ano.
  - **Gráfico de pizza** (`PieChart`) – colaboração/leitura entre leitores.
- Permite selecionar leitor via `<Select>`; rota é sincronizada com query string (`/stats?reader=Nome`).

### 👤 Perfil (`/profile` e `/profile/[userId]`)

- **Meu perfil:** conta (e-mail, datas, avatar DiceBear), atividade de leitura (cadastrados / lidos / lendo), gêneros em destaque, favoritos, hub (Estatísticas / Estantes / Comunidade) e contagens de rede clicáveis (`?view=seguindo|seguidores`).
- **Perfil de membro:** mesma vitrine de leitura (com privacidade INVOKER), totais de rede, favoritos e seguir — **sem** e-mail.
- Atividade e gêneros reusam as RPCs da Comunidade filtradas por `readerId` (`ProfileReadingService`).

### 📝 Resenhas (`/reviews`)

- Feed autenticado com as abas **Geral**, **Seguindo** e **Minhas resenhas**.
- O ícone de **Resenhas** na navegação ganha um aviso quando existe resenha visível de outro leitor publicada depois da última leitura do feed Geral. O aviso some depois que a Geral já mostrou todas essas resenhas novas. A marca fica em `user_review_feed_reads`, com RPCs `get_unread_review_cursors` (paginado) e `mark_review_feed_seen(p_seen_at, p_seen_id)`, avançando só até a resenha que o feed mostrou.

### 🤝 Comunidade (`/community`)

- Tela autenticada para **descobrir leitores** (exceto o usuário logado): avatar, nome, quantidade de livros cadastrados e lidos, livro em leitura quando houver, seguir / deixar de seguir.
- Contagens de **seguindo** e **seguidores**; recortes **Todos** / **Seguidores** / **Seguindo** (`?view=`).
- Busca local por nome. Modal com a mesma atividade, gênero mais lido, gênero com mais livros cadastrados e atalho ao perfil do membro.
- Gêneros via RPC `get_community_reader_genres()` e atividade via `get_community_reader_activity()`, ambas **SECURITY INVOKER** (respeitam RLS de livros privados).
- Meu perfil deixa de listar o diretório completo e aponta para esta tela.

### 🔐 Autenticação & Recuperação de Senha

- **Login (`/auth`)**
  - Formulário com `loginAction` + `useActionState`.
  - Exibe mensagens de erro/sucesso.
  - Acesso ao fluxo de “esqueci a senha”.

- **Esqueci a senha (`/forgot-password`)**
  - Form simples para enviar email de recuperação (`useForgotPassword`).
  - Feedback de loading e sucesso.

- **Reset de senha (`/reset-password`)**
  - Valida sessão do Supabase antes de permitir troca de senha.
  - Form para nova senha (`useResetPassword`).
  - Feedback de sucesso/erro.

---

## 🧱 Padrões de código e organização

### Componentização e hooks

### Co-location obrigatória de implementação + teste

Para manter consistência estrutural entre features, **todo arquivo de implementação que tenha teste associado deve viver em uma pasta própria com seu teste ao lado**.

✅ **Padrão obrigatório**

```text
feature-name/
  feature-name.ts(x)
  feature-name.test.ts(x) | feature-name.spec.ts(x)
  index.ts (quando fizer sentido para export público)
```

❌ **Evitar**

```text
components/
  feature-name.tsx
  feature-name.test.tsx
  feature-name1.tsx
  feature-name2.test.tsx
```

#### Regra prática para novas contribuições

- Se você criou `foo.ts`, `foo.tsx` ou `foo.service.ts` e também criou `foo.test.ts`, `foo.test.tsx`, `foo.spec.ts` ou `foo.spec.tsx`, então:
  - crie a pasta `foo/` (ou `foo.service/`, seguindo o nome-base já usado);
  - mova implementação e teste para dentro dela;
  - ajuste imports relativos e exportações (`index.ts`) do módulo pai para manter API estável.

#### Rule pronta (para adicionar na sua skill/projeto)

> **Regra:** Sempre que existir par implementação + teste com o mesmo basename no mesmo diretório, o par deve ser movido para uma pasta dedicada com o mesmo basename. Ex.: `bar.ts` + `bar.test.ts` ⟶ `bar/bar.ts` + `bar/bar.test.ts` (+ `bar/index.ts` quando necessário). Após mover, atualize imports e exports para manter compatibilidade pública.

- **Componentes de tela**:
  - Focados em renderizar UI, lidar com eventos e compor componentes menores.
  - Não devem conter lógica complexa de acesso a dados direto no componente.
- **Hooks (`useHome`, `useMyBooks`, `useQuotes`, `useSchedule`, etc.)**:
  - Encapsulam lógica de negócio, chamadas de serviço, uso de TanStack Query, estados derivados e side effects.
- **Types (`*.types.ts`)**:
  - Centralizam tipos específicos da feature (ex.: `BookDomain`, `BookshelfDomain`, `ClientQuotesProps`).

### Serviços

- **Regra geral**:
  - Services não conhecem UI; expõem funções assíncronas tipadas para serem consumidas pelos hooks.
  - Tratamento de erro centralizado com `ErrorHandler` e `RepositoryError` quando aplicável.

Exemplo de responsabilidades no domínio de livros:

- `BookQueryBuilder`: constrói a query (filtros, busca, paginação…).
- `BookMapper`: transforma o payload do Supabase em `BookDomain`.
- `BookService`: orquestra a chamada, aplica filtros válidos e normaliza erros.

---

## 📂 Estrutura de pastas (resumo)

Estrutura simplificada (apenas diretórios relevantes):

```text
src/
  app/
    (main)/
      page.tsx                 # Home
      my-books/page.tsx        # Minhas leituras
      shelves/page.tsx         # Estantes
      bookshelves/[id]/page.tsx# Livros de uma estante
      quotes/[title]/[id]/page.tsx
      schedule/[id]/[title]/page.tsx
      stats/page.tsx
      authors/page.tsx
    (auth)/
      auth/page.tsx
      forgot-password/page.tsx
      reset-password/page.tsx

  modules/
    home/
    readingRecap/
    myBooks/
    shelves/
    bookshelves/
    quotes/
    focus/
    schedule/
    authors/
    stats/
    auth/
    ...

  services/
    books/
    ...

  components/
  stores/
  types/
```

> **Quando criar um novo módulo**, mantenha esse padrão (pasta em `src/modules`, tipagem própria, hooks dedicados, integração via `src/app`).

---

## 🤝 Regras de contribuição

Para garantir qualidade e consistência:

- **Branches**
  - Não fazer `push` diretamente para `main` ou `develop`.
  - Toda mudança deve ser feita em uma branch dedicada:
    - `feat/<descricao>` – novas funcionalidades.
    - `fix/<descricao>` – correções de bugs.
    - `chore/<descricao>` – manutenção/refatoração/setup.

- **Pull Requests**
  - Sempre abrir PR contra `develop`.
  - Nenhum PR pode ser aprovado sem pelo menos **uma revisão**.
  - Atualize este `README` sempre que:
    - Criar uma nova tela/fluxo relevante.
    - Alterar comportamento importante de uma feature existente.

---

## 📓 Guia rápido para novos agentes

Quando você (agente) for implementar uma nova feature:

1. **Identifique o domínio**:
   - O que a feature afeta? Livros, autores, estantes, citações, cronogramas, estatísticas, autenticação ou outro?
2. **Escolha/Crie o módulo** em `src/modules`:
   - Reaproveite um módulo existente ou crie um novo (seguindo o padrão de hooks, tipos e componentes).
3. **Conecte a rota** em `src/app`:
   - Crie/ajuste o `page.tsx` correspondente na pasta `(main)` ou `(auth)`.
4. **Atualize este README**:
   - Adicione/atualize a seção em **“Funcionalidades principais”**.
   - Se criar um serviço novo em `src/services`, documente o papel dele em **“Arquitetura geral”**.
5. **Se possível, adicione testes**:
   - Use Vitest + Testing Library para novos hooks e componentes críticos.

Seguindo esses passos, o `Nosso TBR` permanece bem documentado e fácil de evoluir – tanto para humanos quanto para outros agentes de IA.

---

## 🙏 Agradecimentos

Obrigado a todas as pessoas que contribuem com código, ideias e feedback.  
Cada melhoria deixa o **Nosso TBR** mais útil para quem ama ler e organizar suas leituras.

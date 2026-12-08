// Conteúdo do manual do usuário (página /ajuda).
// Texto simples, em segunda pessoa. **negrito** é renderizado pela página.
// As capturas de tela ficam em public/ajuda/*.webp e usam dados fictícios.

export type Bloco =
  | { t: 'p'; x: string }
  | { t: 'h'; x: string }
  | { t: 'passos'; x: string[] }
  | { t: 'lista'; x: string[] }
  | { t: 'img'; src: string; alt: string; legenda?: string }
  | { t: 'celulares'; itens: { src: string; alt: string; legenda: string }[] }
  | { t: 'dica'; x: string }
  | { t: 'aviso'; x: string }
  | { t: 'tabela'; cab: string[]; linhas: string[][] }
  | { t: 'faq'; itens: { q: string; a: string }[] }

export interface Secao {
  id: string
  icone: string
  titulo: string
  resumo: string
  quem?: string
  blocos: Bloco[]
}

export const SECOES: Secao[] = [
  {
    id: 'primeiros-passos',
    icone: 'ti-rocket',
    titulo: 'Primeiros passos',
    resumo: 'Como entrar, conhecer o menu e usar o sistema no computador e no celular.',
    blocos: [
      { t: 'h', x: 'Como você recebe o seu acesso' },
      { t: 'p', x: 'Quem cadastra você é o administrador da empresa (ou alguém com a permissão "Gerenciar equipe"). Existem três situações, e cada uma tem um caminho diferente para a senha:' },
      { t: 'tabela', cab: ['Situação', 'Como fica a sua senha'], linhas: [
        ['Convite por e-mail', 'Você recebe um e-mail com um link e **cria a sua própria senha** ao aceitar. É o caminho mais comum.'],
        ['Cadastro com senha inicial', 'O administrador cadastra você já com uma **senha inicial** e passa para você por fora do sistema. Você entra direto, sem convite.'],
        ['Você já usa o sistema em outra empresa', 'O seu e-mail **já tem senha**. A senha é **uma só por e-mail**, a mesma em todas as empresas. Ao aceitar o convite, você digita a senha que já usa.'],
      ] },
      { t: 'h', x: 'Situação 1: aceitar um convite novo' },
      { t: 'passos', x: [
        'Abra o e-mail do convite (confira também a caixa de spam) e clique no link.',
        'A tela mostra a empresa e o perfil para o qual você foi convidado. Informe o **nome completo**.',
        'Crie uma **senha** (mínimo de 8 caracteres) e repita em **Confirmar senha**.',
        'Clique em **Aceitar convite e entrar**. Você já entra no sistema.',
      ] },
      { t: 'aviso', x: 'O link do convite vale por **7 dias**. Passou disso, peça ao administrador para **reenviar** o convite (ele faz isso em Usuários).' },
      { t: 'h', x: 'Situação 2: o administrador cadastrou você com senha' },
      { t: 'passos', x: [
        'Receba do administrador o seu **e-mail** e a **senha inicial**.',
        'Entre normalmente (veja "Entrar no sistema", logo abaixo).',
        'Troque a senha por uma só sua em **Meu perfil > Segurança**.',
      ] },
      { t: 'h', x: 'Situação 3: você já tem conta em outra empresa' },
      { t: 'passos', x: [
        'Abra o link do convite. Em vez de criar uma senha, a tela pede **Sua senha atual**: digite a senha que você já usa no Diário do Projeto.',
        'Clique em **Aceitar convite e entrar**. A nova empresa passa a aparecer na sua conta, com o perfil e as permissões dela.',
        'Se esqueceu a senha atual, volte ao login, use **Esqueci minha senha** e depois aceite o convite.',
      ] },
      { t: 'dica', x: 'Trocar a senha em uma empresa vale para todas as suas empresas, porque a senha é única por e-mail.' },
      { t: 'h', x: 'Entrar no sistema' },
      { t: 'passos', x: [
        'Acesse **diariodoprojeto.com.br** e clique em **Entrar**.',
        'Digite o **e-mail** e a **senha** e clique em **Entrar**.',
        'Se o seu e-mail estiver em **mais de uma empresa**, o sistema mostra a lista e pede para você **escolher a empresa** antes de continuar.',
      ] },
      { t: 'img', src: '/ajuda/login.webp', alt: 'Tela de login do Diário do Projeto', legenda: 'Tela de entrada: e-mail e senha.' },
      { t: 'p', x: 'Depois de entrar, você pode **trocar de empresa sem digitar a senha de novo**, em **Meu perfil > Empresas vinculadas**. Só se a senha de uma das empresas for diferente das demais é que o sistema pede a senha dela.' },
      { t: 'h', x: 'Não consegue entrar?' },
      { t: 'tabela', cab: ['O que aparece', 'O que fazer'], linhas: [
        ['E-mail ou senha incorretos', 'Confira o e-mail e a senha. Se não lembra, use **Esqueci minha senha**.'],
        ['Esqueci minha senha', 'Na tela de login, clique em **Esqueci minha senha**, informe o e-mail e abra o link que chega por e-mail. Crie a nova senha (mínimo de 8 caracteres). O link vale por **1 hora**; se expirar, peça outro.'],
        ['Muitas tentativas', 'Depois de **5 tentativas erradas em 30 minutos**, o acesso a partir daquele local fica bloqueado por cerca de **30 minutos**. Aguarde e tente de novo.'],
        ['Usuário inativo', 'O administrador desativou a sua conta. Peça para ele **reativar** em Usuários.'],
        ['Acesso suspenso', 'A conta da empresa está suspensa. Fale com o suporte.'],
        ['Convite expirado ou inválido', 'Peça ao administrador para **reenviar** o convite.'],
      ] },
      { t: 'h', x: 'Conhecer o menu' },
      {
        t: 'tabela',
        cab: ['Grupo', 'Item', 'Para que serve'],
        linhas: [
          ['Geral', 'Painel de Projetos', 'Visão geral de todos os projetos e acesso à pasta de cada um.'],
          ['Geral', 'Lista de RDOs', 'Todos os relatórios diários, com busca e filtros.'],
          ['Geral', 'Novo RDO', 'Abre a janela para criar um relatório diário de obra.'],
          ['Projeto', 'Aprovação', 'Tela dedicada aos RDOs que aguardam aprovação (só os pendentes). O número vermelho mostra quantos estão pendentes.'],
          ['Projeto', 'Lista de tarefas', 'Etapas e atividades de cada projeto (EAP).'],
          ['Projeto', 'Relatórios', 'Indicadores e gráficos de desempenho, com exportação em PDF. Só aparece para quem tem a permissão "Ver relatórios".'],
          ['Config.', 'Notificações', 'Escolha quais avisos por e-mail você quer receber.'],
          ['Config.', 'Usuários', 'Equipe, permissões e convites.'],
          ['Config.', 'Dados da empresa', 'Cadastro da empresa, plano e uso.'],
          ['Conta', 'Meu perfil', 'Seus dados, senha e assinatura digital.'],
        ],
      },
      { t: 'aviso', x: 'O que você consegue fazer em cada tela depende das **permissões** que o administrador da empresa liberou para você. Se faltar um botão ou aparecer um aviso de acesso, fale com o administrador.' },
      { t: 'h', x: 'Tema claro ou escuro' },
      { t: 'p', x: 'No canto inferior do menu lateral, ao lado do seu nome, há um botão com **lua** ou **sol**. Ele alterna entre o tema escuro e o claro, e o sistema lembra a sua escolha.' },
      { t: 'h', x: 'No celular' },
      { t: 'p', x: 'O sistema funciona no navegador do celular. O menu vira uma gaveta: toque no botão **☰** no canto superior esquerdo para abrir e escolher uma tela.' },
      {
        t: 'celulares',
        itens: [{ src: '/ajuda/mobile-painel.webp', alt: 'Painel de projetos no celular', legenda: 'Painel de projetos no celular.' }],
      },
    ],
  },

  {
    id: 'painel',
    icone: 'ti-layout-dashboard',
    titulo: 'Painel de projetos',
    resumo: 'Acompanhe todos os projetos, crie novos e use o menu de ações de cada um.',
    blocos: [
      { t: 'p', x: 'O **Painel de Projetos** é a tela inicial depois do login. No topo ficam os indicadores gerais; abaixo, a lista dos seus projetos.' },
      { t: 'img', src: '/ajuda/painel-lista.webp', alt: 'Painel de projetos em lista', legenda: 'Painel em modo lista.' },
      { t: 'h', x: 'Os indicadores do topo' },
      {
        t: 'tabela',
        cab: ['Indicador', 'O que mostra'],
        linhas: [
          ['Projetos ativos', 'Quantos projetos estão em andamento.'],
          ['RDOs emitidos', 'Total de relatórios diários registrados.'],
          ['Progresso médio', 'Média do avanço real dos projetos.'],
          ['Desvio médio', 'Diferença média entre o avanço real e o planejado. Verde = adiantado; vermelho = atrasado.'],
          ['Ocorrências abertas', 'Ocorrências registradas que ainda não foram resolvidas.'],
        ],
      },
      { t: 'h', x: 'Planejado × Real e desvio' },
      { t: 'p', x: '**Planejado** é o quanto da obra deveria estar pronto hoje, de acordo com as datas das atividades. **Real** é o quanto já foi executado, somando o avanço informado nos RDOs. O **desvio** é a diferença entre os dois: positivo (seta verde) significa adiantado; negativo (seta vermelha), atrasado.' },
      { t: 'h', x: 'Lista ou cartões' },
      { t: 'p', x: 'Use os botões **Lista** e **Cartões** (canto direito) para escolher como ver os projetos. O sistema lembra a sua escolha. Para encontrar um projeto, use a busca e os filtros de **grupo** e **status**.' },
      { t: 'img', src: '/ajuda/painel-cartoes.webp', alt: 'Painel de projetos em cartões', legenda: 'Painel em modo cartões.' },
      { t: 'h', x: 'Menu de ações do projeto (⋮)' },
      { t: 'p', x: 'Cada projeto tem um botão de **três pontos** com as opções abaixo.' },
      {
        t: 'lista',
        x: [
          '**Editar**: altera nome, descrição, contrato, empresa contratada, grupo, status, gestor, foto e datas.',
          '**Novo RDO**: abre a janela de novo RDO com este projeto já selecionado.',
          '**Relatório**: abre a tela de Relatórios (só aparece para quem tem a permissão "Ver relatórios").',
          '**Duplicar**: cria uma cópia do projeto. Você escolhe copiar só as configurações, ou também a estrutura de etapas e atividades (com o progresso zerado). RDOs, fotos e comentários nunca são copiados.',
          '**Excluir**: remove o projeto.',
        ],
      },
      { t: 'img', src: '/ajuda/menu-acoes.webp', alt: 'Menu de ações de um projeto', legenda: 'Menu de ações aberto em um cartão.' },
      { t: 'h', x: 'Criar um novo projeto' },
      {
        t: 'passos',
        x: [
          'Clique em **Novo projeto** (canto superior direito).',
          'Preencha o **nome** (obrigatório). Os demais campos ajudam a organizar: pedido de compra ou contrato, **empresa contratada ou contratante**, **grupo** (para agrupar projetos, como "Manutenção" ou "Unidade SP"), **gestor** e as datas de início e fim do contrato.',
          'Em **Empresa contratada** (ou **Empresa contratante**), digite o nome da empresa. O nome do campo muda conforme a configuração da sua empresa em **Dados da empresa** (veja a seção "Empresa, notificações e perfil").',
          'Se quiser, adicione uma **foto** do projeto.',
          'Clique em **Criar projeto**.',
        ],
      },
      { t: 'img', src: '/ajuda/novo-projeto.webp', alt: 'Janela de criação de projeto', legenda: 'Janela "Novo projeto".' },
      { t: 'dica', x: 'Status do projeto: **Não iniciado**, **Em andamento**, **Paralisado**, **Concluído** e **Cancelado**. Quando um projeto é marcado como **Concluído**, aparecem botões para baixar todos os RDOs em PDF e todas as fotos, vídeos e arquivos.' },
    ],
    quem: 'Criar, editar, duplicar e excluir projetos exige a permissão "Gerenciar projetos".',
  },

  {
    id: 'projeto',
    icone: 'ti-folder',
    titulo: 'Dentro de um projeto',
    resumo: 'Visão geral, quem tem acesso e quem precisa assinar os RDOs.',
    blocos: [
      { t: 'p', x: 'Ao clicar em um projeto no painel você entra na **pasta do projeto**, que tem três telas: **Visão geral**, **Acesso** e **Assinaturas**. Elas ficam no **menu lateral esquerdo**, num submenu logo abaixo de **Painel de Projetos** (aparece quando você está dentro de um projeto). Clique na setinha ao lado de Painel de Projetos para **recolher** ou reabrir esse submenu. **Acesso** e **Assinaturas** só aparecem para quem pode gerenciar o projeto.' },
      { t: 'h', x: 'Visão geral' },
      { t: 'p', x: 'Mostra os números do projeto (RDOs, atividades, ocorrências, comentários, fotos e vídeos), os **RDOs recentes** e as **fotos recentes** (dois quadros grandes, de tamanho fixo, com rolagem própria: mostram os 15 RDOs e as 24 fotos mais recentes, e **Ver tudo** abre o restante) e, rolando a página para baixo, as informações do contrato: prazo, progresso planejado e real, desvio, H/H total e duração. Clique em qualquer indicador para ver o conteúdo por trás do número. O indicador **Atividades** abre a lista de todas as atividades registradas nos RDOs, as da lista de tarefas e as **avulsas** (marcadas com a etiqueta "Avulsa"), com o andamento em cada RDO (por exemplo, "80% → 85% (+5%)", na mesma linha da atividade). As listas de **Atividades**, **Ocorrências**, **Mão de obra** e **Equipamentos** vêm **separadas por RDO/dia**, com uma linha por registro; **Condições climáticas** traz uma linha por dia. Para ver só a lista de tarefas, use o botão **Lista de tarefas** do alto da tela. Nas abas **Fotos**, **Vídeos** e **Anexos** desse mesmo painel você pode **escolher o que baixar**: marque a caixinha no canto de cada item, ou clique em **Selecionar tudo**, e depois em **Baixar selecionados**. O download vem num arquivo .zip, em pastas por dia, e a seleção vale entre as abas (dá para levar fotos e vídeos juntos). Isso funciona em qualquer projeto, não só nos concluídos. Para alterar os dados, use o botão **Editar**.' },
      { t: 'p', x: 'No alto da tela fica o botão **Novo RDO**: dentro da pasta de um projeto, tudo que você cria é daquele projeto, então o RDO já abre com o **projeto selecionado** (você só escolhe a data). O botão **Lista de tarefas**, ao lado, também abre só as etapas e atividades deste projeto.' },
      { t: 'img', src: '/ajuda/projeto-visao-geral.webp', alt: 'Visão geral de um projeto', legenda: 'Visão geral do projeto.' },
      { t: 'h', x: 'Acesso: quem pode ver este projeto' },
      { t: 'p', x: 'Por padrão, todo o time enxerga o projeto. Se você adicionar a primeira pessoa na tela **Acesso**, o projeto passa a ser **restrito**: só quem estiver na lista consegue vê-lo. Cada pessoa tem um nível:' },
      {
        t: 'tabela',
        cab: ['Nível', 'O que a pessoa pode fazer'],
        linhas: [
          ['Visualizar', 'Só vê os dados e os RDOs do projeto. Não cria nem edita nada nele.'],
          ['Editar', 'Pode criar e editar RDOs deste projeto.'],
          ['Gerenciamento total', 'Além de editar, gerencia o acesso e as assinaturas do projeto.'],
        ],
      },
      { t: 'img', src: '/ajuda/projeto-acesso.webp', alt: 'Tela Acesso do projeto', legenda: 'Tela Acesso com três pessoas e níveis diferentes.' },
      {
        t: 'passos',
        x: [
          'Na tela **Acesso**, escolha a pessoa em **Adicionar pessoa**.',
          'Escolha o **nível** (Visualizar, Editar ou Gerenciamento total).',
          'Clique em **Adicionar**. Para mudar o nível, use a lista ao lado do nome; para tirar a pessoa, clique no **X** vermelho.',
        ],
      },
      { t: 'aviso', x: 'Administradores e quem tem a permissão **Gerenciar projetos** enxergam todos os projetos, mesmo os restritos.' },
      { t: 'p', x: 'Pessoas marcadas como **só projetos liberados** (opção do convite e da tela Usuários) aparecem na lista com essa etiqueta. Elas só veem os projetos em que estão na lista, e o acesso delas **não restringe** o projeto para os demais: ele continua aberto ao time até que alguém sem essa marca seja adicionado.' },
      { t: 'h', x: 'Assinaturas: quem precisa assinar os RDOs' },
      { t: 'p', x: 'Defina quem aprova os RDOs deste projeto:' },
      {
        t: 'lista',
        x: [
          '**Aberta** (padrão): qualquer pessoa do time com permissão de aprovar RDOs pode assinar.',
          '**Pré-definida**: você escolhe **até 3 pessoas** (Assinante 1, 2 e 3). Só elas assinam os RDOs deste projeto, e o RDO só fica totalmente aprovado quando todas assinarem. **As assinaturas seguem a ordem**: o Assinante 2 só consegue assinar depois do 1, e o 3 só depois do 2.',
        ],
      },
      { t: 'img', src: '/ajuda/projeto-assinaturas.webp', alt: 'Tela Assinaturas do projeto', legenda: 'Modo "Pré-definida", com os três assinantes.' },
      { t: 'aviso', x: 'Na ordem de assinatura, quem ainda não está na vez vê a mensagem **"Aguardando a assinatura de ..."** no lugar do botão **Assinar** (o botão **Revisar** continua disponível para todos). Ao enviar o RDO, só o Assinante 1 recebe o aviso por e-mail; cada um dos próximos é avisado quando a vez dele chega. No modo **Aberta** não há ordem.' },
      { t: 'p', x: 'Depois de escolher, clique em **Salvar**.' },
    ],
    quem: 'Acesso e assinaturas são gerenciados por administradores, por quem tem "Gerenciar projetos" e por quem tem Gerenciamento total no projeto.',
  },

  {
    id: 'tarefas',
    icone: 'ti-list-check',
    titulo: 'Lista de tarefas (EAP)',
    resumo: 'Organize o projeto em etapas e atividades. É dela que vem o progresso da obra.',
    blocos: [
      { t: 'p', x: 'A **Lista de tarefas** é a Estrutura Analítica do Projeto (EAP): o projeto é dividido em **etapas** (por exemplo, "1.0 Fundação"), e cada etapa tem **atividades** ("1.1 Escavação"). Quando você preenche um RDO, informa o avanço dessas atividades, e o sistema calcula o progresso real do projeto.' },
      { t: 'img', src: '/ajuda/tarefas.webp', alt: 'Lista de tarefas com etapas e atividades', legenda: 'Etapas e atividades de um projeto.' },
      { t: 'p', x: 'No topo você escolhe o **projeto**, pode **buscar** uma atividade e **filtrar por status**. Os cartões mostram o total de atividades, quantas não foram iniciadas, em andamento, concluídas e em atraso, além dos percentuais **realizado** e **planejado**.' },
      { t: 'h', x: 'Criar etapas e atividades' },
      {
        t: 'passos',
        x: [
          'Clique em **Nova etapa**, informe o **número** (como 1.0) e o **nome** (como Fundação).',
          'Clique em **Nova atividade**, escolha a **etapa**, escreva a descrição e, se quiser, informe as datas de **início** e **término**, o **status** e o **% inicial**.',
          'Para corrigir ou apagar, use **Editar** e **Remover** na linha da etapa ou da atividade.',
        ],
      },
      { t: 'dica', x: 'As datas são opcionais, mas são elas que permitem calcular o **planejado** e o **desvio**. Atividades sem data entram no projeto com desvio zero.' },
      { t: 'p', x: 'O status da atividade é **Não iniciada**, **Em andamento**, **Concluída** ou **Em atraso**.' },
    ],
    quem: 'Criar, editar e excluir exige a permissão "Gerenciar tarefas". Quem não tem a permissão apenas consulta.',
  },

  {
    id: 'novo-rdo',
    icone: 'ti-file-plus',
    titulo: 'Criar um RDO',
    resumo: 'Como abrir um novo relatório diário de obra.',
    blocos: [
      { t: 'p', x: 'O **RDO (Registro Diário de Obra)** é o relatório do que aconteceu na obra em um dia: clima, equipes, equipamentos, atividades executadas, ocorrências e fotos.' },
      {
        t: 'passos',
        x: [
          'Clique em **Novo RDO** no menu (ou no botão do topo do painel, da lista de RDOs ou de dentro de um RDO). O Novo RDO abre como uma **janela** por cima da tela em que você está. Se você estiver dentro da pasta de um projeto, use o botão **Novo RDO** que fica no alto da pasta: o projeto já vem selecionado.',
          'Escolha o **projeto** e a **data**.',
          'Deixe marcada a opção **Copiar dados do RDO anterior** se quiser aproveitar horários, mão de obra e equipamentos do último RDO do projeto. Isso economiza bastante tempo. As atividades que ainda estão em andamento também vêm junto (começando com o percentual em que pararam); as que já chegaram a **100%** no RDO anterior, da lista de tarefas ou avulsas, não são copiadas.',
          'Clique em **Criar RDO**. O formulário abre para você preencher. Se desistir, clique em **Cancelar** (ou no **X**): a janela fecha e você continua na tela em que estava.',
        ],
      },
      { t: 'img', src: '/ajuda/novo-rdo.webp', alt: 'Janela Novo RDO', legenda: 'Janela Novo RDO: escolha de projeto e data.' },
      { t: 'dica', x: 'Se já existir um RDO do mesmo projeto naquela data, o sistema mostra um aviso com a lista dos RDOs existentes, para você conferir se não é uma duplicidade. Você ainda pode criar um novo.' },
      { t: 'aviso', x: 'O RDO é criado como **Rascunho**. Nada vai para aprovação até você clicar em **Enviar para aprovação**.' },
    ],
    quem: 'Exige a permissão "Emitir RDOs".',
  },

  {
    id: 'preencher-rdo',
    icone: 'ti-edit',
    titulo: 'Preencher o RDO',
    resumo: 'Cada parte do formulário, do clima às fotos, e os botões da barra inferior.',
    blocos: [
      { t: 'p', x: 'O formulário é dividido em seções numeradas. Você pode preenchê-lo aos poucos e salvar como rascunho a qualquer momento.' },
      { t: 'h', x: '1. Identificação' },
      { t: 'p', x: 'Mostra o **número do RDO**, a **data** (com o dia da semana), o projeto, o pedido de compra ou contrato, a empresa do projeto (o campo aparece como **Empresa contratada** ou **Empresa contratante**, conforme a configuração da sua empresa) e o gestor. O quadro verde resume o **prazo contratual**: datas, dias decorridos e dias restantes.' },
      { t: 'img', src: '/ajuda/rdo-identificacao.webp', alt: 'Seção Identificação do RDO' },
      { t: 'h', x: '2. Condições climáticas' },
      { t: 'p', x: 'Toque na condição da **manhã** e da **tarde**: tempo limpo, nublado, chuva ou tempestade. Para obras com turno da noite, use **Adicionar turno da noite**. Informe a **precipitação (mm)** e o **impacto no serviço**: **Nenhum**, **Parcial** ou **Total (paralisado)**.' },
      { t: 'img', src: '/ajuda/rdo-clima.webp', alt: 'Seção Condições climáticas' },
      { t: 'h', x: '3. Atividade, horários e progresso' },
      {
        t: 'passos',
        x: [
          'Informe o **início**, o **término** e o **intervalo (h)**. O sistema calcula o **total trabalhado**.',
          'Clique em **Adicionar atividade** e escolha uma atividade da **lista de tarefas** (ou marque **Atividade avulsa** para registrar algo fora da lista: basta informar o **nome**; a **etapa** é opcional).',
          'Para cada atividade, arraste a barra ou use os botões **−** e **+** do **ajuste fino** para informar o **percentual acumulado**. O campo **Avanço hoje** mostra quanto andou neste dia, e **Anterior** mostra o acumulado que já existia.',
          'Escreva em **Observações** o que foi executado no dia.',
        ],
      },
      { t: 'img', src: '/ajuda/rdo-atividades.webp', alt: 'Seção Atividade, horários e progresso' },
      { t: 'lista', x: [
        '**↑ e ↓**: mudam a posição da atividade na lista do RDO. A ordem que você deixar é a que aparece na aprovação e no PDF.',
        '**✎ (editar)**: aparece nas atividades avulsas e permite corrigir o **nome** e a **etapa** (a etapa é opcional).',
        '**✕**: remove a atividade deste RDO.',
      ] },
      { t: 'aviso', x: 'O percentual acumulado não pode ficar abaixo do que já tinha sido informado antes, nem passar de 100%.' },
      { t: 'h', x: '4. Mão de obra' },
      { t: 'p', x: 'Clique em **Adicionar mão de obra** e escolha as funções (pedreiro, servente, eletricista...). Para cada função informe a **quantidade** de pessoas e os horários de **entrada** e **saída**; o sistema calcula as **H/H** (horas-homem). Cada função tem uma categoria: **Direta**, **Indireta** ou **Terceirizada**. No cabeçalho aparece o total de H/H e a divisão por categoria.' },
      { t: 'img', src: '/ajuda/rdo-mao-de-obra.webp', alt: 'Seção Mão de obra' },
      { t: 'dica', x: 'Não achou a função? No seletor, use a opção para **cadastrar uma nova função**. Ela fica disponível para os próximos RDOs.' },
      { t: 'h', x: '5. Equipamentos' },
      { t: 'p', x: 'Clique em **Adicionar equipamento**, escolha na lista e informe a **quantidade** e uma observação, se precisar. Também dá para cadastrar um equipamento novo.' },
      { t: 'img', src: '/ajuda/rdo-equipamentos.webp', alt: 'Seção Equipamentos' },
      { t: 'h', x: '6. Ocorrências' },
      { t: 'p', x: 'Use **Registrar ocorrência** para anotar imprevistos: escolha o **tipo** (como atraso de material ou condição climática), informe o **início** e o **término** (o sistema calcula as horas impactadas) e **descreva** o ocorrido. Esses dados alimentam os gráficos de ocorrências nos Relatórios.' },
      { t: 'img', src: '/ajuda/rdo-ocorrencias.webp', alt: 'Seção Ocorrências' },
      { t: 'h', x: '7. Fotos, vídeos e arquivos' },
      { t: 'p', x: 'Toque em **Fotos** (JPG, PNG, HEIC), **Vídeos** (MP4, até 50 MB) ou **Arquivos** (PDF, DWG, DOCX e outros) para enviar. No celular, você pode tirar a foto na hora. Cada item aceita uma **legenda**.' },
      { t: 'img', src: '/ajuda/rdo-midias.webp', alt: 'Seção Fotos, vídeos e arquivos' },
      { t: 'h', x: '8. Comentários' },
      { t: 'p', x: 'Converse com a equipe dentro do próprio RDO. Escreva e envie (atalho **Ctrl+Enter**). É possível responder a um comentário e excluir os seus.' },
      { t: 'img', src: '/ajuda/rdo-comentarios.webp', alt: 'Seção Comentários' },
      { t: 'p', x: 'No alto da tela do RDO ficam dois botões: **Voltar à pasta do projeto** e **Novo RDO**. Com o RDO aberto (inclusive depois de enviado para aprovação), o **Novo RDO** abre a janela de novo RDO já com o projeto selecionado, sem precisar sair do RDO.' },
      { t: 'h', x: 'Barra de botões na parte de baixo' },
      { t: 'p', x: 'A barra fica sempre visível, no fim da tela, enquanto você preenche.' },
      { t: 'img', src: '/ajuda/rdo-barra-acoes.webp', alt: 'Barra inferior do RDO' },
      {
        t: 'tabela',
        cab: ['Botão', 'O que faz'],
        linhas: [
          ['Cancelar', 'Sai do RDO e volta para a Lista de RDOs. Salve como rascunho antes se não quiser perder o que preencheu.'],
          ['Excluir RDO', 'Apaga o RDO (aparece nos rascunhos e para quem pode aprovar).'],
          ['Setas ‹ ›', 'Navegam para o RDO anterior ou o próximo do mesmo projeto, sem voltar à lista. Funcionam em qualquer estado (rascunho, enviado para aprovação ou aprovado) e também na tela de aprovação; cada RDO abre na tela certa para o seu estado.'],
          ['Rascunho', 'Salva o que você preencheu e mantém o RDO como rascunho.'],
          ['Gerar PDF', 'Gera o PDF do RDO para guardar ou enviar.'],
          ['Enviar para aprovação', 'Envia o RDO para os assinantes assinarem. Você continua na tela do RDO, que passa a aparecer bloqueado para edição.'],
        ],
      },
      { t: 'dica', x: 'Salve o **Rascunho** com frequência. Só envie para aprovação quando o dia estiver completo: **depois de enviado, o RDO fica bloqueado para edição** e passa a abrir na tela de **Aprovação**, em modo leitura. Se precisar corrigir, use o botão **Voltar para rascunho** (veja a seção "Aprovação e assinatura"): as assinaturas já feitas são descartadas e o RDO precisa ser enviado de novo.' },
    ],
    quem: 'Exige a permissão "Emitir RDOs".',
  },

  {
    id: 'homem-hora',
    icone: 'ti-clock-hour-4',
    titulo: 'Projetos por homem-hora (H/H)',
    resumo: 'Como medir um projeto por horas trabalhadas: hora normal e extra, valor da hora, saldo do contrato e relatório por dia.',
    blocos: [
      { t: 'p', x: 'Alguns serviços não se medem por **percentual de avanço**, e sim por **horas trabalhadas** (homem-hora, ou **H/H**). Para esses projetos, escolha a **modalidade de medição "Por homem-hora"**. Os demais projetos continuam **por avanço**, como sempre foram; cada pasta tem a sua modalidade.' },
      { t: 'h', x: 'Como ativar' },
      {
        t: 'passos',
        x: [
          'Ao **criar** ou **editar** um projeto (no painel ou na própria pasta), em **Modalidade de medição**, escolha **Por homem-hora (horas trabalhadas)**.',
          'Opcional: informe as **Horas contratadas (H/H)**. Com esse número, o sistema acompanha o **saldo** e vai abatendo as horas de cada RDO aprovado. Se deixar em branco, ele apenas **soma** as horas trabalhadas.',
          'Pode voltar a modalidade para "Por avanço" quando quiser: os RDOs e as atividades que já existiam não se perdem.',
        ],
      },
      { t: 'h', x: 'Preenchendo o RDO de um projeto por H/H' },
      {
        t: 'lista',
        x: [
          'A seção 3 passa a se chamar **Horários e atividades executadas**: não há percentual por atividade. Use o campo **Atividades executadas (observações)** para descrever o que foi feito no H/H (serviço, local, equipe).',
          'Em **Adicionar mão de obra** (ou em **+ Novo nome e função...** na própria linha), o cadastro de um projeto por H/H tem **Nome** e **Função** em campos separados (por exemplo, Fabio Oliveira e Soldador); o RDO mostra os dois juntos, "Fabio Oliveira - Soldador". Os cadastros de **Nome e Função** aparecem só nos projetos por H/H; nos demais projetos o cadastro continua sendo só a função.',
          'Na seção de **Mão de obra**, cada linha (função, quantidade, entrada e saída) tem o campo **Tipo de hora**: **Hora normal**, **Hora extra 50%**, **Hora extra 75%**, **Hora extra 100% (domingo/feriado)** ou **Hora extra, outro %** (então você digita qualquer percentual, de 1 a 300).',
          'O cabeçalho da seção mostra as horas **normais** e **extras** do dia. Se uma pessoa trabalhou parte do dia em hora normal e parte em extra, use duas linhas da mesma função.',
          '**Adicional noturno:** as horas entre **22:00 e 05:00** têm adicional de **20%**. O sistema calcula sozinho pela entrada e saída de cada linha (uma linha das 20:00 às 06:00, por exemplo, tem 7 horas noturnas) e avisa com a marca **Adicional noturno** na linha e no cabeçalho da seção. Não é preciso marcar nada. Essas horas já estão dentro do total (não são horas a mais): o adicional só aumenta o custo.',
          'Quem preenche define o **tipo de hora** de cada linha e o **percentual** da hora extra: o sistema não impõe percentual. Em RDO de **sábado** ou **domingo** um aviso na seção lembra de conferir o tipo de hora de cada linha. Em **feriado** (dia de semana), marque você mesmo a hora extra (por exemplo 100%): o sistema não tem cadastro de feriados.',
          'Ao **copiar o RDO anterior**, as linhas de mão de obra voltam como **hora normal**: ajuste o tipo de hora de cada uma no novo RDO.',
        ],
      },
      { t: 'h', x: 'Valor da hora por função' },
      { t: 'p', x: 'Em um RDO de projeto por H/H, em **Adicionar mão de obra**, ao **criar** ou **editar** um nome e função, aparece o campo **R$/h** (valor da hora **normal**, opcional); nos projetos por avanço esse campo não aparece. O valor é **da função**: ao informar ou mudar o valor de uma função, ele vale para todos os nomes cadastrados com essa função, e quem é cadastrado numa função que já tem valor recebe esse valor. Com ele, o sistema calcula o **custo**: horas × valor da hora × (1 + acréscimo da hora extra). Por exemplo, 8 horas extras de 100% de uma função de R$ 50/h custam R$ 800. As horas noturnas (22:00 às 05:00) levam mais 20% sobre o valor da hora; na hora extra, o adicional incide sobre o valor já com o acréscimo da extra. Quem **gerencia projetos** define os valores; quem vê relatórios os enxerga; os demais não veem valores.' },
      { t: 'h', x: 'Saldo de horas do contrato' },
      { t: 'p', x: 'Na pasta do projeto aparece o bloco **Homem-hora**: **H/H aprovadas**, **em aprovação**, **normais**, **extras**, o **adicional noturno** e, se o contrato tem horas cadastradas, o **saldo** com uma barra de consumo (amarela a partir de 80% e vermelha ao estourar). O que **abate o saldo** são só as horas de RDOs **aprovados**. No painel de projetos, o projeto por H/H mostra as horas consumidas (e "de X H/H") no lugar do avanço.' },
      { t: 'h', x: 'Relatório "Horas por dia (H/H)"' },
      { t: 'p', x: 'Em **Relatórios**, a aba **Horas por dia (H/H)** lista, para cada data, o **dia da semana** e, nos dias especiais, a marca de **sábado, domingo ou feriado**, o número de **pessoas** (quem tem hora normal e hora extra no mesmo dia conta uma vez só), as horas **normais** e **extras**, as horas com **adicional noturno** (já incluídas no total), o total e o valor. Sábados, domingos e feriados aparecem **destacados**, para você enxergar logo as horas de fim de semana. Clique numa data para ver o detalhe do dia (pessoa, função, o projeto quando o relatório reúne vários, horário, tipo da hora e horas), ou em **Expandir tudo** para abrir todos os dias. O cabeçalho e o total do período ficam fixos enquanto você rola a tabela, e a coluna de valor só aparece quando há valor da hora cadastrado. Escolha os projetos (**um, vários ou todos**, marcando na lista do filtro) e o período; a tela, a planilha e o PDF consideram só os escolhidos, e com mais de um o PDF lista os nomes no cabeçalho. Por padrão só entram RDOs **aprovados** (a base da medição), e dá para incluir os demais. Nas semanas (de segunda a domingo) aparece uma linha de **subtotal por semana**. Os botões de **período** (Este mês, Mês passado, Últimos 7 dias, Últimos 30 dias) preenchem as datas com um clique. Em **Por pessoa** você vê, para cada pessoa, os dias trabalhados, as horas normais, as extras (por percentual), as noturnas e o valor; clique numa pessoa (ou em **Expandir tudo**) para ver os dias dela, com as horas e as atividades executadas de cada RDO. Com essa aba aberta, **Exportar planilha** e **Exportar PDF** geram o relatório **por pessoa**: o resumo de todos e, em seguida, o relatório de **cada pessoa em separado** (no PDF, cada uma começa em uma página própria). Marque os projetos no filtro para trazer só as pessoas deles. A coluna **Qtd.** só aparece se alguma linha tiver mais de uma pessoa. No **celular** a tabela vira cartões, um por dia. O botão **Exportar planilha** gera um arquivo para o Excel (com as horas e valores no mesmo formato da tela e uma linha de **TOTAL** no fim) e o **Exportar PDF** gera o relatório pronto para imprimir ou enviar. Na tela (ao abrir um dia, também no celular) e nas duas exportações aparecem as **atividades executadas**, isto é, o texto das **observações** de cada RDO, separadas **por RDO**: para cada serviço do dia vem primeiro a linha com a descrição (identificada pelo número do RDO e pelo projeto) e, logo abaixo, a mão de obra daquele RDO (na planilha, o texto fica em linha corrida e há uma coluna **RDO**).' },
      { t: 'aviso', x: 'Como não há cadastro de feriados, o relatório trata como **feriado** um dia de semana em que foi marcada **hora extra de 100%**. Se um domingo ou sábado aparecer com **horas normais**, o relatório mostra um alerta (⚠): confira se essas horas deveriam ser extras. Para corrigir um RDO já aprovado, use **Voltar para rascunho**, ajuste o tipo de hora e envie de novo.' },
      { t: 'dica', x: 'Funções sem valor da hora aparecem num aviso do relatório e do bloco Homem-hora, e as horas delas ficam fora do custo até você informar o valor.' },
    ],
    quem: 'Definir a modalidade e os valores da hora exige a permissão "Gerenciar projetos"; preencher o RDO, a de "Emitir RDOs".',
  },

  {
    id: 'celular',
    icone: 'ti-device-mobile',
    titulo: 'Preencher o RDO pelo celular',
    resumo: 'Dicas para registrar a obra direto do canteiro.',
    blocos: [
      { t: 'p', x: 'O formulário se adapta à tela do celular: as seções ficam uma embaixo da outra, e a barra de botões continua no rodapé.' },
      {
        t: 'celulares',
        itens: [
          { src: '/ajuda/mobile-rdo-topo.webp', alt: 'Início do RDO no celular', legenda: 'Identificação e barra de botões.' },
          { src: '/ajuda/mobile-rdo-meio.webp', alt: 'Meio do RDO no celular', legenda: 'Rolando o formulário.' },
        ],
      },
      {
        t: 'lista',
        x: [
          'Abra o sistema pelo navegador do celular e entre com o seu e-mail e senha.',
          'Para tirar fotos na hora, toque em **Fotos** na seção 7 e escolha a câmera.',
          'Preencha ao longo do dia e use **Rascunho** sempre que fizer uma pausa: assim nada se perde.',
          'Use **Copiar dados do RDO anterior** ao criar o RDO para começar já com horários, equipes e equipamentos preenchidos.',
        ],
      },
    ],
  },

  {
    id: 'aprovacao',
    icone: 'ti-writing',
    titulo: 'Aprovação e assinatura',
    resumo: 'Como revisar, assinar ou devolver um RDO para correção.',
    blocos: [
      { t: 'p', x: 'Depois que o RDO é enviado, quem deve assinar recebe um aviso por e-mail. No menu, o item **Aprovação** mostra um número vermelho com a quantidade de RDOs aguardando. Ele abre uma **tela só de aprovação**: lista apenas os RDOs pendentes, por isso **não tem o filtro de status** nem o botão de novo RDO. Os filtros de **projetos** (um ou vários), **grupo** e a **busca** (por projeto, número, data ou gestor) continuam disponíveis.' },
      { t: 'img', src: '/ajuda/aprovacao-lista.webp', alt: 'Fila de RDOs pendentes de aprovação', legenda: 'Fila de RDOs pendentes de aprovação.' },
      { t: 'h', x: 'Estados de um RDO' },
      {
        t: 'tabela',
        cab: ['Status', 'Significado'],
        linhas: [
          ['Rascunho', 'Ainda está sendo preenchido. É o único estado em que o RDO pode ser editado.'],
          ['Pendente aprovação', 'Foi enviado e espera as assinaturas. Fica bloqueado para edição. Quando há vários assinantes, aparece qual está pendente (por exemplo, "2ª de 3").'],
          ['Totalmente aprovado', 'Todos os assinantes assinaram.'],
          ['Revisar', 'Um assinante pediu correções. O emissor é avisado e precisa **voltar o RDO para rascunho** para editar.'],
        ],
      },
      { t: 'h', x: 'Revisar e assinar um RDO' },
      {
        t: 'passos',
        x: [
          'Em **Aprovação**, clique em **Abrir** no RDO. Você vê o relatório completo, em modo leitura.',
          'Confira as informações, as fotos e os comentários. Se quiser, use **Exportar PDF**.',
          'Role até a seção **Assinaturas**. Para aprovar, clique em **Assinar**: sua assinatura digital é aplicada ao RDO. Se o projeto tem assinantes em sequência e ainda não é a sua vez, aparece "Aguardando a assinatura de ..." e você assina quando o anterior terminar.',
          'Para devolver, escreva o **motivo** no campo de texto e clique em **Revisar**. O emissor recebe o aviso para ajustar.',
        ],
      },
      { t: 'dica', x: 'Aprovando vários RDOs em sequência: quando você abre o RDO pelo item **Aprovação** do menu, as setas **‹ ›** do rodapé passam a andar **somente pelos RDOs pendentes de assinatura**, de todos os projetos, do mais antigo para o mais novo (o rodapé mostra "pendente 2 de 5"). Se a lista estiver **filtrada** (por projeto, grupo ou busca), as setas andam só pelos pendentes daquele recorte: filtrou um projeto, passa apenas pelos RDOs pendentes dele. Assine, clique em **›** e siga para o próximo. **Voltar à lista** leva de volta à tela de Aprovação, com os mesmos filtros. Abrindo o RDO pela **Lista de RDOs**, as setas andam por todos os RDOs do projeto.' },
      { t: 'img', src: '/ajuda/aprovacao-topo.webp', alt: 'RDO aberto para aprovação' },
      { t: 'img', src: '/ajuda/aprovacao-assinaturas.webp', alt: 'Seção Assinaturas do RDO', legenda: 'Seção Assinaturas: quem já assinou, quem falta, campo de motivo e botões Revisar e Assinar.' },
      { t: 'aviso', x: 'Para assinar, você precisa ter **cadastrado a sua assinatura digital** em **Meu perfil**. Se ainda não cadastrou, o botão vira **Cadastrar assinatura pra assinar** e leva você até lá.' },
      { t: 'h', x: 'Voltar para rascunho e excluir' },
      { t: 'lista', x: [
        '**Voltar para rascunho**: depois do envio o RDO não pode ser editado; este botão o devolve ao estado de rascunho para você corrigir. Quem **emitiu** o RDO pode usá-lo enquanto ele não estiver aprovado; quem tem permissão de **aprovar RDOs** pode usá-lo em qualquer estado. O botão fica na **barra fixa do rodapé** da tela de aprovação (junto de **Voltar à lista**, **Novo RDO**, das setas entre RDOs e de **Excluir RDO**, sempre à mostra, sem precisar rolar) e também aparece no próprio RDO. As assinaturas já feitas são descartadas, o RDO precisa ser enviado de novo, e a ação fica registrada no log.',
        '**Excluir RDO**: apaga o relatório.',
        'No rodapé do RDO, **Log de edições** e **Visualizações** mostram quem alterou e quem abriu o relatório, com data e hora.',
      ] },
      { t: 'p', x: 'As assinaturas seguem a **Lei nº 14.063/2020** (assinatura eletrônica), por isso têm validade jurídica.' },
    ],
    quem: 'Assinar e revisar exige a permissão "Aprovar RDOs" (e, se o projeto tiver assinantes pré-definidos, estar entre eles). Voltar para rascunho pode ser feito por quem aprova ou por quem emitiu o RDO (enquanto não aprovado).',
  },

  {
    id: 'lista-rdos',
    icone: 'ti-list',
    titulo: 'Lista de RDOs',
    resumo: 'Encontre qualquer relatório por projeto, grupo, data ou status.',
    blocos: [
      { t: 'p', x: 'A **Lista de RDOs** reúne todos os relatórios da empresa. No topo, cartões mostram o total e quantos estão aprovados, pendentes e em rascunho.' },
      { t: 'img', src: '/ajuda/lista-rdos.webp', alt: 'Lista de RDOs', legenda: 'Lista de RDOs com status coloridos.' },
      {
        t: 'lista',
        x: [
          '**Buscar**: a busca olha **todos** os RDOs, não só os que estão na tela. Digite parte do **nome do projeto**, o **número** do RDO (como 3 ou #0003), a **data** (21/09/2026, 21/09, 09/2026 ou só o ano 2026) ou o **gestor do projeto**. O resultado aparece quando você para de digitar.',
          '**Filtros**: escolha os **projetos**, um **grupo** de projetos e/ou um **status**. No campo de projetos dá para marcar **um, vários ou todos**: clique no campo, **digite** parte do nome para achar (se quiser) e clique para marcar ou desmarcar; apagar a busca **não desmarca** os já escolhidos. O **×** do campo, ou **Limpar filtro de projeto**, volta para todos.',
          '**Ordenar**: clique no título de uma coluna (#, Projeto, Grupo, Data, Gestor do Projeto, Status). Clique de novo para inverter.',
          '**Abrir** (ou clicar na linha): rascunhos abrem no formulário, para edição; os já enviados abrem bloqueados (pendentes e aprovados na tela de Aprovação, a revisar no formulário), com o botão **Voltar para rascunho**.',
          '**PDF**: gera o PDF do RDO direto da lista (download individual).',
          '**Período**: informe as datas **de** e **até** (pela data do RDO) ou use os atalhos **Este mês**, **Mês passado**, **Últimos 7 dias** e **Últimos 30 dias**. **Limpar período** volta a mostrar tudo.',
          '**Baixar RDOs (ZIP)**: com **um ou mais projetos** marcados, baixa de uma vez **todos os RDOs que o filtro mostra** (de todas as páginas), respeitando período, status, grupo e busca: um **PDF por RDO** dentro de um arquivo .zip (com mais de um projeto, **uma pasta por projeto**). O sistema mostra quantos serão baixados, pede confirmação e acompanha o andamento. RDOs que não estão aprovados vão com o status no nome do arquivo. Para enviar ao cliente só os aprovados, filtre por **Aprovado** antes de baixar. O mesmo botão aparece na janela de RDOs dentro da pasta do projeto.',
        ],
      },
      { t: 'dica', x: 'A coluna **Gestor do Projeto** mostra o gestor definido no cadastro do projeto, e não quem preencheu o RDO.' },
    ],
  },

  {
    id: 'relatorios',
    icone: 'ti-chart-bar',
    titulo: 'Relatórios',
    resumo: 'Indicadores e gráficos de desempenho, com exportação em PDF.',
    blocos: [
      { t: 'p', x: 'A tela **Relatórios** resume o que está acontecendo nas obras. Use os filtros no topo para escolher o **grupo**, os **projetos** e o **período** (por exemplo, últimos 30 dias). No campo de projetos você escolhe **um, vários ou todos**: clique no campo, **digite** parte do nome para achar (se quiser) e clique nos projetos para marcar ou desmarcar. Apagar a busca para procurar outro **não desmarca** os já escolhidos. Para fechar a lista, clique fora dela; o **×** do campo (ou a linha **Todos os projetos**) volta a considerar todos. A tela e o PDF passam a mostrar só os projetos escolhidos.' },
      { t: 'img', src: '/ajuda/relatorios.webp', alt: 'Tela de relatórios', legenda: 'Relatórios com indicadores e gráficos.' },
      {
        t: 'tabela',
        cab: ['Bloco', 'O que mostra'],
        linhas: [
          ['Indicadores do topo', 'Avanço médio, desvio médio, RDOs no período, H/H registradas, taxa de aprovação, ocorrências abertas, projetos, usuários, fotos, vídeos, anexos e armazenamento.'],
          ['H/H por categoria de mão de obra', 'Horas-homem de mão de obra direta, indireta e terceirizada.'],
          ['Top 5 — piores desvios', 'Os projetos mais atrasados em relação ao planejado.'],
          ['Status dos RDOs', 'Proporção de rascunhos, pendentes, aprovados e a revisar.'],
          ['Ocorrências por tipo', 'Quais tipos de ocorrência mais aparecem.'],
          ['Horas impactadas por ocorrências', 'Quanto tempo de trabalho cada tipo de ocorrência tomou.'],
          ['Aba Horas por dia (H/H)', 'Para projetos por homem-hora: horas normais, extras e com adicional noturno de cada data, com sábados, domingos e feriados destacados (veja a seção "Projetos por homem-hora").'],
          ['H/H por função', 'Quais funções mais consumiram horas. Mostra **todas** as funções, da que mais consumiu para a que menos consumiu; quando são muitas, o quadro ganha uma **barra de rolagem** (o mesmo vale para Ocorrências por tipo e Horas impactadas por ocorrências). No PDF a lista continua na página seguinte.'],
          ['Tempo médio de aprovação', 'Quanto tempo os RDOs levam entre o envio e a decisão.'],
          ['RDOs ao longo do tempo', 'Quantos RDOs foram registrados por dia, semana ou mês.'],
        ],
      },
      { t: 'h', x: 'Exportar em PDF' },
      { t: 'p', x: 'Clique em **Exportar PDF** (canto superior direito) para gerar um documento com os mesmos gráficos que você vê na tela, respeitando os filtros escolhidos. Ótimo para reuniões e para enviar ao cliente.' },
    ],
    quem: 'Exige a permissão "Ver relatórios".',
  },

  {
    id: 'usuarios',
    icone: 'ti-users',
    titulo: 'Usuários e permissões',
    resumo: 'Convide a equipe e defina o que cada pessoa pode ver e fazer.',
    blocos: [
      { t: 'p', x: 'Em **Usuários** você vê toda a equipe, o perfil de cada pessoa, a quantidade de projetos com acesso, o último acesso e o status. O subtítulo mostra quantos usuários você já usa do limite do plano.' },
      { t: 'img', src: '/ajuda/usuarios.webp', alt: 'Lista de usuários', legenda: 'Lista de usuários e perfis.' },
      { t: 'h', x: 'Os dois perfis' },
      {
        t: 'lista',
        x: [
          '**Administrador**: acesso a tudo, sem restrições.',
          '**Personalizado**: você marca, pessoa por pessoa, o que ela pode fazer (veja a tabela abaixo).',
        ],
      },
      {
        t: 'tabela',
        cab: ['Permissão', 'O que libera'],
        linhas: [
          ['Ver relatórios', 'Acessar a tela de Relatórios. Sem ela, o item some do menu.'],
          ['Emitir RDOs', 'Criar e editar Registros Diários de Obra.'],
          ['Gerenciar tarefas', 'Criar, editar e excluir itens da lista de tarefas (EAP).'],
          ['Aprovar RDOs', 'Aprovar ou rejeitar os RDOs enviados.'],
          ['Gerenciar projetos', 'Criar e editar projetos e ver todos eles (sem isso, a pessoa só vê os projetos liberados para ela).'],
          ['Gerenciar equipe', 'Convidar, remover e editar usuários.'],
        ],
      },
      { t: 'aviso', x: '**Perfil visualizador**: quem não tem as permissões **Emitir RDOs** nem **Aprovar RDOs** só consulta. Essa pessoa vê apenas os RDOs que já foram **enviados para aprovação** ou estão **aprovados** (rascunhos e RDOs a revisar não aparecem para ela, nem nos números e relatórios) e não edita nada, **nem comenta** (a caixa de comentário não aparece para ela). Quem emite ou aprova vê todos.' },
      { t: 'h', x: 'Adicionar um usuário' },
      {
        t: 'passos',
        x: [
          'Clique em **Convidar usuário** (ou abra a aba **Cadastro de usuário**).',
          'Escolha como adicionar: **Enviar convite por e-mail** (a pessoa define a própria senha) ou **Cadastrar agora com senha** (você define uma senha inicial e a pessoa já entra direto).',
          'Informe o **e-mail** e, se quiser, a **função** (por exemplo, "Engenheiro Civil"). No cadastro com senha, informe também o **nome** e a **senha inicial** (mínimo de 8 caracteres).',
          'Escolha o **perfil**. Se for **Personalizado**, marque as permissões.',
          'Em **Projetos que a pessoa vai acessar**, deixe **Todos os projetos abertos ao time** ou escolha **Somente os projetos que eu escolher**: aí você marca os projetos e define o nível de cada um (Visualizar, Editar ou Gerenciamento total).',
          'Clique em **Enviar convite** ou **Cadastrar usuário**.',
        ],
      },
      { t: 'img', src: '/ajuda/cadastro-usuario.webp', alt: 'Cadastro de usuário', legenda: 'Cadastro com perfil Personalizado, as seis permissões e a escolha dos projetos.' },
      { t: 'aviso', x: 'Escolhendo **Somente os projetos que eu escolher**, a pessoa já entra vendo apenas esses projetos, sem passar por nenhum projeto aberto ao time. Isso vale a partir do primeiro acesso: no convite, assim que ela aceita; no cadastro com senha, na hora. Os projetos escolhidos continuam abertos para o resto do time. Se nenhum projeto for marcado, a pessoa entra sem ver projeto algum até você liberar. Essa escolha não aparece para o perfil **Administrador** nem para quem tem a permissão **Gerenciar projetos**, porque eles já enxergam todos os projetos.' },
      { t: 'p', x: 'Convites ainda não aceitos aparecem logo abaixo, com a data de validade (e quantos projetos foram liberados) e os botões **Reenviar** e **Cancelar**. O reenvio mantém as permissões e os projetos escolhidos.' },
      { t: 'h', x: 'Botões em cada usuário' },
      {
        t: 'lista',
        x: [
          '**Editar**: muda nome, função, perfil e permissões.',
          '**Projetos**: define em quais projetos a pessoa tem acesso e com qual nível. Marque **Ver somente os projetos liberados abaixo** para que ela não veja os projetos abertos ao time (na lista de usuários, a coluna Projetos mostra **Só liberados**).',
          '**Notificações**: ajusta os avisos por e-mail dessa pessoa.',
          '**Desativar** / **Reativar**: bloqueia ou libera o acesso sem apagar o histórico.',
        ],
      },
    ],
    quem: 'Exige a permissão "Gerenciar equipe".',
  },

  {
    id: 'conta',
    icone: 'ti-settings',
    titulo: 'Empresa, notificações e perfil',
    resumo: 'Dados da empresa, plano contratado, avisos por e-mail, senha e assinatura digital.',
    blocos: [
      { t: 'h', x: 'Dados da empresa' },
      { t: 'p', x: 'Mostra o cadastro da empresa (nome, CNPJ, setor, cidade e contato), a configuração dos projetos, o **plano contratado** com o próximo vencimento e o **uso do plano**: usuários ativos, projetos e RDOs no mês, comparados com os limites. Para mudar de plano ou os dados de cobrança, fale com o suporte.' },
      { t: 'aviso', x: '**Vencimento do plano:** quem é **administrador** da empresa vê uma **faixa de aviso** no topo do sistema **14 dias antes** do vencimento (informativa) e, de novo, **7 dias antes** (reforçada, em amarelo). Depois do vencimento há **7 dias de tolerância**: todos continuam entrando normalmente, e a faixa (em vermelho) informa até que dia o acesso vai. **Passado esse prazo**, ninguém da empresa consegue entrar (administradores incluídos), e quem estava com o sistema aberto é desconectado; a tela de login mostra "O plano da sua empresa venceu". Para voltar a usar, fale com o suporte para **renovar**: assim que o vencimento é atualizado, o acesso é liberado de novo, sem perder nenhum dado. Empresas sem data de vencimento cadastrada não recebem aviso nem são bloqueadas.' },
      { t: 'h', x: 'Para quem a sua empresa cria projetos' },
      { t: 'p', x: 'O Diário do Projeto atende tanto quem **executa** a obra quanto quem **contrata** a obra. Por isso, em **Dados da empresa**, o administrador escolhe uma das duas opções em **Os projetos desta empresa são criados para**:' },
      { t: 'lista', x: [
        '**Empresas contratadas**: você contrata as empresas que executam a obra. O campo dos projetos passa a se chamar **Empresa contratada**.',
        '**Empresas contratantes**: você executa a obra para clientes. O campo dos projetos passa a se chamar **Empresa contratante**.',
      ] },
      { t: 'p', x: 'Depois de salvar, o nome escolhido aparece no cadastro do projeto, na pasta do projeto, no RDO, na tela de aprovação e nos PDFs. Se você não escolher nada, o padrão é **Empresas contratadas**.' },
      { t: 'img', src: '/ajuda/empresa.webp', alt: 'Dados da empresa e plano', legenda: 'Dados da empresa, plano e uso.' },
      { t: 'h', x: 'Notificações' },
      { t: 'p', x: 'Escolha como e quando quer ser avisado por e-mail. Em **Como você quer receber**, prefira **Um e-mail por notificação** ou **Resumo no fim do dia**. Depois, ligue ou desligue cada aviso:' },
      {
        t: 'lista',
        x: [
          '**RDO enviado para aprovação**: quando um RDO aguarda a sua aprovação.',
          '**RDO aprovado**: quando o seu RDO é aprovado por todos.',
          '**RDO em revisão / comentário**: quando pedem revisão ou comentam no seu RDO.',
          '**Lembrete diário (18h)**: quando o RDO do dia ainda não foi emitido.',
          '**Contrato vencendo**: aviso 30 dias antes do fim do contrato do projeto.',
          '**Convite pendente**: quando um convite enviado não foi aceito depois de alguns dias.',
        ],
      },
      { t: 'img', src: '/ajuda/notificacoes.webp', alt: 'Preferências de notificação', legenda: 'Preferências de notificação.' },
      { t: 'h', x: 'Meu perfil' },
      {
        t: 'lista',
        x: [
          '**Dados pessoais**: altere seu nome e sua foto (clique na foto; JPG ou PNG de até 5 MB).',
          '**Empresas vinculadas**: se o seu e-mail existe em mais de uma empresa, você troca de empresa por aqui.',
          '**Segurança**: troque a senha (informe a atual e a nova, com no mínimo 8 caracteres).',
          '**Assinatura digital**: cadastre a sua assinatura. Ela é usada automaticamente sempre que você aprova um RDO. Você pode desenhá-la com o mouse ou o dedo, enviar uma imagem ou colar uma imagem da área de transferência. Use **Limpar** para recomeçar e **Atualizar assinatura** para trocar.',
        ],
      },
      { t: 'img', src: '/ajuda/perfil.webp', alt: 'Tela Meu perfil', legenda: 'Meu perfil, com a assinatura digital cadastrada.' },
      { t: 'aviso', x: 'Os dados da empresa e do plano só podem ser alterados por **administradores**.' },
    ],
  },

  {
    id: 'duvidas',
    icone: 'ti-help-circle',
    titulo: 'Dúvidas frequentes',
    resumo: 'Respostas rápidas para os problemas mais comuns.',
    blocos: [
      {
        t: 'faq',
        itens: [
          { q: 'Esqueci minha senha. O que faço?', a: 'Na tela de login, clique em **Esqueci minha senha**, informe o seu e-mail e siga o link que chegar por e-mail para criar uma nova senha.' },
          { q: 'Não consigo ver um projeto que os colegas veem.', a: 'O projeto pode estar **restrito**. Peça a quem administra o projeto para incluir você na tela **Acesso** do projeto (ou peça ao administrador da empresa).' },
          { q: 'O botão de criar RDO, aprovar ou ver relatórios não aparece, ou dá aviso de acesso.', a: 'Isso depende das suas **permissões**. Peça ao administrador da empresa para liberar a permissão em **Usuários > Editar**.' },
          { q: 'Preciso corrigir um RDO que já foi enviado.', a: 'Depois de enviado, o RDO fica bloqueado. Abra o RDO e clique em **Voltar para rascunho** (quem emitiu o RDO ou quem aprova pode fazer isso). Depois de corrigido, envie de novo para aprovação; as assinaturas anteriores são descartadas e refeitas.' },
          { q: 'Como aprovo um RDO?', a: 'Abra o RDO em **Aprovação** e clique em **Assinar** na seção Assinaturas. Antes, cadastre a sua assinatura digital em **Meu perfil**.' },
          { q: 'Aparece "O plano da sua empresa venceu" e não consigo entrar.', a: 'O vencimento do plano passou e os 7 dias de tolerância terminaram. Fale com o suporte para renovar: assim que a data for atualizada, todos da empresa voltam a entrar normalmente. Seus RDOs e demais dados continuam guardados.' },
          { q: 'A mensagem diz que atingi o limite do plano.', a: 'Cada plano tem limites de usuários, projetos e RDOs por mês. Veja o uso em **Dados da empresa** e fale com o suporte para ampliar o plano.' },
          { q: 'As assinaturas têm validade jurídica?', a: 'Sim. O sistema usa assinatura eletrônica conforme a **Lei nº 14.063/2020**, com registro de quem assinou, quando e quais alterações foram feitas.' },
          { q: 'Como baixo tudo de um projeto encerrado?', a: 'Para os RDOs, em qualquer projeto: na **Lista de RDOs**, marque um ou mais projetos (e o período, se quiser) e clique em **Baixar RDOs (ZIP)**. Com o projeto marcado como **Concluído**, na pasta dele aparecem também os botões **Baixar RDOs (PDF)** e **Baixar fotos, vídeos e arquivos**. Para baixar só parte das fotos e vídeos (em qualquer projeto), abra o indicador **Fotos** ou **Vídeos**, marque o que quiser e clique em **Baixar selecionados**.' },
          { q: 'Com quem falo se precisar de ajuda?', a: 'Escreva para **suportediariodoprojeto@gmail.com**. Se puder, mande um print da tela e o horário em que o problema aconteceu.' },
        ],
      },
    ],
  },

  {
    id: 'glossario',
    icone: 'ti-book-2',
    titulo: 'Glossário',
    resumo: 'Os termos usados no sistema.',
    blocos: [
      {
        t: 'tabela',
        cab: ['Termo', 'Significado'],
        linhas: [
          ['RDO', 'Registro Diário de Obra: o relatório do que aconteceu na obra em um dia.'],
          ['EAP', 'Estrutura Analítica do Projeto: a divisão do projeto em etapas e atividades (a Lista de tarefas).'],
          ['H/H', 'Horas-homem: número de pessoas multiplicado pelas horas trabalhadas.'],
          ['Planejado × Real', 'Quanto da obra deveria estar pronto pelas datas × quanto já foi realmente executado.'],
          ['Desvio', 'Real menos planejado. Positivo = adiantado; negativo = atrasado.'],
          ['Grupo', 'Rótulo para agrupar projetos (por exemplo, "Manutenção" ou "Unidade SP") e filtrar listas e relatórios.'],
          ['Empresa contratada / contratante', 'Contratada é a empresa que executa a obra; contratante é quem contrata (o cliente). Em Dados da empresa você escolhe para qual das duas cria os projetos, e o campo da empresa nos projetos, RDOs e PDFs usa esse nome.'],
          ['Gestor do projeto', 'Pessoa responsável pelo projeto, definida no cadastro dele.'],
          ['Mão de obra direta / indireta / terceirizada', 'Direta: equipe que executa a obra. Indireta: apoio e supervisão. Terceirizada: contratada de fora.'],
          ['Assinante', 'Quem assina (aprova) os RDOs de um projeto.'],
          ['Rascunho', 'RDO ainda em preenchimento, que não foi enviado para aprovação.'],
        ],
      },
    ],
  },
]

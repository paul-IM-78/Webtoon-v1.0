import type { Locale, MessageKey } from "./messages";

export const dashboardMessages: Record<Locale, Record<MessageKey, string>> = {
  ko: {
    "nav.dashboard": "대시보드",
    "nav.settlement": "정산",
    "nav.ops": "운영",
    "dashboard.auth.title": "지갑 인증이 필요합니다",
    "dashboard.auth.body":
      "K-TOON 지갑을 인증하면 계정 역할에 맞는 대시보드가 열립니다.",
    "dashboard.auth.cta": "지갑 인증하기",
    "dashboard.metric.favorites": "즐겨찾기",
    "dashboard.metric.purchases": "구매",
    "dashboard.metric.recommendations": "추천",
    "dashboard.metric.series": "작품",
    "dashboard.metric.episodeSales": "에피소드 판매",
    "dashboard.metric.payoutPreview": "정산 예상",
    "dashboard.metric.artistGroups": "작가 그룹",
    "dashboard.metric.pendingSettlements": "대기 정산",
    "dashboard.metric.revenueSplit": "수익 배분",
    "dashboard.metric.platformHealth": "플랫폼 상태",
    "dashboard.metric.settlementRisk": "정산 리스크",
    "dashboard.metric.opsMonitor": "운영 모니터",
    "dashboard.value.library": "서재",
    "dashboard.value.ready": "준비됨",
    "dashboard.value.live": "실시간",
    "dashboard.value.mock": "목업",
    "dashboard.value.moved": "이동됨",
    "dashboard.source.api": "실데이터",
    "dashboard.source.devFallback": "개발용 대체 데이터",
    "dashboard.source.error": "API 오류",
    "dashboard.source.loading": "로딩 중",
    "dashboard.notice.error":
      "대시보드 데이터를 불러오지 못했습니다. 이 환경에서는 목업 데이터를 표시하지 않습니다.",
    "dashboard.notice.devFallback":
      "개발용 대체 데이터를 표시 중입니다. 운영 환경에서는 비활성화됩니다.",
    "dashboard.empty.performance.title": "성과 데이터가 없습니다",
    "dashboard.empty.performance.body":
      "API가 회차별 성과 기록을 반환하지 않았습니다.",
    "dashboard.user.eyebrow": "독자 홈",
    "dashboard.user.title": "독자 대시보드",
    "dashboard.user.description":
      "이어보기, 내 서재, 추천 작품을 한곳에서 확인합니다.",
    "dashboard.user.library.label": "내 서재 열기",
    "dashboard.user.library.description":
      "즐겨찾기, 구매 작품, 감상 기록을 확인합니다.",
    "dashboard.user.discover.label": "작품 둘러보기",
    "dashboard.user.discover.description":
      "랭킹과 추천 영역에서 다음 작품을 찾습니다.",
    "dashboard.user.wallet.label": "지갑 확인",
    "dashboard.user.wallet.description": "KTN 잔액과 최근 지갑 활동을 확인합니다.",
    "dashboard.user.notice.fallback":
      "라이브러리 대시보드 API를 사용할 수 없어 데이터를 비워 둡니다.",
    "dashboard.user.continue.title": "이어보기",
    "dashboard.user.continue.cta": "에피소드 이어보기",
    "dashboard.user.empty.history.title": "아직 읽은 기록이 없습니다",
    "dashboard.user.empty.history.body":
      "작품을 열면 가장 최근에 읽은 에피소드가 여기에 표시됩니다.",
    "dashboard.user.purchases.title": "최근 구매",
    "dashboard.user.empty.purchases.title": "아직 구매 내역이 없습니다",
    "dashboard.user.empty.purchases.body":
      "구매한 에피소드는 뷰어로 바로 이어지는 링크로 표시됩니다.",
    "dashboard.user.recommended.title": "추천",
    "dashboard.user.empty.recommendations.title": "추천 작품이 없습니다",
    "dashboard.user.empty.recommendations.body":
      "현재 랭킹 API 결과가 비어 있습니다.",
    "dashboard.artist.eyebrow": "크리에이터 스튜디오",
    "dashboard.artist.title": "작가 성과 대시보드",
    "dashboard.artist.description":
      "작품 성과, 에피소드 반응, 예상 수익을 추적합니다.",
    "dashboard.artist.performance.label": "작품 성과 보기",
    "dashboard.artist.performance.description":
      "작품별 조회, 구매, 참여 지표를 확인합니다.",
    "dashboard.artist.settlement.label": "정산 상태 확인",
    "dashboard.artist.settlement.description":
      "예상 지급액과 정산 진행 상태를 확인합니다.",
    "dashboard.artist.notice.fallback":
      "작가 대시보드 API를 사용할 수 없어 데이터를 비워 둡니다.",
    "dashboard.artist.episodePerformance": "에피소드 성과",
    "dashboard.artist.contentTasks": "콘텐츠 작업",
    "dashboard.artist.task.draftSeries": "초안 작품",
    "dashboard.artist.task.missingMetadata": "누락 메타데이터",
    "dashboard.artist.task.estimatedPayout": "예상 정산액",
    "dashboard.artist.metric.reads": "조회",
    "dashboard.agency.eyebrow": "소속사 콘솔",
    "dashboard.agency.title": "소속사 관리 대시보드",
    "dashboard.agency.description":
      "소속 작가 성과, 정산 대기열, 승인 필요 항목을 관리합니다.",
    "dashboard.agency.settlement.label": "정산 워크벤치 열기",
    "dashboard.agency.settlement.description":
      "정산 목록과 승인 흐름을 확인합니다.",
    "dashboard.agency.performance.label": "소속 작가 성과 보기",
    "dashboard.agency.performance.description":
      "그룹별 매출과 작품 성과를 확인합니다.",
    "dashboard.agency.approvalQueue.label": "승인 대기열 검토",
    "dashboard.agency.approvalQueue.description":
      "대기 중인 소속사 정산 요청을 승인하거나 반려합니다.",
    "dashboard.agency.notice.fallback":
      "정산 대시보드 API를 사용할 수 없어 데이터를 비워 둡니다.",
    "dashboard.agency.notice.mock":
      "개발용 대체 데이터는 명시적으로 활성화한 환경에서만 표시됩니다.",
    "dashboard.agency.queue.title": "정산 대기열",
    "dashboard.agency.queue.pendingReview": "검토 대기",
    "dashboard.agency.queue.approved": "승인됨",
    "dashboard.agency.queue.failed": "실패",
    "dashboard.agency.queue.recentRecords": "최근 기록",
    "dashboard.agency.groupPerformance": "작가 그룹 성과",
    "dashboard.agency.thisPeriod": "이번 기간",
    "dashboard.agency.empty.groups": "소속사 범위의 작가 그룹이 없습니다.",
    "dashboard.admin.eyebrow": "플랫폼 컨트롤",
    "dashboard.admin.title": "플랫폼 관리 대시보드",
    "dashboard.admin.description":
      "결제, 정산, 트랜잭션, 운영 상태를 모니터링합니다.",
    "dashboard.admin.ops.label": "운영 모니터 열기",
    "dashboard.admin.ops.description":
      "Network Operations 콘솔을 확인합니다.",
    "dashboard.admin.settlement.label": "정산 관리",
    "dashboard.admin.settlement.description":
      "플랫폼 전체 정산 상태와 승인 대기 건을 확인합니다.",
    "dashboard.admin.notice.fallback":
      "플랫폼 대시보드 API를 사용할 수 없어 데이터를 비워 둡니다.",
    "dashboard.admin.transactionHealth": "트랜잭션 상태",
    "dashboard.admin.paymentHealth": "결제 상태",
    "dashboard.admin.watchdog": "워치독",
    "dashboard.admin.total": "전체",
    "dashboard.admin.failed": "실패",
    "dashboard.admin.processing": "처리 중",
    "dashboard.admin.completed": "완료",
    "dashboard.admin.status": "상태",
    "dashboard.admin.enabled": "활성화",
    "dashboard.admin.unavailable": "사용 불가",
    "dashboard.admin.cronJobs": "크론 작업",
    "dashboard.admin.lastChecked": "마지막 확인",
    "unauthorized.ops.title": "운영 콘솔 접근 권한이 없습니다",
    "unauthorized.ops.body":
      "Network Operations는 SUPER_ADMIN 계정만 접근할 수 있습니다.",
    "unauthorized.ops.detail":
      "현재 계정으로는 운영 통계, 워치독 상태, 수동 스캔 기능을 사용할 수 없습니다.",
    "unauthorized.settlement.title": "정산 페이지 접근 권한이 없습니다",
    "unauthorized.settlement.body":
      "정산 워크벤치는 AGENCY_ADMIN 또는 SUPER_ADMIN 계정만 접근할 수 있습니다.",
    "unauthorized.settlement.detail":
      "현재 계정으로는 정산 목록, 승인, 반려, 실행 기능을 사용할 수 없습니다.",
    "unauthorized.goDashboard": "대시보드로 이동",
    "unauthorized.goWallet": "지갑 인증하기",
  },
  en: {
    "nav.dashboard": "Dashboard",
    "nav.settlement": "Settlement",
    "nav.ops": "Ops",
    "dashboard.auth.title": "Wallet authentication is required",
    "dashboard.auth.body":
      "Authenticate your K-TOON wallet to open the dashboard for your role.",
    "dashboard.auth.cta": "Authenticate wallet",
    "dashboard.metric.favorites": "Favorites",
    "dashboard.metric.purchases": "Purchases",
    "dashboard.metric.recommendations": "Recommendations",
    "dashboard.metric.series": "Series",
    "dashboard.metric.episodeSales": "Episode Sales",
    "dashboard.metric.payoutPreview": "Payout Preview",
    "dashboard.metric.artistGroups": "Artist Groups",
    "dashboard.metric.pendingSettlements": "Pending Settlements",
    "dashboard.metric.revenueSplit": "Revenue Split",
    "dashboard.metric.platformHealth": "Platform Health",
    "dashboard.metric.settlementRisk": "Settlement Risk",
    "dashboard.metric.opsMonitor": "Ops Monitor",
    "dashboard.value.library": "Library",
    "dashboard.value.ready": "Ready",
    "dashboard.value.live": "Live",
    "dashboard.value.mock": "Mock",
    "dashboard.value.moved": "Moved",
    "dashboard.source.api": "Live API",
    "dashboard.source.devFallback": "Dev fallback",
    "dashboard.source.error": "API error",
    "dashboard.source.loading": "Loading",
    "dashboard.notice.error":
      "Dashboard data could not be loaded. No mock data is shown in this environment.",
    "dashboard.notice.devFallback":
      "Showing development fallback data. This mode is disabled in production.",
    "dashboard.empty.performance.title": "No performance data",
    "dashboard.empty.performance.body":
      "The API returned no episode performance records.",
    "dashboard.user.eyebrow": "Reader Home",
    "dashboard.user.title": "Reader dashboard",
    "dashboard.user.description":
      "Continue reading, review your library, and check recommended titles.",
    "dashboard.user.library.label": "Open my library",
    "dashboard.user.library.description":
      "Review favorites, purchases, and read history.",
    "dashboard.user.discover.label": "Discover titles",
    "dashboard.user.discover.description":
      "Find the next webtoon from rankings and recommendations.",
    "dashboard.user.wallet.label": "Check wallet",
    "dashboard.user.wallet.description":
      "View KTN balance and recent wallet activity.",
    "dashboard.user.notice.fallback":
      "Library dashboard API is unavailable. Data sections are empty.",
    "dashboard.user.continue.title": "Continue Reading",
    "dashboard.user.continue.cta": "Continue episode",
    "dashboard.user.continue.resumeHint":
      "Opens at your last saved reading position.",
    "dashboard.user.empty.history.title": "No reading history yet",
    "dashboard.user.empty.history.body":
      "Open a title and your latest episode will appear here.",
    "dashboard.user.purchases.title": "Recent Purchases",
    "dashboard.user.purchases.accessHint": "Purchased access verified.",
    "dashboard.user.empty.purchases.title": "No purchases yet",
    "dashboard.user.empty.purchases.body":
      "Purchased episodes will link directly back to the viewer.",
    "dashboard.user.recommended.title": "Recommended",
    "dashboard.user.recommended.starterHint":
      "Personalization improves as you read, favorite, and purchase.",
    "dashboard.user.recommended.latest": "Latest episode",
    "dashboard.user.empty.recommendations.title": "No recommendations",
    "dashboard.user.empty.recommendations.body":
      "Ranking results are empty right now.",
    "dashboard.artist.eyebrow": "Creator Studio",
    "dashboard.artist.title": "Artist performance dashboard",
    "dashboard.artist.description":
      "Track work performance, episode response, and expected earnings.",
    "dashboard.artist.performance.label": "Review work performance",
    "dashboard.artist.performance.description":
      "Inspect views, purchases, and engagement by title.",
    "dashboard.artist.settlement.label": "Check settlement status",
    "dashboard.artist.settlement.description":
      "Review expected payout and settlement progress.",
    "dashboard.artist.notice.fallback":
      "Artist dashboard APIs are unavailable. Data sections are empty.",
    "dashboard.artist.episodePerformance": "Episode Performance",
    "dashboard.artist.contentTasks": "Content Tasks",
    "dashboard.artist.task.draftSeries": "Draft series",
    "dashboard.artist.task.missingMetadata": "Missing metadata",
    "dashboard.artist.task.estimatedPayout": "Estimated payout",
    "dashboard.artist.metric.reads": "reads",
    "dashboard.agency.eyebrow": "Agency Console",
    "dashboard.agency.title": "Agency management dashboard",
    "dashboard.agency.description":
      "Manage artist performance, settlement queues, and approval tasks.",
    "dashboard.agency.settlement.label": "Open settlement workbench",
    "dashboard.agency.settlement.description":
      "Review settlement records and approval flows.",
    "dashboard.agency.performance.label": "Review artist performance",
    "dashboard.agency.performance.description":
      "Inspect revenue and title performance by group.",
    "dashboard.agency.approvalQueue.label": "Review approval queue",
    "dashboard.agency.approvalQueue.description":
      "Approve or reject pending agency settlement requests.",
    "dashboard.agency.notice.fallback":
      "Settlement dashboard API is unavailable. Data sections are empty.",
    "dashboard.agency.notice.mock":
      "Development fallback data is shown only when explicitly enabled.",
    "dashboard.agency.queue.title": "Settlement Queue",
    "dashboard.agency.queue.pendingReview": "Pending review",
    "dashboard.agency.queue.approved": "Approved",
    "dashboard.agency.queue.failed": "Failed",
    "dashboard.agency.queue.recentRecords": "Recent records",
    "dashboard.agency.groupPerformance": "Artist Group Performance",
    "dashboard.agency.thisPeriod": "this period",
    "dashboard.agency.empty.groups": "No agency-scoped artist groups found.",
    "dashboard.admin.eyebrow": "Platform Control",
    "dashboard.admin.title": "Platform admin dashboard",
    "dashboard.admin.description":
      "Monitor payments, settlements, transactions, and operational health.",
    "dashboard.admin.ops.label": "Open operations monitor",
    "dashboard.admin.ops.description": "Review the Network Operations console.",
    "dashboard.admin.settlement.label": "Manage settlements",
    "dashboard.admin.settlement.description":
      "Review platform-wide settlement status and approvals.",
    "dashboard.admin.notice.fallback":
      "Platform dashboard APIs are unavailable. Data sections are empty.",
    "dashboard.admin.transactionHealth": "Transaction Health",
    "dashboard.admin.paymentHealth": "Payment Health",
    "dashboard.admin.watchdog": "Watchdog",
    "dashboard.admin.total": "Total",
    "dashboard.admin.failed": "Failed",
    "dashboard.admin.processing": "Processing",
    "dashboard.admin.completed": "Completed",
    "dashboard.admin.status": "Status",
    "dashboard.admin.enabled": "Enabled",
    "dashboard.admin.unavailable": "Unavailable",
    "dashboard.admin.cronJobs": "Cron jobs",
    "dashboard.admin.lastChecked": "Last checked",
    "unauthorized.ops.title": "You do not have access to the operations console",
    "unauthorized.ops.body":
      "Network Operations is available only to SUPER_ADMIN accounts.",
    "unauthorized.ops.detail":
      "This account cannot use operational stats, watchdog status, or manual scan actions.",
    "unauthorized.settlement.title": "You do not have access to settlement",
    "unauthorized.settlement.body":
      "The settlement workbench is available only to AGENCY_ADMIN or SUPER_ADMIN accounts.",
    "unauthorized.settlement.detail":
      "This account cannot use settlement lists, approvals, rejections, or execution actions.",
    "unauthorized.goDashboard": "Go to dashboard",
    "unauthorized.goWallet": "Authenticate wallet",
  },
  pt: {
    "nav.dashboard": "Painel",
    "nav.settlement": "Liquidacao",
    "nav.ops": "Operacao",
    "dashboard.auth.title": "Autenticacao da carteira obrigatoria",
    "dashboard.auth.body":
      "Autentique sua carteira K-TOON para abrir o painel do seu perfil.",
    "dashboard.auth.cta": "Autenticar carteira",
    "dashboard.metric.favorites": "Favoritos",
    "dashboard.metric.purchases": "Compras",
    "dashboard.metric.recommendations": "Recomendacoes",
    "dashboard.metric.series": "Series",
    "dashboard.metric.episodeSales": "Vendas de episodios",
    "dashboard.metric.payoutPreview": "Previa de repasse",
    "dashboard.metric.artistGroups": "Grupos de artistas",
    "dashboard.metric.pendingSettlements": "Liquidacoes pendentes",
    "dashboard.metric.revenueSplit": "Divisao de receita",
    "dashboard.metric.platformHealth": "Saude da plataforma",
    "dashboard.metric.settlementRisk": "Risco de liquidacao",
    "dashboard.metric.opsMonitor": "Monitor operacional",
    "dashboard.value.library": "Biblioteca",
    "dashboard.value.ready": "Pronto",
    "dashboard.value.live": "Ao vivo",
    "dashboard.value.mock": "Mock",
    "dashboard.value.moved": "Movido",
    "dashboard.source.api": "API ativa",
    "dashboard.source.devFallback": "Fallback dev",
    "dashboard.source.error": "Erro de API",
    "dashboard.source.loading": "Carregando",
    "dashboard.notice.error":
      "Nao foi possivel carregar os dados do painel. Dados mock nao sao exibidos neste ambiente.",
    "dashboard.notice.devFallback":
      "Exibindo dados fallback de desenvolvimento. Este modo fica desativado em producao.",
    "dashboard.empty.performance.title": "Sem dados de desempenho",
    "dashboard.empty.performance.body":
      "A API nao retornou registros de desempenho por episodio.",
    "dashboard.user.eyebrow": "Inicio do leitor",
    "dashboard.user.title": "Painel do leitor",
    "dashboard.user.description":
      "Continue a leitura, revise sua biblioteca e veja recomendacoes.",
    "dashboard.user.library.label": "Abrir minha biblioteca",
    "dashboard.user.library.description":
      "Revise favoritos, compras e historico de leitura.",
    "dashboard.user.discover.label": "Descobrir obras",
    "dashboard.user.discover.description":
      "Encontre o proximo webtoon nos rankings e recomendacoes.",
    "dashboard.user.wallet.label": "Ver carteira",
    "dashboard.user.wallet.description":
      "Veja o saldo KTN e a atividade recente da carteira.",
    "dashboard.user.notice.fallback":
      "A API do painel da biblioteca esta indisponivel. As secoes de dados ficam vazias.",
    "dashboard.user.continue.title": "Continuar leitura",
    "dashboard.user.continue.cta": "Continuar episódio",
    "dashboard.user.empty.history.title": "Ainda não há histórico de leitura",
    "dashboard.user.empty.history.body":
      "Abra uma obra e o episódio mais recente aparecerá aqui.",
    "dashboard.user.purchases.title": "Compras recentes",
    "dashboard.user.empty.purchases.title": "Ainda não há compras",
    "dashboard.user.empty.purchases.body":
      "Episódios comprados terão links diretos para o leitor.",
    "dashboard.user.recommended.title": "Recomendados",
    "dashboard.user.empty.recommendations.title": "Sem recomendações",
    "dashboard.user.empty.recommendations.body":
      "Os resultados do ranking estão vazios agora.",
    "dashboard.artist.eyebrow": "Estudio do criador",
    "dashboard.artist.title": "Painel de desempenho do artista",
    "dashboard.artist.description":
      "Acompanhe desempenho das obras, resposta dos episodios e ganhos previstos.",
    "dashboard.artist.performance.label": "Revisar desempenho",
    "dashboard.artist.performance.description":
      "Inspecione visualizacoes, compras e engajamento por obra.",
    "dashboard.artist.settlement.label": "Ver liquidacao",
    "dashboard.artist.settlement.description":
      "Revise repasse esperado e progresso da liquidacao.",
    "dashboard.artist.notice.fallback":
      "As APIs do painel do artista estao indisponiveis. As secoes de dados ficam vazias.",
    "dashboard.artist.episodePerformance": "Desempenho dos episódios",
    "dashboard.artist.contentTasks": "Tarefas de conteúdo",
    "dashboard.artist.task.draftSeries": "Séries em rascunho",
    "dashboard.artist.task.missingMetadata": "Metadados ausentes",
    "dashboard.artist.task.estimatedPayout": "Repasse estimado",
    "dashboard.artist.metric.reads": "leituras",
    "dashboard.agency.eyebrow": "Console da agencia",
    "dashboard.agency.title": "Painel de gestao da agencia",
    "dashboard.agency.description":
      "Gerencie desempenho dos artistas, filas de liquidacao e aprovacoes.",
    "dashboard.agency.settlement.label": "Abrir liquidacoes",
    "dashboard.agency.settlement.description":
      "Revise registros de liquidacao e fluxos de aprovacao.",
    "dashboard.agency.performance.label": "Revisar artistas",
    "dashboard.agency.performance.description":
      "Inspecione receita e desempenho por grupo.",
    "dashboard.agency.approvalQueue.label": "Revisar fila de aprovacao",
    "dashboard.agency.approvalQueue.description":
      "Aprove ou rejeite solicitacoes pendentes de liquidacao da agencia.",
    "dashboard.agency.notice.fallback":
      "A API do painel de liquidacoes esta indisponivel. As secoes de dados ficam vazias.",
    "dashboard.agency.notice.mock":
      "Dados fallback de desenvolvimento aparecem somente quando ativados explicitamente.",
    "dashboard.agency.queue.title": "Fila de liquidações",
    "dashboard.agency.queue.pendingReview": "Aguardando revisão",
    "dashboard.agency.queue.approved": "Aprovadas",
    "dashboard.agency.queue.failed": "Falhas",
    "dashboard.agency.queue.recentRecords": "Registros recentes",
    "dashboard.agency.groupPerformance": "Desempenho por grupo",
    "dashboard.agency.thisPeriod": "neste período",
    "dashboard.agency.empty.groups": "Nenhum grupo de artistas no escopo da agencia.",
    "dashboard.admin.eyebrow": "Controle da plataforma",
    "dashboard.admin.title": "Painel administrativo",
    "dashboard.admin.description":
      "Monitore pagamentos, liquidacoes, transacoes e operacao.",
    "dashboard.admin.ops.label": "Abrir monitor operacional",
    "dashboard.admin.ops.description": "Revise o console Network Operations.",
    "dashboard.admin.settlement.label": "Gerenciar liquidacoes",
    "dashboard.admin.settlement.description":
      "Revise status e aprovacoes de liquidacao da plataforma.",
    "dashboard.admin.notice.fallback":
      "As APIs do painel da plataforma estao indisponiveis. As secoes de dados ficam vazias.",
    "dashboard.admin.transactionHealth": "Saúde das transações",
    "dashboard.admin.paymentHealth": "Saúde dos pagamentos",
    "dashboard.admin.watchdog": "Watchdog",
    "dashboard.admin.total": "Total",
    "dashboard.admin.failed": "Falhas",
    "dashboard.admin.processing": "Processando",
    "dashboard.admin.completed": "Concluídas",
    "dashboard.admin.status": "Status",
    "dashboard.admin.enabled": "Ativo",
    "dashboard.admin.unavailable": "Indisponível",
    "dashboard.admin.cronJobs": "Jobs cron",
    "dashboard.admin.lastChecked": "Última verificação",
    "unauthorized.ops.title": "Você não tem acesso ao console operacional",
    "unauthorized.ops.body":
      "Network Operations está disponível apenas para contas SUPER_ADMIN.",
    "unauthorized.ops.detail":
      "Esta conta não pode usar estatísticas operacionais, watchdog ou varredura manual.",
    "unauthorized.settlement.title": "Você não tem acesso às liquidações",
    "unauthorized.settlement.body":
      "O workbench de liquidações está disponível apenas para AGENCY_ADMIN ou SUPER_ADMIN.",
    "unauthorized.settlement.detail":
      "Esta conta não pode usar listas, aprovação, rejeição ou execução de liquidações.",
    "unauthorized.goDashboard": "Ir para o painel",
    "unauthorized.goWallet": "Autenticar carteira",
  },
  ja: {
    "nav.dashboard": "ダッシュボード",
    "nav.settlement": "精算",
    "nav.ops": "運用",
    "dashboard.auth.title": "ウォレット認証が必要です",
    "dashboard.auth.body":
      "K-TOONウォレットを認証すると、役割に合ったダッシュボードが開きます。",
    "dashboard.auth.cta": "ウォレットを認証",
    "dashboard.metric.favorites": "お気に入り",
    "dashboard.metric.purchases": "購入",
    "dashboard.metric.recommendations": "おすすめ",
    "dashboard.metric.series": "作品",
    "dashboard.metric.episodeSales": "エピソード販売",
    "dashboard.metric.payoutPreview": "精算見込み",
    "dashboard.metric.artistGroups": "作家グループ",
    "dashboard.metric.pendingSettlements": "保留中の精算",
    "dashboard.metric.revenueSplit": "収益配分",
    "dashboard.metric.platformHealth": "プラットフォーム状態",
    "dashboard.metric.settlementRisk": "精算リスク",
    "dashboard.metric.opsMonitor": "運用モニター",
    "dashboard.value.library": "ライブラリ",
    "dashboard.value.ready": "準備完了",
    "dashboard.value.live": "ライブ",
    "dashboard.value.mock": "モック",
    "dashboard.value.moved": "移動済み",
    "dashboard.source.api": "実データ",
    "dashboard.source.devFallback": "開発用代替データ",
    "dashboard.source.error": "APIエラー",
    "dashboard.source.loading": "読み込み中",
    "dashboard.notice.error":
      "ダッシュボードデータを読み込めませんでした。この環境ではモックデータを表示しません。",
    "dashboard.notice.devFallback":
      "開発用の代替データを表示しています。本番環境では無効です。",
    "dashboard.empty.performance.title": "成果データがありません",
    "dashboard.empty.performance.body":
      "APIからエピソード別の成果記録が返されませんでした。",
    "dashboard.user.eyebrow": "読者ホーム",
    "dashboard.user.title": "読者ダッシュボード",
    "dashboard.user.description":
      "続きを読む、ライブラリ、おすすめ作品を確認します。",
    "dashboard.user.library.label": "マイライブラリを開く",
    "dashboard.user.library.description":
      "お気に入り、購入作品、閲覧履歴を確認します。",
    "dashboard.user.discover.label": "作品を探す",
    "dashboard.user.discover.description":
      "ランキングとおすすめから次の作品を探します。",
    "dashboard.user.wallet.label": "ウォレットを確認",
    "dashboard.user.wallet.description":
      "KTN残高と最近のウォレット活動を確認します。",
    "dashboard.user.notice.fallback":
      "ライブラリダッシュボードAPIを利用できないため、データ項目は空です。",
    "dashboard.user.continue.title": "続きを読む",
    "dashboard.user.continue.cta": "エピソードを続ける",
    "dashboard.user.empty.history.title": "まだ読書履歴がありません",
    "dashboard.user.empty.history.body":
      "作品を開くと、最近読んだエピソードがここに表示されます。",
    "dashboard.user.purchases.title": "最近の購入",
    "dashboard.user.empty.purchases.title": "まだ購入がありません",
    "dashboard.user.empty.purchases.body":
      "購入したエピソードはビューアへの直接リンクで表示されます。",
    "dashboard.user.recommended.title": "おすすめ",
    "dashboard.user.empty.recommendations.title": "おすすめがありません",
    "dashboard.user.empty.recommendations.body":
      "現在ランキングAPIの結果が空です。",
    "dashboard.artist.eyebrow": "クリエイタースタジオ",
    "dashboard.artist.title": "作家パフォーマンスダッシュボード",
    "dashboard.artist.description":
      "作品の成果、エピソード反応、予想収益を追跡します。",
    "dashboard.artist.performance.label": "作品成果を見る",
    "dashboard.artist.performance.description":
      "作品別の閲覧、購入、エンゲージメントを確認します。",
    "dashboard.artist.settlement.label": "精算状態を確認",
    "dashboard.artist.settlement.description":
      "予想支払額と精算進行状況を確認します。",
    "dashboard.artist.notice.fallback":
      "作家ダッシュボードAPIを利用できないため、データ項目は空です。",
    "dashboard.artist.episodePerformance": "エピソード成績",
    "dashboard.artist.contentTasks": "コンテンツ作業",
    "dashboard.artist.task.draftSeries": "下書き作品",
    "dashboard.artist.task.missingMetadata": "不足メタデータ",
    "dashboard.artist.task.estimatedPayout": "予想支払額",
    "dashboard.artist.metric.reads": "閲覧",
    "dashboard.agency.eyebrow": "エージェンシーコンソール",
    "dashboard.agency.title": "所属社管理ダッシュボード",
    "dashboard.agency.description":
      "作家成果、精算キュー、承認タスクを管理します。",
    "dashboard.agency.settlement.label": "精算ワークベンチを開く",
    "dashboard.agency.settlement.description":
      "精算レコードと承認フローを確認します。",
    "dashboard.agency.performance.label": "作家成果を見る",
    "dashboard.agency.performance.description":
      "グループ別の収益と作品成果を確認します。",
    "dashboard.agency.approvalQueue.label": "承認待ちキューを確認",
    "dashboard.agency.approvalQueue.description":
      "保留中のエージェンシー精算依頼を承認または却下します。",
    "dashboard.agency.notice.fallback":
      "精算ダッシュボードAPIを利用できないため、データ項目は空です。",
    "dashboard.agency.notice.mock":
      "開発用の代替データは明示的に有効化した環境でのみ表示されます。",
    "dashboard.agency.queue.title": "精算キュー",
    "dashboard.agency.queue.pendingReview": "レビュー待ち",
    "dashboard.agency.queue.approved": "承認済み",
    "dashboard.agency.queue.failed": "失敗",
    "dashboard.agency.queue.recentRecords": "最近の記録",
    "dashboard.agency.groupPerformance": "作家グループ成績",
    "dashboard.agency.thisPeriod": "今期",
    "dashboard.agency.empty.groups": "エージェンシー範囲の作家グループはありません。",
    "dashboard.admin.eyebrow": "プラットフォーム管理",
    "dashboard.admin.title": "プラットフォーム管理ダッシュボード",
    "dashboard.admin.description":
      "決済、精算、トランザクション、運用状態を監視します。",
    "dashboard.admin.ops.label": "運用モニターを開く",
    "dashboard.admin.ops.description":
      "Network Operationsコンソールを確認します。",
    "dashboard.admin.settlement.label": "精算を管理",
    "dashboard.admin.settlement.description":
      "プラットフォーム全体の精算状態と承認待ちを確認します。",
    "dashboard.admin.notice.fallback":
      "プラットフォームダッシュボードAPIを利用できないため、データ項目は空です。",
    "dashboard.admin.transactionHealth": "トランザクション状態",
    "dashboard.admin.paymentHealth": "決済状態",
    "dashboard.admin.watchdog": "Watchdog",
    "dashboard.admin.total": "合計",
    "dashboard.admin.failed": "失敗",
    "dashboard.admin.processing": "処理中",
    "dashboard.admin.completed": "完了",
    "dashboard.admin.status": "状態",
    "dashboard.admin.enabled": "有効",
    "dashboard.admin.unavailable": "利用不可",
    "dashboard.admin.cronJobs": "Cronジョブ",
    "dashboard.admin.lastChecked": "最終確認",
    "unauthorized.ops.title": "運用コンソールへのアクセス権限がありません",
    "unauthorized.ops.body":
      "Network OperationsはSUPER_ADMINアカウントのみ利用できます。",
    "unauthorized.ops.detail":
      "このアカウントでは運用統計、Watchdog状態、手動スキャンを使用できません。",
    "unauthorized.settlement.title": "精算ページへのアクセス権限がありません",
    "unauthorized.settlement.body":
      "精算ワークベンチはAGENCY_ADMINまたはSUPER_ADMINアカウントのみ利用できます。",
    "unauthorized.settlement.detail":
      "このアカウントでは精算一覧、承認、却下、実行機能を使用できません。",
    "unauthorized.goDashboard": "ダッシュボードへ移動",
    "unauthorized.goWallet": "ウォレット認証",
  },
};

export interface RuntimeTraceEvent {
  seq: number
  t: number
  wall: number
  phase: 'start' | 'update' | 'end' | 'note'
  kind: string
  id?: string
  parent?: string | null
  status?: string
  durationMs?: number
  origin?: string
  peerOrigin?: string
  agent?: string
  network?: string
  tool?: string
  name?: string
  error?: string
  answerPreview?: string
  responsePreview?: string
  reason?: string
  [key: string]: unknown
}

export interface RuntimeTraceBus {
  events: RuntimeTraceEvent[]
  addEventListener(type: 'event', listener: (ev: CustomEvent<RuntimeTraceEvent>) => void): void
  removeEventListener(type: 'event', listener: (ev: CustomEvent<RuntimeTraceEvent>) => void): void
  export(): { version: number; generatedAt: string; events: RuntimeTraceEvent[] }
}

export interface RuntimeActionCatalogEntry {
  ref: string
  name: string
  description: string
  inputSchema: Record<string, unknown>
  effect: 'read' | 'write' | 'irreversible'
  availability: 'local-only' | 'bridge' | 'top-level'
}

export interface RuntimeActionRegistry {
  catalog(scope: { base: string; network: string }): RuntimeActionCatalogEntry[]
  prepare(
    component: { kind: 'action'; action: string; arguments: Record<string, unknown> },
    values?: Record<string, unknown>,
  ): Array<{ entry: RuntimeActionCatalogEntry; args: Record<string, unknown> }>
  execute(
    plan: Array<{ entry: RuntimeActionCatalogEntry; args: Record<string, unknown> }>,
    confirm: (items: RuntimeActionConfirmItem[]) => Promise<boolean>,
    invocationId: string,
  ): Promise<Array<{ action: string; requestId?: string; status: string; result?: unknown; error?: string }> | null>
  discoveryIssues: Array<{ page?: string; reason?: string }>
}

export interface RuntimeConsentInfo {
  kind?: string
  peerLabel?: string
  peerOrigin: string
  requestText?: string
  est?: { totalTokens?: number; costText?: string | null }
  [key: string]: unknown
}

export interface RuntimeActionConfirmItem {
  action: string
  description?: string
  origin: string
  effect: 'read' | 'write' | 'irreversible' | string
  arguments: Record<string, unknown>
}

export interface RuntimeEngine {
  originUrl: string
  trace: RuntimeTraceBus
  actions: RuntimeActionRegistry
  byokKey: string
  routerOverride: string
  modelOverride: string
  mockLLM?: boolean
  publisherFundedLLM?: boolean
  top: {
    base: string
    network: { name: string; findFrontMan(): string; config?: Record<string, unknown> }
    manifest: Record<string, unknown>
  } | null
  onConsent: ((info: RuntimeConsentInfo) => Promise<'allow' | 'always' | 'decline'>) | null
  onActionConfirm: (items: RuntimeActionConfirmItem[]) => Promise<boolean>
  onAnswerDelta?: (chunk: string) => void
  loadTop(): Promise<{ network: { name: string; findFrontMan(): string }; manifest: Record<string, unknown>; validation: { errors: string[]; warnings: string[] } }>
  runTurn(userText: string, opts?: { slyData?: Record<string, unknown> }): Promise<{ text: string; turnId?: string; privateData?: unknown[] }>
  resetHistory(): void
}

export interface OfficialRuntimeModule {
  Engine: new (opts: {
    originUrl: string
    trace: RuntimeTraceBus
    sandboxWorkerUrl: string
    byokKey?: string
    routerOverride?: string
    modelOverride?: string
  }) => RuntimeEngine
  TraceBus: new () => RuntimeTraceBus
  AgentNetwork: new (config: Record<string, unknown>, name?: string) => unknown
  validateNetwork: (network: unknown) => { errors: string[]; warnings: string[]; externals?: string[] }
  parseHocon: (text: string) => Record<string, unknown>
}

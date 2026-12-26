/**
 * Pure session lifecycle & matching utilities for Playground network switching.
 * Guarantees that switching targets ALWAYS binds the active runtime to:
 *   (targetId, originBase, llmConfigSignature)
 * rather than LLM config alone, and prevents stale async compilations from
 * overwriting a newer selection.
 */

export interface ManagedSessionLike {
  readonly targetId: string
  readonly originBase: string
  readonly configSignature: string
  readonly sessionKey: string
  readonly isDisposed?: () => boolean
  dispose(): void
}

export function normalizeBaseUrl(url: string): string {
  return String(url || '').trim().replace(/\/$/, '').toLowerCase()
}

export function buildSessionKey(
  targetId: string,
  originBase: string,
  configSignature: string,
): string {
  return `${targetId}::${normalizeBaseUrl(originBase)}::${configSignature}`
}

export function isSessionMatching(
  session: ManagedSessionLike | null | undefined,
  targetId: string,
  originBase: string,
  configSignature: string,
): boolean {
  if (!session) return false
  if (session.isDisposed?.()) return false
  return (
    session.targetId === targetId &&
    normalizeBaseUrl(session.originBase) === normalizeBaseUrl(originBase) &&
    session.configSignature === configSignature
  )
}

export class RuntimeSessionManager<T extends ManagedSessionLike = ManagedSessionLike> {
  private seq = 0
  private active: T | null = null
  private currentTargetId = ''

  get activeSession(): T | null {
    return this.active
  }

  get activeTargetId(): string {
    return this.currentTargetId
  }

  /**
   * Immediately invalidates any in-flight compile/turn and disposes the
   * currently active runtime before starting a switch to nextTargetId.
   */
  beginSwitch(nextTargetId: string): number {
    this.seq += 1
    this.currentTargetId = nextTargetId
    const prev = this.active
    this.active = null
    prev?.dispose()
    return this.seq
  }

  isCurrent(seq: number): boolean {
    return seq === this.seq
  }

  /**
   * Commits a newly compiled session ONLY if no newer switch or dispose has
   * occurred. Stale sessions are disposed immediately and never become active.
   */
  commitIfCurrent(seq: number, session: T): boolean {
    if (seq !== this.seq || session.targetId !== this.currentTargetId) {
      session.dispose()
      return false
    }
    const prev = this.active
    if (prev && prev !== session) {
      prev.dispose()
    }
    this.active = session
    return true
  }

  disposeAll(): void {
    this.seq += 1
    this.currentTargetId = ''
    const prev = this.active
    this.active = null
    prev?.dispose()
  }
}

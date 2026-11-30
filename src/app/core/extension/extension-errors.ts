export type ExtensionErrorKind = 'not-installed' | 'timeout' | 'request-failed'

export class ExtensionError extends Error {
  constructor(
    readonly kind: ExtensionErrorKind,
    message: string
  ) {
    super(message)
    this.name = 'ExtensionError'
  }
}

export class ExtensionNotInstalledError extends ExtensionError {
  constructor() {
    super('not-installed', 'Extension is not installed.')
    this.name = 'ExtensionNotInstalledError'
  }
}

export class ExtensionTimeoutError extends ExtensionError {
  constructor(
    readonly action: string,
    readonly timeoutMs: number
  ) {
    super(
      'timeout',
      `Extension did not answer "${action}" within ${timeoutMs} ms.`
    )
    this.name = 'ExtensionTimeoutError'
  }
}

export class ExtensionRequestError extends ExtensionError {
  constructor(
    readonly action: string,
    reason?: string
  ) {
    super('request-failed', reason || `Request failed for action: ${action}`)
    this.name = 'ExtensionRequestError'
  }
}

export function isExtensionError(err: unknown): err is ExtensionError {
  return err instanceof ExtensionError
}

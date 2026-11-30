import { isPlatformBrowser } from '@angular/common'
import { Injectable, inject, PLATFORM_ID } from '@angular/core'
import {
  createExtRequest,
  DA_EXT_SOURCE_CONTENT,
  type ExtAction,
  type ExtActionType,
  type ExtMessage,
  type ExtResponse,
} from '@danmaku-anywhere/extension-protocol'
import {
  defer,
  EMPTY,
  filter,
  first,
  fromEvent,
  map,
  mergeMap,
  NEVER,
  type Observable,
  of,
  share,
  switchMap,
  takeWhile,
  throwError,
  timeout,
} from 'rxjs'

import {
  ExtensionNotInstalledError,
  ExtensionRequestError,
  ExtensionTimeoutError,
} from './extension-errors'
import { ExtensionService } from './extension.service'

// A rule search or chapter fetch opens a browser window and loads a page, and
// media extraction itself gives up after 30 s, so 45 s covers the slowest
// real call with some margin.
export const DEFAULT_REQUEST_TIMEOUT_MS = 45_000
export const DEFAULT_STREAM_IDLE_TIMEOUT_MS = 45_000

@Injectable({
  providedIn: 'root',
})
export class ExtensionMessagingService {
  private extensionService = inject(ExtensionService)
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID))

  private allMessages$ = this.isBrowser
    ? fromEvent<MessageEvent<ExtMessage>>(window, 'message').pipe(
        map((event) => event.data),
        filter(
          (data): data is ExtResponse =>
            data?.source === DA_EXT_SOURCE_CONTENT && data?.type === 'response'
        ),
        share()
      )
    : (NEVER as Observable<ExtResponse>)

  private reqId = 0

  single<T extends ExtActionType>(
    action: T,
    payload: ExtAction[T]['input'],
    options: { timeoutMs?: number } = {}
  ): Observable<ExtAction[T]['output']> {
    const timeoutMs = options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS

    return defer(() => {
      const id = this.sendMessage(action, payload)

      return this.allMessages$.pipe(
        filter((message) => message.id === id),
        first(),
        timeout({
          first: timeoutMs,
          with: () =>
            throwError(() => new ExtensionTimeoutError(action, timeoutMs)),
        }),
        switchMap((message) => {
          if (message.success) {
            return of(message.data)
          }
          return throwError(
            () => new ExtensionRequestError(action, message.err)
          )
        })
      )
    })
  }

  stream<T extends ExtActionType>(
    action: T,
    data: ExtAction[T]['input'],
    options: { idleTimeoutMs?: number } = {}
  ): Observable<ExtAction[T]['output']> {
    const idleTimeoutMs =
      options.idleTimeoutMs ?? DEFAULT_STREAM_IDLE_TIMEOUT_MS

    return defer(() => {
      const id = this.sendMessage(action, data)
      let received = 0

      return this.allMessages$.pipe(
        filter((message) => message.id === id),
        takeWhile((message) => !message.isLast, true),
        timeout({
          each: idleTimeoutMs,
          with: () =>
            throwError(() => new ExtensionTimeoutError(action, idleTimeoutMs)),
        }),
        // The extension reports the normal end of a stream as a failure
        // ("port disconnected") once it has sent its results. A failure
        // before any result is a real error.
        mergeMap((message) => {
          if (message.success) {
            received += 1
            return of(message.data as ExtAction[T]['output'])
          }
          if (received > 0) {
            return EMPTY
          }
          return throwError(
            () => new ExtensionRequestError(action, message.err)
          )
        })
      )
    })
  }

  private sendMessage<T extends ExtActionType>(
    action: T,
    data: ExtAction[T]['input']
  ): string {
    if (!this.extensionService.$isExtensionInstalled()) {
      throw new ExtensionNotInstalledError()
    }

    const id = `${action}-${this.reqId}`
    this.reqId += 1

    window.postMessage(
      createExtRequest({
        source: 'app',
        id,
        data,
        action,
      }),
      window.location.origin
    )
    return id
  }
}

import { signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import {
  DA_EXT_SOURCE_CONTENT,
  type ExtActionType,
} from '@danmaku-anywhere/extension-protocol'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createLimiter } from '../../shared/utils/createLimiter'
import {
  ExtensionNotInstalledError,
  ExtensionRequestError,
  ExtensionTimeoutError,
} from './extension-errors'
import {
  DEFAULT_REQUEST_TIMEOUT_MS,
  DEFAULT_STREAM_IDLE_TIMEOUT_MS,
  ExtensionMessagingService,
} from './extension-messaging.service'
import { ExtensionService } from './extension.service'

/**
 * Drives the messaging service with fake window messages and fake timers.
 * A request the extension never answers must end with a typed timeout error
 * (and free the limiter slot it held), a failure message must error the
 * stream unless results already arrived, and a silent stream must time out.
 */

interface SentRequest {
  id: string
  action: ExtActionType
}

describe('ExtensionMessagingService', () => {
  let service: ExtensionMessagingService
  let installed: ReturnType<typeof signal<boolean>>
  let sent: SentRequest[]

  function reply(
    id: string,
    fields:
      | { success: true; data: unknown; isLast: boolean }
      | { success: false; err: string }
  ) {
    const data = {
      id,
      type: 'response',
      action: 'kazumiSearch',
      source: DA_EXT_SOURCE_CONTENT,
      ...('success' in fields && fields.success
        ? fields
        : { ...fields, isLast: true }),
    }
    window.dispatchEvent(new MessageEvent('message', { data }))
  }

  beforeEach(() => {
    vi.useFakeTimers()
    sent = []
    installed = signal(true)
    vi.spyOn(window, 'postMessage').mockImplementation((message: unknown) => {
      sent.push(message as SentRequest)
    })
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ExtensionService,
          useValue: { $isExtensionInstalled: installed },
        },
      ],
    })
    service = TestBed.inject(ExtensionMessagingService)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  describe('single', () => {
    it('resolves with the data of the matching response', async () => {
      const result = service.single('episodeGetAll', undefined)
      const done = vi.fn()
      result.subscribe(done)

      reply('other-99', { success: true, data: ['x'], isLast: true })
      expect(done).not.toHaveBeenCalled()

      reply(sent[0].id, { success: true, data: ['ok'], isLast: true })
      expect(done).toHaveBeenCalledWith(['ok'])
    })

    it('errors with a request error when the extension reports failure', () => {
      const error = vi.fn()
      service.single('episodeGetAll', undefined).subscribe({ error })

      reply(sent[0].id, { success: false, err: 'boom' })

      expect(error).toHaveBeenCalledOnce()
      expect(error.mock.calls[0][0]).toBeInstanceOf(ExtensionRequestError)
      expect(error.mock.calls[0][0].message).toBe('boom')
      expect(error.mock.calls[0][0].kind).toBe('request-failed')
    })

    it('errors with a timeout error when the extension never answers', () => {
      const error = vi.fn()
      service.single('episodeGetAll', undefined).subscribe({ error })

      vi.advanceTimersByTime(DEFAULT_REQUEST_TIMEOUT_MS - 1)
      expect(error).not.toHaveBeenCalled()
      vi.advanceTimersByTime(1)

      const err = error.mock.calls[0][0]
      expect(err).toBeInstanceOf(ExtensionTimeoutError)
      expect(err.kind).toBe('timeout')
    })

    it('honors a per-call timeout', () => {
      const error = vi.fn()
      service
        .single('episodeGetAll', undefined, { timeoutMs: 1000 })
        .subscribe({ error })

      vi.advanceTimersByTime(1000)

      expect(error.mock.calls[0][0]).toBeInstanceOf(ExtensionTimeoutError)
    })

    it('errors with a not-installed error and sends nothing', () => {
      installed.set(false)
      const error = vi.fn()
      service.single('episodeGetAll', undefined).subscribe({ error })

      expect(error.mock.calls[0][0]).toBeInstanceOf(ExtensionNotInstalledError)
      expect(error.mock.calls[0][0].kind).toBe('not-installed')
      expect(sent).toHaveLength(0)
    })

    it('frees a limiter slot once an unanswered call times out', async () => {
      const limit = createLimiter(1)
      const call = () =>
        limit(
          () =>
            new Promise<void>((resolve, reject) => {
              service
                .single('episodeGetAll', undefined)
                .subscribe({ next: () => resolve(), error: reject })
            })
        )

      const first = call().catch((err: unknown) => err)
      const second = call().catch((err: unknown) => err)
      await vi.advanceTimersByTimeAsync(0)
      expect(sent).toHaveLength(1)

      await vi.advanceTimersByTimeAsync(DEFAULT_REQUEST_TIMEOUT_MS)
      expect(await first).toBeInstanceOf(ExtensionTimeoutError)
      expect(sent).toHaveLength(2)

      await vi.advanceTimersByTimeAsync(DEFAULT_REQUEST_TIMEOUT_MS)
      expect(await second).toBeInstanceOf(ExtensionTimeoutError)
    })
  })

  describe('stream', () => {
    it('emits each result and completes on the last one', () => {
      const next = vi.fn()
      const complete = vi.fn()
      service.stream('extractMedia', { url: 'u' }).subscribe({ next, complete })

      const id = sent[0].id
      reply(id, { success: true, data: 'a', isLast: false })
      reply(id, { success: true, data: 'b', isLast: true })

      expect(next.mock.calls).toEqual([['a'], ['b']])
      expect(complete).toHaveBeenCalledOnce()
    })

    it('errors when the extension reports failure before any result', () => {
      const error = vi.fn()
      service.stream('extractMedia', { url: 'u' }).subscribe({ error })

      reply(sent[0].id, { success: false, err: 'no media' })

      expect(error.mock.calls[0][0]).toBeInstanceOf(ExtensionRequestError)
      expect(error.mock.calls[0][0].message).toBe('no media')
    })

    it('completes when the extension disconnects after sending results', () => {
      const next = vi.fn()
      const error = vi.fn()
      const complete = vi.fn()
      service
        .stream('extractMedia', { url: 'u' })
        .subscribe({ next, error, complete })

      const id = sent[0].id
      reply(id, { success: true, data: 'a', isLast: false })
      reply(id, { success: false, err: 'port disconnected' })

      expect(next).toHaveBeenCalledWith('a')
      expect(error).not.toHaveBeenCalled()
      expect(complete).toHaveBeenCalledOnce()
    })

    it('errors with a timeout error when the stream goes silent', () => {
      const error = vi.fn()
      service.stream('extractMedia', { url: 'u' }).subscribe({ error })

      vi.advanceTimersByTime(DEFAULT_STREAM_IDLE_TIMEOUT_MS)

      expect(error.mock.calls[0][0]).toBeInstanceOf(ExtensionTimeoutError)
    })

    it('restarts the idle timer on every result', () => {
      const error = vi.fn()
      service.stream('extractMedia', { url: 'u' }).subscribe({ error })
      const id = sent[0].id

      vi.advanceTimersByTime(DEFAULT_STREAM_IDLE_TIMEOUT_MS - 1)
      reply(id, { success: true, data: 'a', isLast: false })
      vi.advanceTimersByTime(DEFAULT_STREAM_IDLE_TIMEOUT_MS - 1)
      expect(error).not.toHaveBeenCalled()

      vi.advanceTimersByTime(1)
      expect(error.mock.calls[0][0]).toBeInstanceOf(ExtensionTimeoutError)
    })

    it('errors with a not-installed error when there is no extension', () => {
      installed.set(false)
      const error = vi.fn()
      service.stream('extractMedia', { url: 'u' }).subscribe({ error })

      expect(error.mock.calls[0][0]).toBeInstanceOf(ExtensionNotInstalledError)
    })
  })
})

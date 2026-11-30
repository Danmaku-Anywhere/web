import { ElementRef } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ToastService } from '../../shared/ui/toast'
import { type SubtitleTrack, VideoService } from './video.service'

/**
 * Switching the video must reset the player state: unload on an empty URL,
 * show the loading state again, drop the previous subtitle, and report
 * rejected switches through the error toast.
 */

type Handler = () => void

const mocks = vi.hoisted(() => {
  return { instance: null as unknown }
})

vi.mock('artplayer', () => {
  class FakeArtplayer {
    handlers = new Map<string, Handler>()
    video = {
      crossOrigin: '',
      removeAttribute: vi.fn(),
      load: vi.fn(),
    }
    subtitle = { show: true, switch: vi.fn().mockResolvedValue('') }
    layers = { add: vi.fn() }
    controls = { add: vi.fn(), remove: vi.fn() }
    pause = vi.fn()
    destroy = vi.fn()
    switchUrl = vi.fn().mockResolvedValue('')
    currentTime = 0
    volume = 0.7
    muted = false

    constructor() {
      mocks.instance = this
    }

    on(name: string, handler: Handler) {
      this.handlers.set(name, handler)
    }

    emit(name: string) {
      this.handlers.get(name)?.()
    }
  }
  return { default: FakeArtplayer }
})

type FakePlayer = {
  emit(name: string): void
  pause: ReturnType<typeof vi.fn>
  switchUrl: ReturnType<typeof vi.fn>
  video: { removeAttribute: ReturnType<typeof vi.fn> }
  subtitle: { show: boolean; switch: ReturnType<typeof vi.fn> }
  currentTime: number
}

function track(name: string): SubtitleTrack {
  return { name, url: `blob:${name}`, type: 'vtt', source: 'external' }
}

describe('VideoService', () => {
  const toastAdd = vi.fn()
  let service: VideoService
  let player: FakePlayer

  beforeEach(() => {
    toastAdd.mockClear()
    TestBed.configureTestingModule({
      providers: [{ provide: ToastService, useValue: { add: toastAdd } }],
    })
    service = TestBed.inject(VideoService)
    service.initialize(new ElementRef(document.createElement('div')), {
      url: 'a.mp4',
    })
    player = mocks.instance as FakePlayer
  })

  it('pauses and unloads the source when the url is emptied', () => {
    service.updateUrl('')

    expect(player.pause).toHaveBeenCalled()
    expect(player.video.removeAttribute).toHaveBeenCalledWith('src')
    expect(player.switchUrl).not.toHaveBeenCalled()
  })

  it('resets ready, ended and time on every switch', () => {
    player.emit('video:canplay')
    player.currentTime = 42
    player.emit('video:timeupdate')
    player.emit('video:ended')
    expect(service.$isVideoReady()).toBe(true)

    service.updateUrl('b.mp4')

    expect(player.switchUrl).toHaveBeenCalledWith('b.mp4')
    expect(service.$isVideoReady()).toBe(false)
    expect(service.$currentTime()).toBe(0)
    player.emit('video:play')
    expect(service.$isPlaying()).toBe(true)
  })

  it('clears the active subtitle when the source changes', () => {
    service.switchSubtitle(track('one'))
    expect(service.$activeSubtitleTrack()).not.toBeNull()

    service.updateUrl('b.mp4')

    expect(service.$activeSubtitleTrack()).toBeNull()
    expect(player.subtitle.show).toBe(false)
  })

  it('clears the active subtitle when its track leaves the list', () => {
    const one = track('one')
    const two = track('two')
    service.setSubtitleTracks([one])
    service.switchSubtitle(one)

    service.setSubtitleTracks([one])
    expect(service.$activeSubtitleTrack()).toBe(one)

    service.setSubtitleTracks([two])
    expect(service.$activeSubtitleTrack()).toBeNull()
  })

  it('reports whether a subtitle switch happened', () => {
    const one = track('one')
    expect(service.switchSubtitle(one)).toBe(true)
    service.destroy()
    expect(service.switchSubtitle(one)).toBe(false)
  })

  it('toasts when switching the url or subtitle rejects', async () => {
    player.switchUrl.mockRejectedValueOnce(new Error('bad url'))
    player.subtitle.switch.mockRejectedValueOnce(new Error('bad subtitle'))

    service.updateUrl('b.mp4')
    service.switchSubtitle(track('one'))
    await vi.waitFor(() => {
      expect(toastAdd).toHaveBeenCalledTimes(2)
    })
    expect(toastAdd.mock.calls[0][0].severity).toBe('error')
  })
})

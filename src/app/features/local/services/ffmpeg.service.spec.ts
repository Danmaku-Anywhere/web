import { TestBed } from '@angular/core/testing'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { FFMPEG_FACTORY, FfmpegService } from './ffmpeg.service'

const state = {
  instances: [] as FakeFFmpeg[],
  loadError: null as Error | null,
}

class FakeFFmpeg {
  load = vi.fn(async () => {
    if (state.loadError) {
      throw state.loadError
    }
  })
  terminate = vi.fn()
  constructor() {
    state.instances.push(this)
  }
}

describe('FfmpegService', () => {
  beforeEach(() => {
    state.instances.length = 0
    state.loadError = null
    TestBed.configureTestingModule({
      providers: [
        { provide: FFMPEG_FACTORY, useValue: () => new FakeFFmpeg() },
      ],
    })
  })

  it('terminates the instance when loading fails', async () => {
    const service = TestBed.inject(FfmpegService)
    state.loadError = new Error('wasm fetch failed')

    await expect(service.getFFmpeg()).rejects.toBe(state.loadError)
    expect(state.instances[0].terminate).toHaveBeenCalledOnce()
  })

  it('reuses one loaded instance across calls', async () => {
    const service = TestBed.inject(FfmpegService)

    const first = await service.getFFmpeg()
    const second = await service.getFFmpeg()

    expect(first).toBe(second)
    expect(state.instances).toHaveLength(1)
    expect(state.instances[0].terminate).not.toHaveBeenCalled()
  })
})

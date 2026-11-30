import { TestBed } from '@angular/core/testing'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ToastService } from '../../../shared/ui/toast'
import { FfmpegService } from './ffmpeg.service'
import { MediaExtractorService } from './media-extractor.service'

vi.mock('@ffmpeg/util', () => ({
  fetchFile: vi.fn(async () => new Uint8Array()),
}))

const probeLog = [
  'Stream #0:0: Video: h264, yuv420p, 1920x1080',
  'Stream #0:1(eng): Subtitle: ass (ssa)',
]

function setup(options: { failExtract?: boolean } = {}) {
  let running = 0
  let maxRunning = 0
  const handlers = new Set<(e: { message: string }) => void>()

  const ffmpeg = {
    writeFile: vi.fn(async () => true),
    deleteFile: vi.fn(async () => true),
    readFile: vi.fn(async () => new Uint8Array([1])),
    on: vi.fn((_: string, h: (e: { message: string }) => void) => {
      handlers.add(h)
    }),
    off: vi.fn((_: string, h: (e: { message: string }) => void) => {
      handlers.delete(h)
    }),
    exec: vi.fn(async (args: string[]) => {
      running++
      maxRunning = Math.max(maxRunning, running)
      await new Promise((resolve) => setTimeout(resolve, 5))
      if (args.includes('-map') && options.failExtract) {
        running--
        throw new Error('boom')
      }
      if (!args.includes('-map')) {
        for (const handler of handlers) {
          for (const message of probeLog) {
            handler({ message })
          }
        }
      }
      running--
      return 0
    }),
  }

  const toast = { add: vi.fn() }
  TestBed.configureTestingModule({
    providers: [
      { provide: FfmpegService, useValue: { getFFmpeg: async () => ffmpeg } },
      { provide: ToastService, useValue: toast },
    ],
  })
  return {
    service: TestBed.inject(MediaExtractorService),
    toast,
    maxRunning: () => maxRunning,
  }
}

const file = new File(['x'], 'a.mkv')

describe('MediaExtractorService', () => {
  beforeEach(() => {
    TestBed.resetTestingModule()
  })

  it('runs overlapping jobs one at a time', async () => {
    const { service, maxRunning } = setup()

    const [a, b] = await Promise.all([
      service.listStreams(file),
      service.listStreams(file),
    ])

    expect(maxRunning()).toBe(1)
    expect(a.subtitles).toHaveLength(1)
    expect(b.subtitles).toHaveLength(1)
  })

  it('keeps the queue going after a job fails', async () => {
    const { service } = setup()
    const failing = service.listStreams(null as unknown as File)

    await expect(failing).rejects.toThrow()
    await expect(service.listStreams(file)).resolves.toBeDefined()
  })

  it('tells the user when a subtitle stream cannot be extracted', async () => {
    const { service, toast } = setup({ failExtract: true })

    const tracks = await service.extractSubtitles(file)

    expect(tracks).toEqual([])
    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error' })
    )
  })
})

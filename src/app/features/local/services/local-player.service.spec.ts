import { TestBed } from '@angular/core/testing'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PlatformService } from '../../../core/services/platform.service'
import { TrackingService } from '../../../core/tracking.service'
import { ConfirmService } from '../../../shared/ui/confirm'
import { ToastService } from '../../../shared/ui/toast'
import type { FileTreeNode } from '../util/file-tree'
import {
  type DirectoryHandleSetting,
  LocalHandleDbService,
} from './local-handle-db.service'
import { LocalPlayerService } from './local-player.service'
import { MediaExtractorService } from './media-extractor.service'

function fakeSetting(
  key: string,
  options: { permission?: string; throws?: boolean } = {}
): DirectoryHandleSetting {
  const handle = {
    name: key,
    queryPermission: async () => {
      if (options.throws) {
        throw new Error('broken handle')
      }
      return options.permission ?? 'granted'
    },
    requestPermission: async () => options.permission ?? 'granted',
    async *values() {
      yield { kind: 'file', name: '01.mp4' }
    },
  }
  return { key, handle: handle as unknown as FileSystemDirectoryHandle }
}

function deferredSource() {
  let resolve!: (f: File) => void
  const promise = new Promise<File>((r) => {
    resolve = r
  })
  return { source: { getFile: () => promise }, resolve }
}

function setup(saved: DirectoryHandleSetting[]) {
  const toast = { add: vi.fn() }
  const db = {
    getAllHandles: vi.fn(async () => saved),
    hasHandles: vi.fn(async () => saved.length > 0),
    saveHandle: vi.fn(async (h: { name: string }) =>
      fakeSetting(`new-${h.name}`)
    ),
    removeHandle: vi.fn(async () => undefined),
    removeAllHandles: vi.fn(async () => undefined),
  }
  TestBed.configureTestingModule({
    providers: [
      { provide: LocalHandleDbService, useValue: db },
      { provide: ToastService, useValue: toast },
      { provide: ConfirmService, useValue: { confirm: vi.fn() } },
      { provide: TrackingService, useValue: { track: vi.fn() } },
      {
        provide: PlatformService,
        useValue: { platform: { FIREFOX: false } },
      },
      {
        provide: MediaExtractorService,
        useValue: { extractSubtitles: vi.fn(async () => []) },
      },
    ],
  })
  return { service: TestBed.inject(LocalPlayerService), toast, db }
}

function labels(service: LocalPlayerService) {
  return service.$nodes().map((n) => n.label)
}

describe('LocalPlayerService folders', () => {
  beforeEach(() => {
    TestBed.resetTestingModule()
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: vi.fn(),
      configurable: true,
    })
  })

  it('keeps files from the file picker when a folder is added or removed', async () => {
    const { service } = setup([])
    service.addFiles({
      0: new File(['x'], 'picked.mp4'),
      length: 1,
      *[Symbol.iterator]() {
        yield new File(['x'], 'picked.mp4')
      },
    } as unknown as FileList)

    await service.addDirectory({ name: 'Anime' } as FileSystemDirectoryHandle)
    expect(labels(service)).toEqual(['picked.mp4', 'new-Anime'])

    await service.removeDirectory('new-Anime')
    expect(labels(service)).toEqual(['picked.mp4'])
  })

  it('restores later folders when one folder throws', async () => {
    const { service, toast } = setup([
      fakeSetting('bad', { throws: true }),
      fakeSetting('good'),
    ])

    await service.checkPersistence()

    expect(labels(service)).toEqual(['good'])
    expect(toast.add).not.toHaveBeenCalled()
  })

  it('tells the user about a folder without permission and keeps it saved', async () => {
    const { service, toast, db } = setup([
      fakeSetting('locked', { permission: 'denied' }),
      fakeSetting('open'),
    ])

    await service.checkPersistence()

    expect(labels(service)).toEqual(['open'])
    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error' })
    )
    expect(db.removeHandle).not.toHaveBeenCalled()
  })
})

afterEach(() => {
  Reflect.deleteProperty(window, 'showDirectoryPicker')
})

describe('LocalPlayerService loadNode', () => {
  beforeEach(() => {
    TestBed.resetTestingModule()
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
  })

  it('lets the latest load win and keeps loading until it finishes', async () => {
    const { service } = setup([])
    const slow = deferredSource()
    const fast = deferredSource()
    const slowNode: FileTreeNode = {
      key: 'slow',
      label: 'slow.mp4',
      data: { source: slow.source },
    }
    const fastNode: FileTreeNode = {
      key: 'fast',
      label: 'fast.mp4',
      data: { source: fast.source },
    }

    const first = service.loadNode(slowNode)
    const second = service.loadNode(fastNode)

    slow.resolve(new File(['a'], 'slow.mp4'))
    await first
    expect(service.$isLoading()).toBe(true)
    expect(service.$videoUrl()).toBeUndefined()

    fast.resolve(new File(['b'], 'fast.mp4'))
    await second
    expect(service.$isLoading()).toBe(false)
    expect(service.$selectedNode()).toBe(fastNode)
    expect(service.$videoUrl()).toBe('blob:x')
  })
})

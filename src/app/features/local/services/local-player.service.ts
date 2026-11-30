import { computed, Injectable, inject, signal } from '@angular/core'

import { PlatformService } from '../../../core/services/platform.service'
import { TrackingService } from '../../../core/tracking.service'
import type { SubtitleTrack } from '../../../core/video-player/video.service'
import { ConfirmService } from '../../../shared/ui/confirm'
import { ToastService } from '../../../shared/ui/toast'
import { serializeError } from '../../../shared/utils/serializeError'
import {
  FileTree,
  type FileTreeNode,
  type SubtitleFileInfo,
  type TreeNodeInfo,
} from '../util/file-tree'
import { supportsFilesystemApi } from '../util/supports-filesystem-api'
import {
  type DirectoryHandleSetting,
  LocalHandleDbService,
} from './local-handle-db.service'
import { MediaExtractorService } from './media-extractor.service'

type PermissionHandle = FileSystemDirectoryHandle & {
  queryPermission(options: { mode: 'read' }): Promise<PermissionState>
  requestPermission(options: { mode: 'read' }): Promise<PermissionState>
}

@Injectable({ providedIn: 'root' })
export class LocalPlayerService {
  private readonly localHandleDbService = inject(LocalHandleDbService)
  private readonly toastService = inject(ToastService)
  private readonly confirmService = inject(ConfirmService)
  private readonly trackingService = inject(TrackingService)
  private readonly platformService = inject(PlatformService)
  private readonly mediaExtractor = inject(MediaExtractorService)

  private objectUrlToRevoke: string | null = null
  private subtitleUrlsToRevoke: string[] = []
  private isInit = true
  private subtitleExtractionToken = 0
  private loadToken = 0

  private readonly fileTree = new FileTree([])

  private $treeVersion = signal(0)
  $nodes = computed(() => {
    this.$treeVersion()
    return this.fileTree.getNodes()
  })
  $hasNodes = computed(() => {
    const nodes = this.$nodes()
    return nodes.length > 0
  })

  $nodeInfo = signal<TreeNodeInfo | null>(null)
  $selectedNode = computed(() => {
    const nodeInfo = this.$nodeInfo()
    if (!nodeInfo) {
      return null
    }
    return nodeInfo.node
  })
  $hasSelection = computed(() => this.$nodeInfo() !== null)
  $videoUrl = signal<string | undefined>(undefined)
  $subtitleTracks = signal<SubtitleTrack[]>([])
  $isExtractingSubtitles = signal(false)
  $isLoading = signal(false)

  $showOverlay = computed(() => this.$isLoading() || !this.$hasSelection())

  async addDirectory(handle: FileSystemDirectoryHandle) {
    const setting = await this.localHandleDbService.saveHandle(handle)
    await this.restoreDirectories([setting])
    this.bumpTree()
  }

  async removeDirectory(key: string) {
    await this.localHandleDbService.removeHandle(key)
    this.fileTree.removeDirectory(key)
    this.bumpTree()
  }

  async addFiles(files: FileList) {
    this.fileTree.addFiles(files)
    this.bumpTree()
  }

  async removeAllDirectories() {
    await this.localHandleDbService.removeAllHandles()
    this.fileTree.removeAllDirectories()
    this.bumpTree()
  }

  expandAll() {
    this.fileTree.expandAll()
    this.bumpTree()
  }

  collapseAll() {
    this.fileTree.collapseAll()
    this.bumpTree()
  }

  async loadNode(node: FileTreeNode) {
    const token = ++this.loadToken
    const nodeInfo = this.fileTree.getInfo(node)
    this.$nodeInfo.set(nodeInfo)
    this.$isLoading.set(true)
    this.$subtitleTracks.set([])
    try {
      const source = node.data?.source
      if (!source) {
        return
      }
      const file = await source.getFile()
      if (this.loadToken !== token) {
        return
      }
      const url = await this.createUrl(file)
      this.$videoUrl.set(url)

      // Resolve external subtitle files in the same directory
      const externalTracks = await this.resolveSubtitleFiles(
        nodeInfo.subtitleFiles
      )
      if (this.loadToken !== token) {
        for (const track of externalTracks) {
          URL.revokeObjectURL(track.url)
        }
        return
      }
      this.$subtitleTracks.set(externalTracks)

      // Extract embedded subtitles in the background (non-blocking)
      void this.extractEmbeddedSubtitles(file, externalTracks)
    } catch (e) {
      if (this.loadToken !== token) {
        return
      }
      this.toastService.add({
        severity: 'error',
        summary: '读取文件失败',
        detail: serializeError(e),
        closable: true,
        life: 3000,
      })
      this.trackingService.track('errorLoadingLocalFile', e as object)
    } finally {
      if (this.loadToken === token) {
        this.$isLoading.set(false)
      }
    }
  }

  async onPrevious() {
    const info = this.$nodeInfo()
    if (!info) {
      return
    }
    const prev = info.prevNode
    if (!prev) {
      return
    }
    await this.loadNode(prev)
  }

  async onNext() {
    const info = this.$nodeInfo()
    if (!info) {
      return
    }
    const next = info.nextNode
    if (!next) {
      return
    }
    await this.loadNode(next)
  }

  private async restoreSavedDirectories(): Promise<boolean> {
    if (!supportsFilesystemApi()) {
      return false
    }
    const settings = await this.localHandleDbService.getAllHandles()
    return this.restoreDirectories(settings)
  }

  /** Returns true when the browser wants a user gesture before it will ask for permission. */
  private async restoreDirectories(
    settings: DirectoryHandleSetting[]
  ): Promise<boolean> {
    if (!supportsFilesystemApi()) {
      return false
    }
    let needsUserAction = false
    for (const setting of settings) {
      if (this.fileTree.hasDirectory(setting.key)) {
        continue
      }
      try {
        const granted = await this.ensurePermission(setting.handle)
        if (!granted) {
          this.toastService.add({
            severity: 'error',
            summary: `没有权限读取文件夹「${setting.handle.name}」`,
            detail: '文件夹已保留，请授权后重新打开',
            closable: true,
            life: 3000,
          })
          this.trackingService.track('localDirectoryPermissionDenied', {
            name: setting.handle.name,
          })
          continue
        }
      } catch {
        needsUserAction = true
        continue
      }
      try {
        await this.fileTree.addDirectory(setting)
      } catch (e) {
        this.toastService.add({
          severity: 'error',
          summary: `读取文件夹「${setting.handle.name}」失败`,
          detail: serializeError(e),
          closable: true,
          life: 3000,
        })
        this.trackingService.track('errorLoadingLocalDirectory', e as object)
      }
    }
    return needsUserAction
  }

  private async ensurePermission(
    handle: FileSystemDirectoryHandle
  ): Promise<boolean> {
    const options = { mode: 'read' } as const
    const permissionHandle = handle as PermissionHandle
    const current = await permissionHandle.queryPermission(options)
    if (current === 'granted') {
      return true
    }
    const status = await permissionHandle.requestPermission(options)
    return status === 'granted'
  }

  async checkPersistence(): Promise<void> {
    if (!this.isInit) {
      return
    }
    this.isInit = false
    const hasHandles = await this.localHandleDbService.hasHandles()
    if (hasHandles) {
      const needsUserAction = await this.restoreSavedDirectories()
      this.bumpTree()
      if (needsUserAction) {
        void this.promptRestoration()
      }
    }
  }

  private async promptRestoration(): Promise<void> {
    const handleSettingsList = await this.localHandleDbService.getAllHandles()

    this.confirmService.confirm({
      header: '是否恢复上次打开的文件夹？',
      message: handleSettingsList.map((s) => s.handle.name).join(', '),
      acceptButtonProps: {
        label: '恢复',
        severity: 'primary',
      },
      rejectButtonProps: {
        label: '清空',
        severity: 'secondary',
      },
      accept: () => {
        void this.restoreSavedDirectories().then(() => this.bumpTree())
      },
      reject: () => {
        void this.removeAllDirectories()
      },
    })
  }

  async extractEmbeddedSubtitles(
    file: File,
    existingTracks: SubtitleTrack[]
  ): Promise<void> {
    const token = ++this.subtitleExtractionToken
    this.$isExtractingSubtitles.set(true)
    try {
      const embeddedTracks = await this.mediaExtractor.extractSubtitles(file)
      if (this.subtitleExtractionToken !== token) {
        // A newer extraction was started; discard these results
        for (const track of embeddedTracks) {
          URL.revokeObjectURL(track.url)
        }
        return
      }
      if (embeddedTracks.length > 0) {
        for (const track of embeddedTracks) {
          this.subtitleUrlsToRevoke.push(track.url)
        }
        const merged = [...existingTracks, ...embeddedTracks]
        this.$subtitleTracks.set(merged)
      }
    } catch (e) {
      if (this.subtitleExtractionToken === token) {
        this.toastService.add({
          severity: 'error',
          summary: '提取内嵌字幕失败',
          detail: serializeError(e),
          closable: true,
          life: 3000,
        })
      }
    } finally {
      if (this.subtitleExtractionToken === token) {
        this.$isExtractingSubtitles.set(false)
      }
    }
  }

  private async resolveSubtitleFiles(
    subtitleFiles: SubtitleFileInfo[]
  ): Promise<SubtitleTrack[]> {
    const tracks: SubtitleTrack[] = []
    for (const sub of subtitleFiles) {
      try {
        const file = await sub.source.getFile()
        const url = URL.createObjectURL(file)
        this.subtitleUrlsToRevoke.push(url)
        tracks.push({
          name: sub.name,
          url,
          type: (sub.ext === 'ssa' ? 'ass' : sub.ext) as SubtitleTrack['type'],
          source: 'external',
        })
      } catch {
        // Skip subtitle files that can't be read
      }
    }
    return tracks
  }

  private revokeSubtitleUrls(): void {
    for (const url of this.subtitleUrlsToRevoke) {
      URL.revokeObjectURL(url)
    }
    this.subtitleUrlsToRevoke = []
  }

  private async createUrl(file: File): Promise<string> {
    if (this.objectUrlToRevoke) {
      URL.revokeObjectURL(this.objectUrlToRevoke)
    }
    this.revokeSubtitleUrls()
    if (
      file.type.indexOf('matroska') !== -1 &&
      this.platformService.platform.FIREFOX
    ) {
      this.toastService.add({
        severity: 'error',
        summary: '播放MKV文件请使用Chrome',
        closable: true,
        life: 3000,
      })
    }
    const url = URL.createObjectURL(file)
    this.trackingService.track('createUrl')
    this.objectUrlToRevoke = url
    return url
  }

  private bumpTree(): void {
    this.$treeVersion.update((v) => v + 1)
  }
}

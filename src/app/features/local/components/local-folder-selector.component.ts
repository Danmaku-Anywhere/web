import { CommonModule } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  inject,
  viewChild,
} from '@angular/core'

import { PlatformService } from '../../../core/services/platform.service'
import { TrackingService } from '../../../core/tracking.service'
import { Button } from '../../../shared/ui/button'
import { Card } from '../../../shared/ui/card'
import { Icon } from '../../../shared/ui/icon'
import { Menu, MenuTrigger } from '../../../shared/ui/menu'
import { ToastService } from '../../../shared/ui/toast'
import { serializeError } from '../../../shared/utils/serializeError'
import { DuplicateHandleException } from '../duplicate-handle.exception'
import { LocalPlayerService } from '../services/local-player.service'
import type { FileTreeNode } from '../util/file-tree'
import { supportsFilesystemApi } from '../util/supports-filesystem-api'
import { FileTreeView } from './file-tree-view.component'

@Component({
  selector: 'da-local-folder-selector',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, Card, Button, FileTreeView, Menu, MenuTrigger, Icon],
  template: `
    <da-card>
      <div
        class="h-[500px] xl:w-[24rem] flex flex-col"
        (dragover)="onDragOver($event)"
        (drop)="onDrop($event)"
      >
        <div class="mb-4 flex items-center justify-between">
          <div class="flex items-center gap-3">
            <h3 class="font-bold whitespace-nowrap">文件列表</h3>
            @if ($hasNodes()) {
              <div>
                <button
                  daButton
                  (click)="expandAll()"
                  rounded
                  size="small"
                  variant="text"
                  severity="secondary"
                  icon="keyboard_arrow_down"
                  aria-label="全部展开"
                ></button>
                <button
                  daButton
                  (click)="collapseAll()"
                  rounded
                  size="small"
                  variant="text"
                  severity="secondary"
                  icon="keyboard_arrow_up"
                  aria-label="全部折叠"
                ></button>
              </div>
            }
          </div>
          <div>
            <div class="inline-flex">
              @if (supportsFsApi && !isMobileEdge) {
                <button
                  daButton
                  label="添加文件夹"
                  size="small"
                  severity="secondary"
                  icon="folder"
                  class="rounded-e-none border-e-0"
                  (click)="onPickFilesystemDir()"
                ></button>
              } @else {
                <button
                  daButton
                  label="添加文件夹"
                  size="small"
                  severity="secondary"
                  icon="draft"
                  class="rounded-e-none border-e-0"
                  (click)="onPickDir()"
                ></button>
              }
              <button
                daButton
                size="small"
                severity="secondary"
                class="rounded-s-none"
                aria-label="更多添加方式"
                [daMenuTrigger]="addMenu"
              >
                <svg daIcon="chevron-down"></svg>
              </button>
            </div>
            <da-menu #addMenu [items]="items" />
          </div>
        </div>
        @let nodes = $nodes();
        @if (nodes.length === 0) {
          <div class="text-center">没有找到可播放的视频文件</div>
        } @else {
          <da-file-tree-view
            class="flex-1 overflow-y-auto"
            [nodes]="$nodes()"
            [selection]="$selectedNode()"
            (nodeSelect)="onNodeSelect($event)"
            (removeDirectory)="onRemoveNode($event)"
          />
        }
        <input
          #dirInput
          type="file"
          webkitdirectory
          directory
          class="hidden"
          (change)="onFileInput($event)"
        />
        <input
          #fileInput
          type="file"
          multiple
          accept="video/mp4,video/x-m4v,video/*,.mkv"
          class="hidden"
          (change)="onFileInput($event)"
        />
      </div>
    </da-card>
  `,
})
export class LocalFolderSelectorComponent {
  private readonly localPlayerService = inject(LocalPlayerService)
  private readonly toastService = inject(ToastService)
  private readonly trackingService = inject(TrackingService)
  private readonly platformService = inject(PlatformService)

  protected readonly supportsFsApi = supportsFilesystemApi()
  readonly isMobileEdge = this.platformService.platform.EDGE

  private $dirInputRef =
    viewChild.required<ElementRef<HTMLInputElement>>('dirInput')
  private $fileInputRef =
    viewChild.required<ElementRef<HTMLInputElement>>('fileInput')

  protected $nodes = this.localPlayerService.$nodes
  protected $hasNodes = this.localPlayerService.$hasNodes
  protected $selectedNode = this.localPlayerService.$selectedNode

  readonly items = this.supportsFsApi
    ? [
        {
          label: '添加文件夹（备选）',
          command: () => {
            this.onPickDir()
          },
        },
        {
          label: '添加文件',
          command: () => {
            this.onPickFile()
          },
        },
      ]
    : [
        {
          label: '添加文件',
          command: () => {
            this.onPickFile()
          },
        },
      ]

  async onPickFilesystemDir() {
    try {
      const dir = await window.showDirectoryPicker()
      await this.localPlayerService.addDirectory(dir)
    } catch (e) {
      if (e instanceof DuplicateHandleException) {
        this.toastService.add({
          severity: 'error',
          summary: '已经添加过这个文件夹了',
          closable: true,
          life: 3000,
        })
      } else if (e instanceof DOMException && e.name === 'AbortError') {
        return
      } else {
        this.trackingService.track('pickDirError', e as object)
        this.toastService.add({
          severity: 'error',
          summary: '添加文件夹失败',
          detail: serializeError(e),
          closable: true,
          life: 3000,
        })
      }
    }
  }

  onPickDir() {
    this.$dirInputRef().nativeElement.click()
  }

  onPickFile() {
    this.$fileInputRef().nativeElement.click()
  }

  onFileInput(event: Event) {
    const input = event.target as HTMLInputElement
    const files = input.files
    if (!files || files.length === 0) {
      return
    }
    void this.localPlayerService.addFiles(files)
    input.value = ''
  }

  onNodeSelect(node: FileTreeNode) {
    void this.localPlayerService.loadNode(node)
  }

  onDragOver(event: DragEvent) {
    event.preventDefault()
  }

  onRemoveNode(node: FileTreeNode) {
    if (node.data?.key === undefined) {
      this.toastService.add({
        severity: 'error',
        summary: '移除失败',
        detail: '请刷新页面',
        closable: true,
        life: 3000,
      })
      return
    }
    void this.localPlayerService.removeDirectory(node.data.key)
  }

  onDrop(event: DragEvent) {
    event.preventDefault()
    if (event.dataTransfer) {
      const files = event.dataTransfer.files
      if (files && files.length > 0) {
        this.localPlayerService.addFiles(files)
      }
    }
  }

  expandAll() {
    this.localPlayerService.expandAll()
  }

  collapseAll() {
    this.localPlayerService.collapseAll()
  }
}

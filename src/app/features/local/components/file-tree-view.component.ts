import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  Injector,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChildren,
} from '@angular/core'

import { MaterialIcon } from '../../../shared/components/material-icon'
import { Button } from '../../../shared/ui/button'
import { Icon } from '../../../shared/ui/icon'
import { InputField } from '../../../shared/ui/input-field'
import { Tooltip } from '../../../shared/ui/tooltip'
import type { FileTreeNode } from '../util/file-tree'

interface Row {
  node: FileTreeNode
  key: string
  level: number
  parentKey: string | null
  hasChildren: boolean
  expanded: boolean
  setSize: number
  posInSet: number
}

function keyOf(node: FileTreeNode) {
  return node.key ?? node.label ?? ''
}

function matches(node: FileTreeNode, term: string) {
  return (node.label ?? '').toLowerCase().includes(term)
}

function hasMatch(node: FileTreeNode, term: string): boolean {
  return (node.children ?? []).some((child) => {
    return matches(child, term) || hasMatch(child, term)
  })
}

@Component({
  selector: 'da-file-tree-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Button, Icon, InputField, MaterialIcon, Tooltip],
  template: `
    <div class="da-tree-filter">
      <input
        daInput
        type="search"
        autocomplete="off"
        placeholder="过滤"
        aria-label="过滤文件"
        class="da-tree-filter-input"
        [value]="$filter()"
        (input)="onFilterInput($event)"
      />
      <svg daIcon="search" class="da-tree-filter-icon"></svg>
    </div>
    <ul role="tree" class="da-tree-rows" aria-label="文件">
      @for (row of $rows(); track row.key) {
        <li
          role="treeitem"
          class="da-tree-row"
          [attr.data-key]="row.key"
          [attr.aria-label]="row.node.label"
          [attr.aria-level]="row.level"
          [attr.aria-setsize]="row.setSize"
          [attr.aria-posinset]="row.posInSet"
          [attr.aria-selected]="isSelected(row)"
          [attr.aria-expanded]="row.hasChildren ? row.expanded : null"
          [attr.tabindex]="row.key === $tabStop() ? 0 : -1"
          [style.padding-inline-start.rem]="row.level - 1"
          (focus)="$focused.set(row.key); tooltipIn($event)?.schedule()"
          (blur)="tooltipIn($event)?.hide()"
          (keydown)="onKeydown($event, row)"
        >
          <div
            class="da-tree-node"
            [class.da-tree-node-selectable]="row.node.selectable !== false"
            [class.da-tree-node-selected]="isSelected(row)"
            (click)="choose(row)"
          >
            <button
              type="button"
              tabindex="-1"
              class="da-tree-toggle"
              [class.invisible]="!row.hasChildren"
              (click)="toggle(row, $event)"
            >
              <svg
                [daIcon]="row.expanded ? 'chevron-down' : 'chevron-right'"
              ></svg>
            </button>
            @if (row.node.icon) {
              <da-mat-icon class="da-tree-node-icon" [icon]="row.node.icon" />
            }
            <span class="da-tree-node-label">
              @switch (row.node.type) {
                @case ('removableDirectory') {
                  <div class="flex justify-between items-center">
                    <span
                      [daTooltip]="row.node.label ?? ''"
                      tooltipDelay="1000"
                      >{{ row.node.label }}</span
                    >
                    <button
                      daButton
                      variant="text"
                      size="small"
                      severity="secondary"
                      icon="delete"
                      [attr.aria-label]="'移除 ' + row.node.label"
                      (click)="removeDirectory.emit(row.node)"
                    ></button>
                  </div>
                }
                @case ('directory') {
                  <span
                    [daTooltip]="row.node.label ?? ''"
                    tooltipDelay="1000"
                    >{{ row.node.label }}</span
                  >
                }
                @case ('file') {
                  <span [daTooltip]="row.node.label ?? ''">{{
                    row.node.label
                  }}</span>
                }
                @default {
                  {{ row.node.label }}
                }
              }
            </span>
          </div>
        </li>
      }
    </ul>
  `,
  styles: `
    :host {
      display: block;
      position: relative;
      padding: 1rem;
      background: var(--color-content);
      color: var(--color-foreground);
    }

    .da-tree-filter {
      position: relative;
    }

    .da-tree-filter-input {
      display: block;
      width: 100%;
      padding-inline-end: 2.5rem;
    }

    .da-tree-filter-icon {
      position: absolute;
      top: 50%;
      inset-inline-end: 0.75rem;
      width: 1rem;
      height: 1rem;
      margin-top: -0.5rem;
      color: var(--color-field-icon);
      pointer-events: none;
    }

    .da-tree-rows {
      display: flex;
      flex-direction: column;
      gap: 2px;
      margin: 0;
      padding: 2px 0 0;
      list-style: none;
    }

    .da-tree-row {
      outline: 0 none;
    }

    .da-tree-node {
      display: flex;
      align-items: center;
      gap: 0.25rem;
      padding: 0.25rem 0.5rem;
      border-radius: 6px;
      outline-color: transparent;
      color: var(--color-foreground);
      transition:
        background 0.2s,
        color 0.2s,
        outline-color 0.2s;
    }

    .da-tree-row:focus-visible > .da-tree-node {
      outline: 1px solid var(--color-primary);
      outline-offset: -1px;
    }

    .da-tree-node-selectable {
      cursor: pointer;
      user-select: none;
    }

    .da-tree-node-selectable:not(.da-tree-node-selected):hover {
      background: var(--color-content-hover);
    }

    .da-tree-node-selected {
      background: var(--color-highlight);
      color: var(--color-highlight-foreground);
    }

    .da-tree-toggle {
      display: inline-flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: 1.75rem;
      height: 1.75rem;
      padding: 0;
      border: 0 none;
      border-radius: 50%;
      outline-color: transparent;
      background: transparent;
      color: var(--color-muted-foreground);
      cursor: pointer;
      transition:
        background 0.2s,
        color 0.2s;
    }

    .da-tree-toggle .da-icon {
      width: 1rem;
      height: 1rem;
    }

    .da-tree-toggle:hover {
      background: var(--color-content-hover);
      color: var(--color-secondary-contrast);
    }

    .da-tree-node-selected .da-tree-toggle {
      color: inherit;
    }

    .da-tree-node-selected .da-tree-toggle:hover {
      background: var(--color-content);
      color: var(--color-primary);
    }

    .da-tree-node-icon {
      scale: 1.2;
      color: var(--color-muted-foreground);
      transition: color 0.2s;
    }

    .da-tree-node-selectable:not(.da-tree-node-selected):hover
      .da-tree-node-icon {
      color: var(--color-secondary-contrast);
    }

    .da-tree-node-selected .da-tree-node-icon {
      color: var(--color-highlight-foreground);
    }

    .da-tree-node-label {
      flex-grow: 1;
      margin-left: 4px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  `,
})
export class FileTreeView {
  private readonly host: HTMLElement = inject(ElementRef).nativeElement
  private readonly injector = inject(Injector)

  nodes = input.required<FileTreeNode[]>()
  selection = input<FileTreeNode | null>(null)

  nodeSelect = output<FileTreeNode>()
  removeDirectory = output<FileTreeNode>()

  protected readonly $filter = signal('')
  protected readonly $focused = signal<string | null>(null)
  private readonly $version = signal(0)
  private readonly $tooltips = viewChildren(Tooltip)
  private readonly $filterExpanded = linkedSignal(() => {
    this.$filter()
    return new Map<string, boolean>()
  })

  protected readonly $rows = computed(() => {
    this.$version()
    const term = this.$filter().trim().toLowerCase()
    const overrides = this.$filterExpanded()
    const rows: Row[] = []
    const visit = (
      nodes: FileTreeNode[],
      level: number,
      parentKey: string | null,
      showAll: boolean
    ) => {
      const visible = nodes.filter((node) => {
        return showAll || matches(node, term) || hasMatch(node, term)
      })
      visible.forEach((node, index) => {
        const key = keyOf(node)
        const children = node.children ?? []
        const matched = showAll || matches(node, term)
        const expanded = term
          ? (overrides.get(key) ?? (node.expanded || !matched))
          : !!node.expanded
        rows.push({
          node,
          key,
          level,
          parentKey,
          hasChildren: !node.leaf && children.length > 0,
          expanded,
          setSize: visible.length,
          posInSet: index + 1,
        })
        if (expanded) {
          visit(children, level + 1, key, matched)
        }
      })
    }
    visit(this.nodes(), 1, null, term === '')
    return rows
  })

  protected readonly $tabStop = computed(() => {
    const rows = this.$rows()
    const focused = this.$focused()
    if (focused && rows.some((row) => row.key === focused)) {
      return focused
    }
    const selected = rows.find((row) => this.isSelected(row))
    return selected?.key ?? rows[0]?.key ?? null
  })

  protected isSelected(row: Row) {
    const selection = this.selection()
    return !!selection && keyOf(selection) === row.key
  }

  protected onFilterInput(event: Event) {
    this.$filter.set((event.target as HTMLInputElement).value)
  }

  protected choose(row: Row) {
    if (row.node.selectable === false || this.isSelected(row)) {
      return
    }
    this.nodeSelect.emit(row.node)
  }

  protected toggle(row: Row, event?: Event) {
    event?.stopPropagation()
    if (!row.hasChildren) {
      return
    }
    if (this.$filter().trim()) {
      this.$filterExpanded.update((map) => {
        return new Map(map).set(row.key, !row.expanded)
      })
      return
    }
    row.node.expanded = !row.expanded
    this.$version.update((v) => v + 1)
  }

  protected onKeydown(event: KeyboardEvent, row: Row) {
    if (event.target !== event.currentTarget) {
      return
    }
    const rows = this.$rows()
    const index = rows.indexOf(row)
    switch (event.key) {
      case 'ArrowDown':
        this.focusRow(rows[index + 1])
        break
      case 'ArrowUp':
        this.focusRow(rows[index - 1])
        break
      case 'ArrowRight':
        if (row.hasChildren) {
          if (!row.expanded) {
            this.toggle(row)
          }
          const expanded = this.$rows()
          this.focusRow(
            expanded[expanded.findIndex((r) => r.key === row.key) + 1]
          )
        }
        break
      case 'ArrowLeft':
        if (row.expanded) {
          this.toggle(row)
        } else {
          this.focusRow(rows.find((r) => r.key === row.parentKey))
        }
        break
      case 'Home':
        this.focusRow(rows[0])
        break
      case 'End':
        this.focusRow(rows[rows.length - 1])
        break
      case 'Enter':
      case ' ':
        this.choose(row)
        break
      default:
        return
    }
    event.preventDefault()
  }

  protected tooltipIn(event: FocusEvent) {
    const item = event.currentTarget as HTMLElement
    return this.$tooltips().find((tooltip) => item.contains(tooltip.host))
  }

  private focusRow(row: Row | undefined) {
    if (!row) {
      return
    }
    this.$focused.set(row.key)
    afterNextRender(
      () => {
        this.host
          .querySelector<HTMLElement>(`[data-key="${CSS.escape(row.key)}"]`)
          ?.focus()
      },
      { injector: this.injector }
    )
  }
}

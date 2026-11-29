import {
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChildren,
  ElementRef,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core'

import { Icon } from './icon'

let nextId = 0

@Component({
  selector: 'da-tab',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<ng-content />',
  host: {
    role: 'tab',
    class: 'da-tab',
    '[class.da-tab-active]': '$active()',
    '[id]': 'tabs.tabId(value())',
    '[attr.aria-controls]': 'tabs.panelId(value())',
    '[attr.aria-selected]': '$active()',
    '[attr.tabindex]': '$tabStop() ? 0 : -1',
    '(click)': 'tabs.select(value(), element)',
  },
})
export class Tab {
  protected readonly tabs = inject(Tabs)
  readonly element: HTMLElement = inject(ElementRef).nativeElement

  value = input.required<unknown>()

  protected readonly $active = computed(() => {
    return this.tabs.value() === this.value()
  })
  protected readonly $tabStop = computed(() => {
    return this.$active() || this.tabs.$fallbackTabStop() === this
  })
}

@Component({
  selector: 'da-tab-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<ng-content />',
  host: {
    role: 'tabpanel',
    class: 'da-tab-panel',
    '[id]': 'tabs.panelId(value())',
    '[attr.aria-labelledby]': 'tabs.tabId(value())',
    '[hidden]': 'tabs.value() !== value()',
  },
})
export class TabPanel {
  protected readonly tabs = inject(Tabs)

  value = input.required<unknown>()
}

@Component({
  selector: 'da-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  template: `
    <div class="da-tablist">
      @if (scrollable() && $canScrollBack()) {
        <button
          type="button"
          class="da-tablist-nav da-tablist-prev"
          aria-label="Previous"
          (click)="page(-1)"
        >
          <svg daIcon="chevron-left"></svg>
        </button>
      }
      <div #viewport class="da-tablist-viewport" (scroll)="measure()">
        <div
          role="tablist"
          class="da-tablist-tabs"
          (keydown)="onKeydown($event)"
        >
          <ng-content select="da-tab" />
          <span
            role="presentation"
            class="da-tablist-active-bar"
            [style.left.px]="$bar().left"
            [style.width.px]="$bar().width"
          ></span>
        </div>
      </div>
      @if (scrollable() && $canScrollForward()) {
        <button
          type="button"
          class="da-tablist-nav da-tablist-next"
          aria-label="Next"
          (click)="page(1)"
        >
          <svg daIcon="chevron-right"></svg>
        </button>
      }
    </div>
    <div class="da-tabpanels" role="presentation">
      <ng-content />
    </div>
  `,
  host: {
    class: 'da-tabs',
  },
})
export class Tabs {
  value = model<unknown>()
  scrollable = input(false, { transform: booleanAttribute })

  private readonly id = `da-tabs-${nextId++}`
  private readonly $tabs = contentChildren(Tab)
  // Each tab reads this from its own host bindings, which can run before
  // later tabs in the same @for have their value bound. Deciding whether any
  // tab matches has to wait until after render.
  private readonly $hasActiveTab = signal(true)
  readonly $fallbackTabStop = computed((): Tab | undefined => {
    return this.$hasActiveTab() ? undefined : this.$tabs()[0]
  })
  private readonly $viewport =
    viewChild.required<ElementRef<HTMLElement>>('viewport')

  protected readonly $bar = signal({ left: 0, width: 0 })
  protected readonly $canScrollBack = signal(false)
  protected readonly $canScrollForward = signal(false)

  constructor() {
    afterRenderEffect(() => {
      const value = this.value()
      this.$hasActiveTab.set(this.$tabs().some((tab) => tab.value() === value))
    })
    afterRenderEffect(() => {
      this.value()
      this.$tabs()
      this.measure()
    })
    afterRenderEffect((onCleanup) => {
      const observer = new ResizeObserver(() => this.measure())
      const viewport = this.$viewport().nativeElement
      observer.observe(viewport)
      if (viewport.firstElementChild) {
        observer.observe(viewport.firstElementChild)
      }
      onCleanup(() => observer.disconnect())
    })
  }

  tabId(value: unknown) {
    return `${this.id}-tab-${this.indexOf(value)}`
  }

  panelId(value: unknown) {
    return `${this.id}-panel-${this.indexOf(value)}`
  }

  select(value: unknown, element: HTMLElement) {
    this.value.set(value)
    element.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }

  protected page(direction: 1 | -1) {
    const viewport = this.$viewport().nativeElement
    const step = viewport.offsetWidth - 40
    const end = viewport.scrollWidth - viewport.offsetWidth
    viewport.scrollLeft = Math.min(
      end,
      Math.max(0, viewport.scrollLeft + direction * step)
    )
  }

  protected measure() {
    const viewport = this.$viewport().nativeElement
    const active = this.$tabs().find((tab) => tab.value() === this.value())
    this.$bar.set({
      left: active?.element.offsetLeft ?? 0,
      width: active?.element.offsetWidth ?? 0,
    })
    const scrollLeft = Math.round(viewport.scrollLeft)
    this.$canScrollBack.set(scrollLeft > 0)
    this.$canScrollForward.set(
      scrollLeft < viewport.scrollWidth - viewport.offsetWidth
    )
  }

  protected onKeydown(event: KeyboardEvent) {
    const tabs = this.$tabs()
    const current = tabs.findIndex((tab) => {
      return tab.element === event.target
    })
    if (current < 0) {
      return
    }
    switch (event.key) {
      case 'ArrowRight':
        this.focusTab((current + 1) % tabs.length)
        break
      case 'ArrowLeft':
        this.focusTab((current - 1 + tabs.length) % tabs.length)
        break
      case 'Home':
        this.focusTab(0)
        break
      case 'End':
        this.focusTab(tabs.length - 1)
        break
      case 'Enter':
      case ' ':
        this.select(tabs[current].value(), tabs[current].element)
        break
      default:
        return
    }
    event.preventDefault()
  }

  private focusTab(index: number) {
    const element = this.$tabs()[index].element
    element.focus()
    element.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }

  private indexOf(value: unknown) {
    return this.$tabs().findIndex((tab) => tab.value() === value)
  }
}

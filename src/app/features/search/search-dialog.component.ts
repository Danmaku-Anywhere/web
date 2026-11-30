import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  effect,
  HostListener,
  inject,
  viewChild,
} from '@angular/core'
import { FormsModule } from '@angular/forms'

import { MaterialIcon } from '../../shared/components/material-icon'
import { Button } from '../../shared/ui/button'
import { Dialog } from '../../shared/ui/dialog'
import { InputField } from '../../shared/ui/input-field'
import { BangumiSearchFilterComponent } from './bangumi/bangumi-search-filter.component'
import { SearchResultListBangumiComponent } from './bangumi/search-result-list-bangumi.component'
import { SearchHistoryComponent } from './history/search-history.component'
import type { SearchProvider } from './search-model.type'
import { SearchService } from './search.service'

@Component({
  selector: 'da-search-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    Dialog,
    FormsModule,
    InputField,
    MaterialIcon,
    Button,
    SearchResultListBangumiComponent,
    SearchHistoryComponent,
    BangumiSearchFilterComponent,
  ],
  template: `
    <da-dialog
      [visible]="$visible()"
      (visibleChange)="onVisibleChange($event)"
      (hidden)="close()"
      (shown)="focusInput()"
      panelClass="size-9/10 md:self-start md:mt-[180px] md:w-[800px] md:h-[600px]"
      dismissableMask
      headless
      [closeOnEscape]="false"
      ariaLabel="搜索"
    >
      <div class="flex flex-col p-6 pb-0 overflow-hidden">
        <form (submit)="onSubmit($event)" class="flex flex-col">
          <div class="flex items-center gap-2">
            <div class="relative block flex-1">
              <da-mat-icon
                icon="search"
                styleClass="text-base/none"
                aria-hidden="true"
                class="absolute top-1/2 -mt-2 start-3 z-1 leading-none text-field-icon scale-135"
              />
              <input
                #input
                daInput
                type="text"
                name="term"
                placeholder="输入搜索关键词"
                aria-label="搜索关键词"
                class="w-full ps-10"
                [class.pe-10]="$term().length > 0 || $hasModel()"
                [ngModel]="$term()"
                (ngModelChange)="handleTermChange($event)"
                [ngModelOptions]="{ standalone: true }"
              />
              @if ($term().length > 0 || $hasModel()) {
                <button
                  daButton
                  icon="close"
                  variant="text"
                  severity="secondary"
                  rounded
                  size="small"
                  aria-label="清除搜索词"
                  (click)="clearTerm()"
                  class="absolute right-1 top-1/2 -translate-y-1/2"
                ></button>
              }
            </div>
            <button
              daButton
              type="submit"
              aria-label="搜索"
              [disabled]="!$canSubmit()"
            >
              <da-mat-icon icon="send" />
            </button>
          </div>
        </form>
        <div class="border-b border-surface-700 overflow-hidden flex-shrink-0">
          <button
            daButton
            variant="text"
            [severity]="$provider() === 'bangumi' ? 'primary' : 'secondary'"
            (click)="setProvider('bangumi')"
          >
            Bangumi
          </button>
          <button
            daButton
            variant="text"
            [severity]="$provider() === 'kazumi' ? 'primary' : 'secondary'"
            (click)="setProvider('kazumi')"
          >
            Kazumi
          </button>
        </div>
        @if ($provider() === 'bangumi') {
          <div class="m-2">
            <da-bangumi-subject-filter-input />
          </div>
        }
        <div class="overflow-hidden">
          @if ($hasModel()) {
            @if ($provider() === 'bangumi') {
              <da-search-result-bangumi />
            } @else {}
          } @else {
            <da-search-history />
          }
        </div>
      </div>
    </da-dialog>
  `,
})
export class SearchDialogComponent {
  private readonly searchService = inject(SearchService)

  $input = viewChild<ElementRef<HTMLInputElement>>('input')

  $visible = this.searchService.$visible
  $draft = this.searchService.$draft
  $hasModel = this.searchService.$hasModel

  $provider = computed(() => this.$draft().provider)
  $term = computed(() => this.$draft().term)

  $canSubmit = computed(() => {
    const provider = this.$provider()
    if (provider === 'bangumi') {
      return true
    }
    return this.$term().trim() !== ''
  })

  constructor() {
    effect(() => {
      this.$term()
      this.focusInput()
    })
  }

  close() {
    this.searchService.close()
  }

  focusInput() {
    this.$input()?.nativeElement.focus()
  }

  clearTerm() {
    this.searchService.clear()
    this.searchService.setTerm('')
  }

  handleTermChange(term: string) {
    this.searchService.setTerm(term)
  }

  onVisibleChange(visible: boolean) {
    if (!visible) {
      this.searchService.close()
    }
  }

  setProvider(provider: SearchProvider) {
    this.searchService.setProvider(provider)
  }

  async onSubmit(event: Event) {
    event.preventDefault()
    await this.searchService.search()
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent) {
    if (!this.$visible()) {
      return
    }
    if (event.key === 'Escape') {
      if (this.$term().length > 0 || this.$hasModel()) {
        this.clearTerm()
      } else {
        this.close()
      }
    }
  }
}

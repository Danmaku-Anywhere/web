import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core'

import { Button } from '../../../shared/ui/button'
import { Mascot } from '../../../shared/ui/mascot'
import { SettingsService } from '../../settings/settings.service'
import { SourceFinder, type SourcePick } from '../services/source-finder'
import { decodeEntities } from '../utils/title-match'

// Injects the SourceFinder that its parent SourcePanel provides.
@Component({
  selector: 'da-source-results',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Button, Mascot],
  host: { class: 'flex flex-col gap-4' },
  template: `
    <div class="flex min-h-11 items-center gap-2">
      <h2 class="flex-1 text-lg font-bold">选择片源</h2>
      @if (chosen()) {
        <button
          daButton
          variant="text"
          label="返回选集"
          (click)="back.emit()"
        ></button>
      }
    </div>

    @if (finder.$isSearching()) {
      <div class="flex items-center gap-3">
        <da-mascot pose="binoculars" [size]="64" />
        <div class="flex flex-1 flex-col gap-2">
          <span class="text-sm text-muted-foreground">
            正在找 · 已搜 {{ finder.$searchedCount() }} /
            {{ finder.$policies().length }}
          </span>
          <div class="h-1 rounded-full bg-surface-100 dark:bg-surface-800">
            <div
              class="h-1 rounded-full bg-primary transition-[width]"
              [style.width.%]="$progress()"
            ></div>
          </div>
        </div>
      </div>
    }

    @if (finder.$isDone() && finder.$found().length === 0) {
      <div
        class="flex items-center gap-4 rounded-lg bg-surface-100 p-4 dark:bg-surface-800"
      >
        <da-mascot pose="lookout" [size]="96" />
        <div class="flex flex-col gap-1">
          <span class="font-bold">{{ $nothingTitle() }}</span>
          <span class="text-sm text-muted-foreground">
            换日文原名或别名试试？实在不行再去多装几个片源。
          </span>
        </div>
      </div>
    }

    @if (titles().length > 1) {
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-sm text-muted-foreground">换个名字搜</span>
        @for (title of titles(); track title) {
          <button
            type="button"
            class="min-h-9 rounded-full border px-3 text-sm transition-colors"
            [class]="
              title === finder.$keyword()
                ? 'border-primary bg-primary-tag text-primary-tag-foreground'
                : 'border-content-border hover:border-primary'
            "
            [attr.aria-pressed]="title === finder.$keyword()"
            (click)="searchWith(title)"
          >
            {{ title }}
          </button>
        }
      </div>
    }

    <div class="flex flex-col gap-4">
      @for (source of finder.$found(); track source.policy.name) {
        <div class="flex flex-col gap-1.5">
          <div class="flex items-center gap-2">
            <span class="font-bold">{{ source.policy.name }}</span>
            @if (source.policy.name === chosen()?.policy?.name) {
              <span class="text-xs text-primary">正在用</span>
            }
          </div>
          @for (item of source.items; track item.url) {
            @let isChosen =
              source.policy.name === chosen()?.policy?.name &&
              item.url === chosen()?.item?.url;
            <button
              type="button"
              class="min-h-11 rounded-lg border px-3 py-1.5 text-left font-semibold transition-colors"
              [class]="
                isChosen
                  ? 'border-primary bg-primary-tag text-primary-tag-foreground'
                  : 'border-content-border hover:border-primary'
              "
              [attr.aria-pressed]="isChosen"
              (click)="choose.emit({ policy: source.policy, item })"
            >
              {{ decode(item.name) }}
            </button>
          }
        </div>
      }
    </div>

    <div
      class="flex flex-wrap items-center gap-x-4 border-t border-content-border pt-2"
    >
      @if (finder.$failed().length) {
        <span class="flex-1 text-sm text-muted-foreground">
          {{ finder.$failed().length }} 个搜索失败
        </span>
        <button
          daButton
          variant="text"
          label="重试"
          (click)="finder.retryFailed()"
        ></button>
      }
      @if (!finder.$searchAll() && finder.$isDone() && $unsearched() > 0) {
        <button
          daButton
          variant="text"
          [label]="'再搜剩下 ' + $unsearched() + ' 个片源'"
          (click)="finder.searchAll()"
        ></button>
      }
      <button
        daButton
        variant="text"
        severity="secondary"
        label="管理片源"
        (click)="settingsService.show('kazumi-manage')"
      ></button>
    </div>
  `,
})
export class SourceResults {
  titles = input.required<string[]>()
  chosen = input<SourcePick | null>(null)

  choose = output<SourcePick>()
  back = output<void>()

  protected readonly finder = inject(SourceFinder)
  protected readonly settingsService = inject(SettingsService)

  protected readonly $progress = computed(() => {
    const total = this.finder.$policies().length
    return total ? (this.finder.$searchedCount() / total) * 100 : 0
  })

  protected readonly $unsearched = computed(
    () =>
      this.finder.$sources().filter((source) => source.status === 'queued')
        .length
  )

  protected readonly $nothingTitle = computed(() =>
    this.finder.$searchAll() || this.$unsearched() === 0
      ? `${this.finder.$policies().length} 个片源翻遍了，都没找到`
      : '排在前面的片源都没找到'
  )

  protected searchWith(title: string) {
    this.finder.start(title, this.titles())
  }

  protected decode(text: string) {
    return decodeEntities(text)
  }
}

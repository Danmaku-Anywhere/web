import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core'
import { FormsModule } from '@angular/forms'

import type { SearchHistoryEntry } from '../search-model.type'
import { SearchService } from '../search.service'
import { SearchHistoryEntryComponent } from './search-history-entry.component'
import { SearchHistoryService } from './search-history.service'

@Component({
  selector: 'da-search-history',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, SearchHistoryEntryComponent],
  template: `
    <p class="text-sm text-gray-400 m-2">搜索记录</p>
    <ul class="overflow-auto">
      @for (entry of historyEntries(); track entry.timestamp; let i = $index) {
        <da-search-history-entry
          [entry]="entry"
          (select)="handleClick(entry)"
          (remove)="handleRemove(i)"
        />
      }
    </ul>
  `,
  host: {
    class: 'h-full flex flex-col',
  },
})
export class SearchHistoryComponent {
  protected readonly searchService = inject(SearchService)

  private searchHistory = inject(SearchHistoryService)

  historyEntries = computed(() =>
    this.searchHistory.$entries().sort((a, b) => b.timestamp - a.timestamp)
  )

  handleClick(entry: SearchHistoryEntry) {
    this.searchService.search(entry)
  }

  handleRemove(index: number) {
    this.searchHistory.delete(index)
  }
}

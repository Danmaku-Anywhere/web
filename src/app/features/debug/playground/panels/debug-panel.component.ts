import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core'

import { Button } from '../../../../shared/ui/button'

@Component({
  selector: 'da-debug-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Button],
  template: `
    <div class="flex flex-col h-full border rounded border-content-border">
      <div
        class="flex items-center justify-between px-2 py-1 bg-surface-50 dark:bg-surface-800 border-b border-content-border"
      >
        <span class="font-medium text-sm">{{ title() }}</span>
        <button
          daButton
          icon="close"
          rounded
          variant="text"
          severity="danger"
          size="small"
          aria-label="移除面板"
          (click)="remove.emit()"
        ></button>
      </div>
      <ng-content select="[toolbar]" />
      <div class="flex-1 min-h-0">
        <ng-content />
      </div>
    </div>
  `,
})
export class DebugPanelComponent {
  readonly title = input.required<string>()
  readonly remove = output()
}

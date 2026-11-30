import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core'

import { Button } from '../../../shared/ui/button'
import { Menu, type MenuItem, MenuTrigger } from '../../../shared/ui/menu'

export type ComparisonOperator = '>=' | '>' | '=' | '<' | '<='

const operatorOptions: { label: string; value: ComparisonOperator }[] = [
  { label: '≥', value: '>=' },
  { label: '>', value: '>' },
  { label: '=', value: '=' },
  { label: '<', value: '<' },
  { label: '≤', value: '<=' },
]

const operatorMap: Record<ComparisonOperator, string> = {
  '>=': '≥',
  '>': '>',
  '=': '=',
  '<': '<',
  '<=': '≤',
}

@Component({
  selector: 'da-comparison-selector',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [Menu, MenuTrigger, Button],
  template: `
    <button
      daButton
      [daMenuTrigger]="menu"
      aria-label="比较方式"
      severity="secondary"
      variant="text"
      size="small"
      class="flex h-full px-2"
    >
      {{ $displayOp() }}
    </button>
    <da-menu #menu [items]="menuItems" />
  `,
})
export class ComparisonSelector {
  op = input.required<ComparisonOperator>()
  select = output<ComparisonOperator>()

  $displayOp = computed(() => operatorMap[this.op()])

  menuItems: MenuItem[] = operatorOptions.map((item) => ({
    label: item.label,
    command: () => this.select.emit(item.value),
  }))
}

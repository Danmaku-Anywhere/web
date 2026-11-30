import { NgTemplateOutlet } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core'
import { FormsModule } from '@angular/forms'

import { AutofocusDirective } from '../../../shared/directives/autofocus.directive'
import { Button } from '../../../shared/ui/button'
import { InputField } from '../../../shared/ui/input-field'
import { Menu, MenuTrigger } from '../../../shared/ui/menu'
import {
  type ComparisonOperator,
  ComparisonSelector,
} from './comparison-selector.component'
import { DateMask } from './date-mask'

export interface SearchFilterModel {
  op?: ComparisonOperator
  value: string | number
}

type SearchFilterType = 'rating' | 'rank' | 'date'

@Component({
  selector: 'da-search-filter-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    ComparisonSelector,
    Button,
    Menu,
    MenuTrigger,
    InputField,
    AutofocusDirective,
    DateMask,
    FormsModule,
    NgTemplateOutlet,
  ],
  template: `
    <div class="da-input-group h-6">
      @if (showClose()) {
        <div class="da-input-group-addon min-w-0">
          <button
            daButton
            variant="text"
            severity="secondary"
            size="small"
            icon="close"
            class="p-0 w-6"
            [attr.aria-label]="'移除' + label() + '筛选'"
            (click)="remove.emit()"
          ></button>
        </div>
      }
      <div class="da-input-group-addon min-w-0">
        <p class="text-sm font-medium text-gray-400">{{ label() }}</p>
      </div>
      @if (showOperator()) {
        <div class="da-input-group-addon min-w-0">
          <da-comparison-selector
            class="h-full"
            [op]="$comparison()"
            (select)="handleComparisonChange($event)"
          />
        </div>
      }
      <div class="da-input-group-addon min-w-0">
        <button
          daButton
          variant="text"
          severity="secondary"
          size="small"
          [daMenuTrigger]="menu"
          [attr.aria-label]="label() + '：' + $value()"
        >
          {{ $value() }}
        </button>
      </div>
    </div>
    <da-menu #menu (hidden)="commitValue()">
      <ng-template>
        @if (type() === 'rating') {
          <ng-container *ngTemplateOutlet="ratingInput"></ng-container>
        } @else if (type() === 'rank') {
          <ng-container *ngTemplateOutlet="rankInput"></ng-container>
        } @else if (type() === 'date') {
          <ng-container *ngTemplateOutlet="dateInput"></ng-container>
        }
      </ng-template>
    </da-menu>

    <ng-template #ratingInput>
      <input
        daInput
        daAutofocus
        type="number"
        name="rating"
        [attr.aria-label]="label()"
        class="w-[201px]"
        inputmode="decimal"
        min="0"
        max="10"
        step="0.1"
        [(ngModel)]="$tempValue"
        (keydown)="handleInputKeydown($event)"
      />
    </ng-template>

    <ng-template #rankInput>
      <input
        daInput
        daAutofocus
        type="number"
        name="rank"
        [attr.aria-label]="label()"
        class="w-[201px]"
        inputmode="numeric"
        min="1"
        step="1"
        [(ngModel)]="$tempValue"
        (keydown)="handleInputKeydown($event)"
      />
    </ng-template>

    <ng-template #dateInput>
      <input
        daInput
        daAutofocus
        daDateMask
        name="date"
        [attr.aria-label]="label()"
        placeholder="2025-01-01"
        [attr.aria-invalid]="!$isValueValid()"
        [(ngModel)]="$tempValue"
        (keydown)="handleInputKeydown($event)"
      />
    </ng-template>
  `,
})
export class SearchFilterItem {
  label = input.required<string>()
  filter = input.required<SearchFilterModel>()
  type = input<SearchFilterType>('rating')
  showOperator = input<boolean>(true)
  showClose = input<boolean>(true)

  change = output<SearchFilterModel>()
  remove = output<void>()

  $menu = viewChild.required<Menu>('menu')

  $comparison = signal<ComparisonOperator>('=')
  $value = signal<string | number>(0)
  $tempValue = linkedSignal(() => this.$value())
  $isValueValid = computed(() => {
    return this.validateValue(this.$tempValue())
  })

  constructor() {
    effect(() => {
      const filter = this.filter()
      if (filter.op) {
        this.$comparison.set(filter.op)
      }
      this.$value.set(this.filter().value)
    })
  }

  handleComparisonChange(op: ComparisonOperator) {
    this.$comparison.set(op)
    this.emitChange()
  }

  commitValue() {
    if (!this.validateValue(this.$tempValue())) {
      return
    }
    this.$value.set(this.$tempValue())
    this.emitChange()
  }

  handleInputKeydown(event: Event) {
    if (!this.$menu().visible || !(event instanceof KeyboardEvent)) {
      return
    }
    if (event.key === 'Escape') {
      event.stopPropagation()
      // revert to the original value
      this.$tempValue.set(this.$value())
      this.$menu().hide()
    } else if (event.key === 'Enter') {
      if (!this.$isValueValid()) {
        return
      }
      this.$menu().hide()
    }
  }

  private validateValue(value: string | number) {
    const type = this.type()
    if (type === 'rating') {
      return Number(value) >= 0 && Number(value) <= 10
    }
    if (type === 'rank') {
      return Number(value) >= 1
    }
    if (type === 'date') {
      if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value.toString())) {
        return false
      }
      const [, month, day] = value.toString().split('-').map(Number)
      if (month < 1 || month > 12 || day < 1 || day > 31) {
        return false
      }
      return true
    }
    return true
  }

  private emitChange() {
    if (this.showOperator()) {
      this.change.emit({ op: this.$comparison(), value: this.$value() })
    } else {
      this.change.emit({ value: this.$value() })
    }
  }
}

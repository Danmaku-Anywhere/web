import { ChangeDetectionStrategy, Component } from '@angular/core'

import { Layout } from './layout/components/layout.component'

@Component({
  selector: 'app-root',
  imports: [Layout],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <da-app-layout></da-app-layout>
  `,
})
export class App {}

import { ChangeDetectionStrategy, Component } from '@angular/core'

import { Layout } from './layout/components/layout.component'

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Layout],
  template: ` <da-app-layout></da-app-layout> `,
})
export class App {}

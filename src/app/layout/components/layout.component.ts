import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  inject,
} from '@angular/core'
import { RouterOutlet } from '@angular/router'

import { PlatformService } from '../../core/services/platform.service'
import { ShortcutService } from '../../core/shortcuts/shortcut.service'
import { NoExtensionPage } from '../../features/no-extension/no-extension-page'
import { SearchDialogComponent } from '../../features/search/search-dialog.component'
import { Settings } from '../../features/settings/settings.component'
import { ConfirmDialog } from '../../shared/ui/confirm'
import { Spinner } from '../../shared/ui/spinner'
import { Toast } from '../../shared/ui/toast'
import { LayoutService } from '../layout.service'
import { AppBar } from './app-bar.component'
import { AppFooter } from './app-footer.component'
import { ScrollTop } from './scroll-top.component'
import { AppSidebar } from './sidebar/sidebar.component'
import { UpdateBanner } from './update-banner.component'

@Component({
  selector: 'da-app-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AppBar,
    RouterOutlet,
    AppFooter,
    Toast,
    UpdateBanner,
    AppSidebar,
    ScrollTop,
    Settings,
    NoExtensionPage,
    ConfirmDialog,
    SearchDialogComponent,
    Spinner,
  ],
  template: `
    <da-toast
      [position]="platformService.isMobile ? 'top-center' : 'bottom-center'"
    />
    <da-update-banner></da-update-banner>
    <da-confirm-dialog />

    <div class="flex flex-col min-h-screen">
      <da-app-bar></da-app-bar>
      <div class="grow basis-0 flex">
        <da-sidebar></da-sidebar>
        <div class="grow flex flex-col">
          <main class="grow">
            @if (
              layoutService.$requireExtension() &&
              layoutService.$isDetectingExtension()
            ) {
              <div class="flex justify-center py-16">
                <da-spinner />
              </div>
            } @else if (
              layoutService.$requireExtension() &&
              !layoutService.$hasExtensionAndIsNotMobile()
            ) {
              <da-no-extension />
            } @else {
              <router-outlet></router-outlet>
            }
          </main>
          <da-app-footer></da-app-footer>
        </div>
      </div>
    </div>
    <da-scroll-top />
    <da-settings />
    <da-search-dialog />
  `,
})
export class Layout {
  readonly platformService = inject(PlatformService)
  readonly layoutService = inject(LayoutService)
  private readonly shortcutService = inject(ShortcutService)

  @HostListener('document:keydown', ['$event'])
  onGlobalKeydown(event: KeyboardEvent) {
    this.shortcutService.handleKeydown(event)
  }
}

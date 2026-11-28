import { CommonModule } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core'
import { environment } from '../../../../environments/environment'
import { SettingsService } from '../../../features/settings/settings.service'
import { MaterialIcon } from '../../../shared/components/material-icon'
import { Button } from '../../../shared/ui/button'
import { Dialog } from '../../../shared/ui/dialog'
import { LayoutService } from '../../layout.service'
import { NavigationItemComponent } from './navigation-item.component'

interface NavigationItem {
  path: string
  label: string
  icon?: string
  disabled?: boolean
}

interface NavigationSection {
  title: string
  items: NavigationItem[]
  disabled?: boolean
}

@Component({
  selector: 'da-sidebar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    MaterialIcon,
    Button,
    NavigationItemComponent,
    Dialog,
  ],
  template: `
    @if (!layoutService.$disableSidebar()) {
      <!--      Mobile -->
      <da-dialog
        drawer
        headless
        dismissableMask
        ariaLabel="导航"
        panelClass="w-[280px] bg-surface-900 border-r border-surface-800"
        [visible]="layoutService.$showSidebar()"
        (visibleChange)="layoutService.toggleSidebar()"
      >
          <div class="flex flex-col h-full">
            <div class="self-end p-2">
              <button
                daButton
                variant="text"
                rounded
                iconOnly
                severity="secondary"
                aria-label="关闭导航"
                (click)="layoutService.toggleSidebar()"
              >
                <da-mat-icon icon="arrow_back_ios" size="xl" />
              </button>
            </div>
            <div class="flex-1 overflow-y-auto">
              <ng-container [ngTemplateOutlet]="sidebarContent"></ng-container>
            </div>
            <ng-container [ngTemplateOutlet]="settingsButton"></ng-container>
          </div>
      </da-dialog>

      <!--      Desktop-->
      <div
        class="max-md:hidden min-w-[200px] h-[calc(100vh-56px)] sticky top-[56px] border-r-surface-800 border-r"
      >
        <div class="flex flex-col h-full">
          <div class="flex-1 overflow-y-auto">
            <ng-container [ngTemplateOutlet]="sidebarContent"></ng-container>
          </div>
          <ng-container [ngTemplateOutlet]="settingsButton"></ng-container>
        </div>
      </div>
    }

    <ng-template #sidebarContent>
      @for (section of $navigationSections(); track section.title) {
        <div class="p-4">
          <h3 class="text-sm font-semibold text-gray-500 mb-2 uppercase">
            {{ section.title }}
          </h3>
          <div class="space-y-1">
            @for (item of section.items; track item.path) {
              <da-navigation-item
                [label]="item.label"
                [icon]="item.icon"
                [path]="item.path"
                [disabled]="item.disabled || section.disabled"
              />
            }
          </div>
        </div>
      }
    </ng-template>
    <ng-template #settingsButton>
      <div class="border-t border-surface-800">
        <button
          daButton
          label="设置"
          variant="text"
          severity="secondary"
          (click)="openSettings()"
          class="w-full"
          [badge]="settingsService.$showBadge() ? ' ' : undefined"
          badgeSeverity="info"
        >
          <da-mat-icon icon="settings" size="lg" />
        </button>
      </div>
    </ng-template>
  `,
})
export class AppSidebar {
  protected layoutService = inject(LayoutService)
  protected settingsService = inject(SettingsService)

  protected readonly $navigationSections = computed((): NavigationSection[] => {
    return [
      {
        title: 'Bangumi',
        items: [
          {
            path: '/trending',
            label: '热门',
            icon: 'mode_heat',
          },
          {
            path: '/calendar',
            label: '日历',
            icon: 'calendar_today',
          },
        ],
      },
      {
        title: '本地',
        items: [
          {
            path: '/local',
            label: '本地视频',
            icon: 'folder_open',
          },
        ],
      },
      {
        title: 'Kazumi',
        items: [
          {
            path: '/kazumi',
            label: 'Kazumi',
            icon: 'search',
          },
        ],
      },
      ...(environment.production
        ? []
        : [
            {
              title: 'Debug',
              items: [
                {
                  path: '/debug/video',
                  label: 'Video Debug',
                  icon: 'bug_report',
                },
                {
                  path: '/debug/components',
                  label: 'Components',
                  icon: 'toolbar',
                },
                {
                  path: '/debug/playground',
                  label: 'Playground',
                  icon: 'science',
                },
              ],
            },
          ]),
    ]
  })

  openSettings() {
    this.settingsService.show()
  }
}

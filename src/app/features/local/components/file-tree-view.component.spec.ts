import { Component, signal } from '@angular/core'
import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { afterEach, describe, expect, it } from 'vitest'

import type { FileTreeNode } from '../util/file-tree'
import { FileTreeView } from './file-tree-view.component'

function buildNodes(): FileTreeNode[] {
  return [
    {
      key: 'shows',
      label: 'shows',
      type: 'directory',
      icon: 'folder',
      selectable: false,
      children: [
        {
          key: 'shows/movie.mkv',
          label: 'movie.mkv',
          type: 'file',
          icon: 'videocam',
          leaf: true,
          selectable: true,
        },
        {
          key: 'shows/s1',
          label: 's1',
          type: 'directory',
          icon: 'folder',
          selectable: false,
          children: [
            {
              key: 'shows/s1/01.mp4',
              label: '01.mp4',
              type: 'file',
              icon: 'videocam',
              leaf: true,
              selectable: true,
            },
            {
              key: 'shows/s1/02.mp4',
              label: '02.mp4',
              type: 'file',
              icon: 'videocam',
              leaf: true,
              selectable: true,
            },
          ],
        },
      ],
    },
  ]
}

@Component({
  imports: [FileTreeView],
  template: `
    <da-file-tree-view
      [nodes]="nodes()"
      [selection]="selection()"
      (nodeSelect)="selected.push($event); selection.set($event)"
    />
  `,
})
class Host {
  nodes = signal(buildNodes())
  selection = signal<FileTreeNode | null>(null)
  selected: FileTreeNode[] = []
}

async function render() {
  TestBed.configureTestingModule({ imports: [Host] })
  const fixture = TestBed.createComponent(Host)
  document.body.appendChild(fixture.nativeElement)
  await fixture.whenStable()
  return fixture
}

function labels() {
  return [...document.querySelectorAll('[role="treeitem"]')].map((item) =>
    item.getAttribute('aria-label')
  )
}

function item(label: string) {
  return document.querySelector<HTMLElement>(
    `[role="treeitem"][aria-label="${label}"]`
  ) as HTMLElement
}

async function press(fixture: ComponentFixture<Host>, key: string) {
  document.activeElement?.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true })
  )
  await fixture.whenStable()
}

async function filter(fixture: ComponentFixture<Host>, term: string) {
  const input = document.querySelector(
    'input[type="search"]'
  ) as HTMLInputElement
  input.value = term
  input.dispatchEvent(new Event('input'))
  await fixture.whenStable()
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('FileTreeView', () => {
  it('starts collapsed with the first row as the tab stop', async () => {
    await render()

    expect(labels()).toEqual(['shows'])
    expect(item('shows').getAttribute('aria-expanded')).toBe('false')
    expect(item('shows').getAttribute('aria-level')).toBe('1')
    expect(item('shows').getAttribute('tabindex')).toBe('0')
  })

  it('expands and collapses from the toggle button', async () => {
    const fixture = await render()

    item('shows').querySelector<HTMLElement>('.da-tree-toggle')?.click()
    await fixture.whenStable()
    expect(labels()).toEqual(['shows', 'movie.mkv', 's1'])
    expect(item('s1').getAttribute('aria-level')).toBe('2')
    expect(item('s1').getAttribute('aria-posinset')).toBe('2')
    expect(item('s1').getAttribute('aria-setsize')).toBe('2')

    item('shows').querySelector<HTMLElement>('.da-tree-toggle')?.click()
    await fixture.whenStable()
    expect(labels()).toEqual(['shows'])
  })

  it('walks the tree with the arrow keys', async () => {
    const fixture = await render()
    item('shows').focus()

    await press(fixture, 'ArrowRight')
    expect(labels()).toEqual(['shows', 'movie.mkv', 's1'])
    expect(document.activeElement).toBe(item('movie.mkv'))
    await press(fixture, 'ArrowDown')
    expect(document.activeElement).toBe(item('s1'))
    await press(fixture, 'ArrowRight')
    expect(document.activeElement).toBe(item('01.mp4'))
    expect(item('01.mp4').getAttribute('tabindex')).toBe('0')
    await press(fixture, 'ArrowRight')
    expect(document.activeElement).toBe(item('01.mp4'))

    await press(fixture, 'ArrowLeft')
    expect(document.activeElement).toBe(item('s1'))
    await press(fixture, 'ArrowLeft')
    expect(labels()).toEqual(['shows', 'movie.mkv', 's1'])
    await press(fixture, 'ArrowUp')
    expect(document.activeElement).toBe(item('movie.mkv'))
  })

  it('selects a file with Enter or a click, but not a folder', async () => {
    const fixture = await render()
    item('shows').focus()
    await press(fixture, 'Enter')
    expect(fixture.componentInstance.selected).toHaveLength(0)

    await press(fixture, 'ArrowRight')
    await press(fixture, 'Enter')
    expect(fixture.componentInstance.selected.map((n) => n.label)).toEqual([
      'movie.mkv',
    ])
    expect(item('movie.mkv').getAttribute('aria-selected')).toBe('true')

    item('movie.mkv').querySelector<HTMLElement>('.da-tree-node')?.click()
    await fixture.whenStable()
    expect(fixture.componentInstance.selected).toHaveLength(1)
  })

  it('filters by label and opens the folders that lead to a match', async () => {
    const fixture = await render()

    await filter(fixture, '02')
    expect(labels()).toEqual(['shows', 's1', '02.mp4'])

    await filter(fixture, 'S1')
    expect(labels()).toEqual(['shows', 's1'])

    await filter(fixture, '')
    expect(labels()).toEqual(['shows'])
  })

  it('keeps the expanded state that comes with the nodes', async () => {
    const fixture = await render()
    const nodes = buildNodes()
    nodes[0].expanded = true

    fixture.componentInstance.nodes.set(nodes)
    await fixture.whenStable()

    expect(labels()).toEqual(['shows', 'movie.mkv', 's1'])
  })

  it('jumps to the first and last rows with Home and End', async () => {
    const fixture = await render()
    item('shows').focus()
    await press(fixture, 'ArrowRight')

    await press(fixture, 'End')
    expect(document.activeElement).toBe(item('s1'))
    await press(fixture, 'Home')
    expect(document.activeElement).toBe(item('shows'))
  })

  it('shows the tooltip of the focused row', async () => {
    const fixture = await render()
    item('shows').focus()
    await press(fixture, 'ArrowRight')
    await new Promise((resolve) => setTimeout(resolve, 0))
    await fixture.whenStable()

    expect(
      document.querySelector('[role="tooltip"]')?.textContent?.trim()
    ).toBe('movie.mkv')
  })
})

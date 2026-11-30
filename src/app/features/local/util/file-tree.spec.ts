import { describe, expect, it } from 'vitest'

import type { DirectoryHandleSetting } from '../services/local-handle-db.service'
import { FileTree, type FileTreeNode } from './file-tree'

type FakeEntry = FakeDir | FakeFile
interface FakeDir {
  kind: 'directory'
  name: string
  values: () => AsyncIterable<FakeEntry>
}
interface FakeFile {
  kind: 'file'
  name: string
}

function dir(name: string, children: FakeEntry[]): FakeDir {
  return {
    kind: 'directory',
    name,
    async *values() {
      yield* children
    },
  }
}

function file(name: string): FakeFile {
  return { kind: 'file', name }
}

function setting(key: string, handle: FakeDir): DirectoryHandleSetting {
  return { key, handle: handle as unknown as FileSystemDirectoryHandle }
}

function season(): FakeDir[] {
  return [dir('Season 1', [file('01.mkv'), file('02.mkv')])]
}

function collectKeys(nodes: FileTreeNode[]): string[] {
  return nodes.flatMap((node) => [
    node.key ?? '',
    ...collectKeys(node.children ?? []),
  ])
}

function makeFiles(
  specs: { name: string; size: number; path?: string }[]
): FileList {
  const files = specs.map(({ name, size, path }) => {
    const f = new File([new Uint8Array(size)], name, { lastModified: 1000 })
    if (path) {
      Object.defineProperty(f, 'webkitRelativePath', { value: path })
    }
    return f
  })
  return files as unknown as FileList
}

describe('FileTree directories', () => {
  it('gives every node a unique key when two folders share a name and contents', async () => {
    const tree = new FileTree()
    await tree.addDirectory(setting('a', dir('Anime', season())))
    await tree.addDirectory(setting('b', dir('Anime', season())))

    const keys = collectKeys(tree.getNodes())
    expect(keys.length).toBeGreaterThan(2)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('removes one folder and keeps the other folders and inline files', async () => {
    const tree = new FileTree()
    await tree.addDirectory(setting('a', dir('A', season())))
    await tree.addDirectory(setting('b', dir('B', season())))
    tree.addFiles(makeFiles([{ name: 'x.mp4', size: 1 }]))

    tree.removeDirectory('a')

    const labels = tree.getNodes().map((n) => n.label)
    expect(labels).toEqual(['B', 'x.mp4'])
  })

  it('removeAllDirectories keeps inline files', async () => {
    const tree = new FileTree()
    await tree.addDirectory(setting('a', dir('A', season())))
    tree.addFiles(makeFiles([{ name: 'x.mp4', size: 1 }]))

    tree.removeAllDirectories()

    expect(tree.getNodes().map((n) => n.label)).toEqual(['x.mp4'])
  })

  it('ignores a folder that is already in the tree', async () => {
    const tree = new FileTree()
    await tree.addDirectory(setting('a', dir('A', season())))
    await tree.addDirectory(setting('a', dir('A', season())))

    expect(tree.getNodes()).toHaveLength(1)
  })
})

describe('FileTree addFiles', () => {
  it('does not duplicate files added twice', () => {
    const tree = new FileTree()
    const files = makeFiles([
      { name: '01.mp4', size: 5, path: 'Show/01.mp4' },
      { name: '02.mp4', size: 6, path: 'Show/02.mp4' },
    ])

    tree.addFiles(files)
    tree.addFiles(files)

    const nodes = tree.getNodes()
    expect(nodes).toHaveLength(1)
    expect(nodes[0].children).toHaveLength(2)
  })

  it('keeps unique keys when different files share a path across batches', () => {
    const tree = new FileTree()
    tree.addFiles(makeFiles([{ name: '01.mp4', size: 5 }]))
    tree.addFiles(makeFiles([{ name: '01.mp4', size: 9 }]))

    const keys = collectKeys(tree.getNodes())
    expect(keys).toHaveLength(2)
    expect(new Set(keys).size).toBe(2)
  })
})

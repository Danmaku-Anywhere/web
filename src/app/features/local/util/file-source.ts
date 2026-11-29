export interface FileSource {
  getFile(): Promise<File>
}

export class HandleFileSource implements FileSource {
  constructor(private readonly handle: FileSystemFileHandle) {
  }

  async getFile(): Promise<File> {
    return this.handle.getFile()
  }
}

export class InlineFileSource implements FileSource {
  constructor(private readonly file: File) {
  }

  async getFile(): Promise<File> {
    return this.file
  }
}

// Tiny JSON-file persistence: the session state survives a server restart,
// and certificates are kept for the verification page. Writes are atomic
// (write to a temp file, then rename) and coalesced.
import fs from 'node:fs';
import path from 'node:path';

export class JsonFile<T> {
  private timer: NodeJS.Timeout | null = null;
  constructor(private file: string, public data: T) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    try {
      this.data = JSON.parse(fs.readFileSync(file, 'utf8')) as T;
    } catch {
      /* first run or unreadable: keep the default */
    }
  }
  save(): void {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
    }, 200);
  }
  flush(): void {
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 1));
    fs.renameSync(tmp, this.file);
  }
}

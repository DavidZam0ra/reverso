interface DeviceStoreOptions {
  readonly name: string;
  /** Raise it when what is stored changes shape: the old content is dropped. */
  readonly version: number;
  readonly keyPath?: string;
}

const STORE = "records";

/** One table in IndexedDB that opens only while it is used, so another tab can always update or clear it. */
export class DeviceStore {
  constructor(private readonly options: DeviceStoreOptions) {}

  async run(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => void,
    factory: IDBFactory = indexedDB,
  ): Promise<void> {
    const db = await this.open(factory);
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(STORE, mode);
        transaction.oncomplete = () => resolve();
        transaction.onerror = transaction.onabort = () => reject(transaction.error);
        action(transaction.objectStore(STORE));
      });
    } finally {
      db.close();
    }
  }

  private open(factory: IDBFactory): Promise<IDBDatabase> {
    const { name, version, keyPath } = this.options;
    return new Promise((resolve, reject) => {
      const request = factory.open(name, version);
      request.onupgradeneeded = () => {
        const db = request.result;
        for (const store of [...db.objectStoreNames]) db.deleteObjectStore(store);
        db.createObjectStore(STORE, keyPath ? { keyPath } : undefined);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
}

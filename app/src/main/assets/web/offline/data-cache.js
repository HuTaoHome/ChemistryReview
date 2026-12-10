/* Persistent downloaded banks. Replacing one record commits the bank atomically. */
(function (root) {
  'use strict';
  const DATABASE = 'chemistry-downloaded-data';
  const STORE = 'banks';
  function access(mode, value) {
    return new Promise((resolve, reject) => {
      if (!root.indexedDB) return reject(new Error('本地题库存储不可用，请检查系统 WebView。'));
      let settled = false;
      const fail = () => { if (!settled) { settled = true; clearTimeout(timer); reject(new Error('本地题库存储失败，请检查可用空间后重试。')); } };
      const timer = setTimeout(fail, 10000);
      const request = root.indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE); };
      request.onerror = request.onblocked = fail;
      request.onsuccess = () => {
        const db = request.result;
        if (settled) { db.close(); return; }
        const transaction = db.transaction(STORE, mode);
        const store = transaction.objectStore(STORE);
        const operation = mode === 'readonly' ? store.get('active') : store.put(value, 'active');
        let result;
        operation.onsuccess = () => { result = operation.result; };
        transaction.oncomplete = () => {
          db.close(); clearTimeout(timer);
          if (!settled) { settled = true; resolve(mode === 'readonly' ? result || null : value); }
        };
        transaction.onerror = transaction.onabort = () => { db.close(); fail(); };
      };
    });
  }
  root.ChemCache = { load: () => access('readonly'), save: value => access('readwrite', value) };
})(globalThis);

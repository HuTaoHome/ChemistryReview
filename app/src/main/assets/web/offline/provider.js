/* Data adapters for the Android edition. Original website UI and attribution are retained. */
(function (root) {
  'use strict';
  const clone = value => JSON.parse(JSON.stringify(value));

  function createLocalProvider(snapshot, matches) {
    const full = new Map(snapshot.cards.map(card => [card.id, card]));
    const review = new Map(snapshot.reviewCards.map(card => [card.id, card]));
    function get(map, id) {
      const card = map.get(id);
      if (!card) throw new Error('当前题库没有这张卡，请切换到小程序题库。');
      return card;
    }
    return {
      async index() { return clone(snapshot.index); },
      async cards(ids) { return ids.map(id => clone(get(review, id))); },
      async card(id) { return clone(get(full, id)); },
      async check(id, input = {}) {
        const card = get(full, id);
        const answers = card.answers.map((answer, index) => [answer, ...(card.accept?.[index] || [])]);
        let ok = null;
        if (typeof input.pick === 'string') ok = [answers[0].includes(input.pick)];
        else if (Array.isArray(input.inputs)) {
          ok = answers.map((values, index) => matches(input.inputs[index] || '', values[0], values.slice(1)));
        }
        return { ok, answers: clone(answers), note: card.note || null };
      }
    };
  }

  function createProvider(_unused, matches) {
    const local = new URLSearchParams(root.location.search).get('dataSource') === 'local';
    const source = 'wechat:wx2424e342686e1ba3';
    let prepared, cached;
    function report(status, bank = cached) {
      if (root.NativeFiles?.setDataStatus) root.NativeFiles.setDataStatus(status, bank?.cards.length || 0, bank?.downloadedAt || '');
    }
    function prepare() {
      return prepared || (prepared = (async () => {
        report('loading');
        if (local) {
          try { cached = validateBank(await root.ChemCache.load()); } catch { cached = null; }
          // Old website downloads must never become the local mini-program bank.
          if (cached?.source === source) { report('ready'); return createLocalProvider(cached, matches); }
        }
        const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 20000);
        let response;
        try { response = await fetch('/offline/miniprogram-bank.json', { cache: 'no-store', signal: controller.signal }); }
        finally { clearTimeout(timer); }
        if (!response.ok) throw new Error('小程序题库读取失败，请重试。');
        const data = validateWebsiteData(await response.json());
        const bank = validateBank({ ...websiteSnapshot(data), source, downloadedAt: new Date().toISOString() });
        if (local) {
          try { await root.ChemCache.save(bank); }
          catch { throw new Error('无法保存小程序题库，请检查本地存储后重试。'); }
        }
        cached = bank;
        report('ready');
        return createLocalProvider(bank, matches);
      })().catch(error => { report('error'); prepared = null; throw error; }));
    }
    return Object.fromEntries(['index', 'cards', 'card', 'check'].map(name => [name, async (...args) => (await prepare())[name](...args)]));
  }

  function validateBank(bank) {
    if (!bank || !bank.index || !Array.isArray(bank.index.cards) || !Array.isArray(bank.reviewCards)) throw new Error('本地题库不完整');
    validateWebsiteData({ cards: bank.cards });
    const ids = bank.cards.map(card => card.id), wanted = new Set(ids);
    if (wanted.size !== ids.length || bank.index.cards.length !== ids.length || bank.reviewCards.length !== ids.length) throw new Error('题库下载不完整');
    for (const group of [bank.index.cards, bank.reviewCards]) {
      const seen = new Set();
      for (const card of group) {
        if (!wanted.has(card.id) || seen.has(card.id)) throw new Error('题库下载不完整');
        seen.add(card.id);
      }
    }
    if (bank.reviewCards.some(card => typeof card.prompt !== 'string' || !Array.isArray(card.lens))) throw new Error('题库题目不完整');
    return bank;
  }

  function validateWebsiteData(data) {
    if (!Array.isArray(data.cards) || !data.cards.length || data.cards.length > 10000
        || data.cards.some(card => typeof card.id !== 'string' || typeof card.prompt !== 'string'
          || !Array.isArray(card.answers) || !card.answers.length || card.answers.some(answer => typeof answer !== 'string')
          || !Array.isArray(card.part) || typeof card.topic !== 'string'
          || (card.accept != null && (!Array.isArray(card.accept) || card.accept.some(group => !Array.isArray(group) || group.some(value => typeof value !== 'string')))))) {
      throw new Error('小程序题库不完整');
    }
    return data;
  }

  function websiteSnapshot(data) {
    const summaries = data.cards.map(card => ({
      id: card.id, topic: card.topic, part: card.part, track: card.track || 'adv', importance: card.importance || 1,
      blanks: (card.prompt.match(/_{2,}/g) || []).length,
      preview: card.preview || card.prompt.slice(0, 36)
    }));
    return {
      index: { total: summaries.length, version: data.version, cards: summaries },
      cards: data.cards,
      reviewCards: data.cards.map((card, index) => ({ ...summaries[index], prompt: card.prompt,
        lens: card.lens || card.answers.map((answer, i) => Math.max(answer.length, ...(card.accept?.[i] || []).map(value => value.length))),
        ...(card.options?.length > 1 ? { options: card.options } : {}) }))
    };
  }

  root.ChemData = { createProvider, createLocalProvider, websiteSnapshot, validateBank };
  // The original UI exports JSON through detached blob links; hand these to Android's save picker.
  if (root.NativeFiles && root.HTMLAnchorElement) {
    const originalClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.download && this.href.startsWith('blob:')) {
        const filename = this.download;
        fetch(this.href).then(response => response.text()).then(text => root.NativeFiles.saveJson(filename, text))
          .catch(() => root.alert('导出失败，请重试'));
      } else originalClick.call(this);
    };
  }
  if (typeof module !== 'undefined') module.exports = root.ChemData;
})(globalThis);

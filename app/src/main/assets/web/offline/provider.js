/* Data adapters for the Android edition. Original website UI and attribution are retained. */
(function (root) {
  'use strict';
  const clone = value => JSON.parse(JSON.stringify(value));

  function createLocalProvider(snapshot, matches) {
    const full = new Map(snapshot.cards.map(card => [card.id, card]));
    const review = new Map(snapshot.reviewCards.map(card => [card.id, card]));
    function get(map, id) {
      const card = map.get(id);
      if (!card) throw new Error('本地题库没有这张卡，请切换到网站数据。');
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

  function createProvider(website, matches) {
    if (new URLSearchParams(root.location.search).get('dataSource') === 'local') {
      let pending;
      function local() {
        return pending || (pending = fetch('/offline/data.json', { cache: 'no-store' })
          .then(response => { if (!response.ok) throw new Error('本地题库读取失败'); return response.json(); })
          .then(snapshot => createLocalProvider(snapshot, matches))
          .catch(error => { pending = null; throw error; }));
      }
      return Object.fromEntries(['index', 'cards', 'card', 'check'].map(name => [name,
        async (...args) => (await local())[name](...args)]));
    }
    let staticProvider;
    function fromStaticWebsite() {
      return staticProvider || (staticProvider = (async () => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 20000);
        try {
          const response = await fetch('/api-data.js', { cache: 'no-store', signal: controller.signal });
          if (!response.ok) throw new Error('网站静态题库读取失败');
          const source = await response.text();
          const data = parseWebsiteData(source);
          return createLocalProvider(websiteSnapshot(data), matches);
        } finally { clearTimeout(timer); }
      })().catch(error => { staticProvider = null; throw error; }));
    }
    async function staticRequest(path, body = {}) {
      const provider = await fromStaticWebsite();
      if (path === 'index') return provider.index();
      if (path === 'cards') return { cards: await provider.cards(body.ids) };
      if (path === 'card') return { card: await provider.card(body.id) };
      if (path === 'check') return provider.check(body.id, body);
      throw new Error('未知题库请求');
    }
    async function request(path, body) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      try {
        if (staticProvider) return await staticRequest(path, body);
        const response = await fetch('/api/' + path, {
          method: body ? 'POST' : 'GET', cache: 'no-store', signal: controller.signal,
          headers: body ? { 'content-type': 'application/json' } : undefined,
          body: body ? JSON.stringify(body) : undefined
        });
        // Pages may return the site HTML with status 200 after removing server APIs.
        if (response.status === 404 || response.status === 405
            || !(response.headers.get('content-type') || '').includes('application/json')) {
          return await staticRequest(path, body);
        }
        const value = await response.json();
        if (!response.ok) throw new Error(value.error || '网站数据读取失败');
        if (path === 'index' && !Array.isArray(value.cards)) throw new Error('网站题库格式错误');
        return value;
      } catch (error) {
        throw new Error((error.name === 'AbortError' ? '网站连接超时' : '无法读取网站数据') + '，可在顶部切换到本地数据继续复习。');
      } finally { clearTimeout(timer); }
    }
    return {
      index: () => request('index'),
      cards: async ids => (await request('cards', { ids })).cards,
      card: async id => (await request('card', { id })).card,
      check: (id, input = {}) => request('check', { id, ...input })
    };
  }

  function parseWebsiteData(source) {
    // Parse the JSON assignment only. Never execute scripts downloaded from the website.
    if (source.length > 5_000_000) throw new Error('网站题库过大');
    const assignment = source.replace(/^\s*\/\*[\s\S]*?\*\/\s*/, '').trim();
    const match = assignment.match(/^window\.__CRN_API_DATA__\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);
    if (!match) throw new Error('网站题库格式已变更');
    const data = JSON.parse(match[1]);
    if (!Array.isArray(data.cards) || !data.cards.length || data.cards.length > 10000
        || data.cards.some(card => typeof card.id !== 'string' || typeof card.prompt !== 'string'
          || !Array.isArray(card.answers) || !card.answers.length || card.answers.some(answer => typeof answer !== 'string')
          || !Array.isArray(card.part) || typeof card.topic !== 'string'
          || (card.accept != null && (!Array.isArray(card.accept) || card.accept.some(group => !Array.isArray(group) || group.some(value => typeof value !== 'string')))))) {
      throw new Error('网站题库不完整');
    }
    return data;
  }

  function websiteSnapshot(data) {
    const summaries = data.cards.map(card => ({
      id: card.id, topic: card.topic, part: card.part, importance: card.importance || 1,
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

  root.ChemData = { createProvider, createLocalProvider, parseWebsiteData, websiteSnapshot };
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

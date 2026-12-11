/* =========================================================================
   supabase.js — tiny REST client for Supabase (no SDK dependency).
   Read-only usage for anonymous visitors; graceful degradation everywhere.
   Adds upsert() for word_translations writes.
   ========================================================================= */

const DEFAULT_TIMEOUT = 9000;

function buildHeaders(key, extra = {}) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    Accept: 'application/json',
    ...extra,
  };
}

function encodeValue(value) {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return String(value);
}

class QueryBuilder {
  constructor(client, table) {
    this.client = client;
    this.table = table;
    this.method = 'GET';
    this.params = new URLSearchParams();
    this.headers = {};
    this.body = null;
    this.singleMode = false;
    this.timeout = DEFAULT_TIMEOUT;
    this.signal = null;
    this.columns = null;
  }

  select(columns = '*') {
    this.method = this.method === 'POST' ? 'POST' : 'GET';
    this.columns = columns;
    this.params.set('select', columns);
    return this;
  }

  insert(rows) {
    this.method = 'POST';
    this.body = Array.isArray(rows) ? rows : [rows];
    this.headers['Content-Type'] = 'application/json';
    this.headers.Prefer = 'return=representation';
    return this;
  }

  upsert(rows, { onConflict } = {}) {
    this.method = 'POST';
    this.body = Array.isArray(rows) ? rows : [rows];
    this.headers['Content-Type'] = 'application/json';
    this.headers.Prefer = 'return=representation,resolution=merge-duplicates';
    if (onConflict) this.params.set('on_conflict', onConflict);
    return this;
  }

  update(patch) {
    this.method = 'PATCH';
    this.body = patch;
    this.headers['Content-Type'] = 'application/json';
    this.headers.Prefer = 'return=representation';
    return this;
  }

  delete() {
    this.method = 'DELETE';
    this.headers.Prefer = 'return=representation';
    return this;
  }

  eq(column, value) {
    this.params.append(column, `eq.${encodeValue(value)}`);
    return this;
  }

  neq(column, value) {
    this.params.append(column, `neq.${encodeValue(value)}`);
    return this;
  }

  gt(column, value) {
    this.params.append(column, `gt.${encodeValue(value)}`);
    return this;
  }

  gte(column, value) {
    this.params.append(column, `gte.${encodeValue(value)}`);
    return this;
  }

  lt(column, value) {
    this.params.append(column, `lt.${encodeValue(value)}`);
    return this;
  }

  lte(column, value) {
    this.params.append(column, `lte.${encodeValue(value)}`);
    return this;
  }

  like(column, pattern) {
    this.params.append(column, `like.${pattern}`);
    return this;
  }

  ilike(column, pattern) {
    this.params.append(column, `ilike.${pattern}`);
    return this;
  }

  is(column, value) {
    this.params.append(column, `is.${value}`);
    return this;
  }

  in(column, values) {
    const list = (values || []).map(encodeValue).join(',');
    this.params.append(column, `in.(${list})`);
    return this;
  }

  or(expression) {
    this.params.append('or', `(${expression})`);
    return this;
  }

  order(column, options = {}) {
    const { ascending = true, nullsFirst = false } = options;
    const dir = ascending ? 'asc' : 'desc';
    const nulls = nullsFirst ? 'nullsfirst' : 'nullslast';
    this.params.append('order', `${column}.${dir}.${nulls}`);
    return this;
  }

  limit(count) {
    this.params.set('limit', String(count));
    return this;
  }

  offset(count) {
    this.params.set('offset', String(count));
    return this;
  }

  range(from, to) {
    this.params.set('offset', String(from));
    this.params.set('limit', String(Math.max(0, to - from + 1)));
    return this;
  }

  single() {
    this.singleMode = true;
    this.headers.Accept = 'application/vnd.pgrst.object+json';
    return this;
  }

  maybeSingle() {
    this.singleMode = true;
    return this;
  }

  abort(controller) {
    this.signal = controller ? controller.signal : null;
    return this;
  }

  withTimeout(ms) {
    this.timeout = ms;
    return this;
  }

  buildURL() {
    const qs = this.params.toString();
    const base = `${this.client.url}/rest/v1/${encodeURIComponent(this.table)}`;
    return qs ? `${base}?${qs}` : base;
  }

  async execute() {
    const url = this.buildURL();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeout);

    if (this.signal) {
      this.signal.addEventListener('abort', () => controller.abort(), { once: true });
    }

    const init = {
      method: this.method,
      headers: buildHeaders(this.client.key, this.headers),
      signal: controller.signal,
      cache: 'no-store',
    };

    if (this.body !== null) init.body = JSON.stringify(this.body);

    try {
      const res = await fetch(url, init);
      clearTimeout(timer);

      if (!res.ok) {
        let detail = '';
        try {
          detail = await res.text();
        } catch {
          detail = '';
        }
        return {
          data: null,
          error: { status: res.status, message: detail || res.statusText },
          count: null,
        };
      }

      const text = await res.text();
      let data = null;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = null;
        }
      }

      const countHeader = res.headers.get('content-range');
      let count = null;
      if (countHeader) {
        const parts = countHeader.split('/');
        if (parts[1] && parts[1] !== '*') count = Number(parts[1]);
      }

      if (this.singleMode && Array.isArray(data)) {
        data = data.length ? data[0] : null;
      }

      return { data, error: null, count };
    } catch (err) {
      clearTimeout(timer);
      return {
        data: null,
        error: { status: 0, message: err && err.message ? err.message : 'network' },
        count: null,
      };
    }
  }

  then(onFulfilled, onRejected) {
    return this.execute().then(onFulfilled, onRejected);
  }

  catch(onRejected) {
    return this.execute().catch(onRejected);
  }
}

export class SupabaseLite {
  constructor(url, key, options = {}) {
    this.url = String(url || '').replace(/\/+$/, '');
    this.key = key;
    this.timeout = options.timeout || DEFAULT_TIMEOUT;
    this.online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  }

  from(table) {
    return new QueryBuilder(this, table);
  }

  async ping() {
    const res = await this.from('_health').select('*').limit(1).withTimeout(2500);
    return !res.error;
  }

  async fetchAll(table, { columns = '*', pageSize = 1000, maxPages = 8, orderBy = null } = {}) {
    const rows = [];
    for (let page = 0; page < maxPages; page += 1) {
      let q = this.from(table)
        .select(columns)
        .range(page * pageSize, page * pageSize + pageSize - 1)
        .withTimeout(this.timeout);

      if (orderBy) q = q.order(orderBy, { ascending: true });

      const { data, error } = await q;
      if (error || !data) break;
      rows.push(...data);
      if (data.length < pageSize) break;
    }
    return rows;
  }
}

export function createSupabase(url, key, options) {
  return new SupabaseLite(url, key, options);
}

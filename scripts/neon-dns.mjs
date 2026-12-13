import dns from 'node:dns';
// Optional per-process fallback for affected Windows resolvers. Never replace TLS hostnames.
export function enableNeonDNS(env) {
  if (env.NEON_DNS_FALLBACK !== 'google' || dns.lookup.cognify) return;
  const allowed = new Set(
    [env.DATABASE_URL, env.AWS_ENDPOINT_URL_S3, env.NEON_DATA_API_URL]
      .filter(Boolean)
      .map((url) => new URL(url).hostname)
      .filter((host) => host.endsWith('.aws.neon.tech')),
  );
  if (env.NEON_DIRECT_HOST?.endsWith('.aws.neon.tech')) allowed.add(env.NEON_DIRECT_HOST);
  const normal = dns.lookup;
  const cache = new Map();
  dns.lookup = function (host, opts, cb) {
    if (typeof opts === 'function') {
      cb = opts;
      opts = {};
    }
    if (!allowed.has(host)) return normal(host, opts, cb);
    return normal(host, opts, async (err, ...args) => {
      if (!err || !['ENOTFOUND', 'EAI_AGAIN'].includes(err.code)) return cb(err, ...args);
      let records;
      try {
        let entry = cache.get(host);
        if (!entry || entry.expiry < Date.now()) {
          const res = await fetch(
            'https://dns.google/resolve?type=A&name=' + encodeURIComponent(host),
            { redirect: 'error', signal: AbortSignal.timeout(6500) },
          );
          const data = await res.json();
          const ips = (data.Answer || [])
            .filter((a) => a.type === 1)
            .map((a) => ({ address: a.data, family: 4 }));
          if (!ips.length) throw err;
          entry = { ips, expiry: Date.now() + 15000 };
          cache.set(host, entry);
        }
        records = entry.ips;
      } catch {
        return cb(err);
      }
      return opts?.all ? cb(null, records) : cb(null, records[0].address, 4);
    });
  };
  dns.lookup.cognify = true;
}

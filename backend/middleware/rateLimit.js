// Kufizim i përpjekjeve të pasuksesshme të login-it (mbrojtje nga brute force).
// Numëron vetëm përgjigjet 401, për çiftin IP + email. Pas \`max\` gabimeve bllokon \`windowMs\`.
// Ruhet në memorie: mjafton për një server të vetëm; për shumë serverë do të duhej Redis.
const attempts = new Map(); // çelësi -> { count, resetAt }

function loginLimiter({ windowMs = 15 * 60 * 1000, max = 8 } = {}) {
  // Pastrim periodik që Map të mos rritet pafund.
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of attempts) if (v.resetAt <= now) attempts.delete(k);
  }, windowMs).unref();

  return (req, res, next) => {
    const email = String((req.body && req.body.email) || '').trim().toLowerCase().slice(0, 255);
    const key = `${req.ip}|${email}`;
    const now = Date.now();
    let entry = attempts.get(key);
    if (entry && entry.resetAt <= now) { attempts.delete(key); entry = undefined; }

    if (entry && entry.count >= max) {
      res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ success: false, message: 'Shumë përpjekje të pasuksesshme. Provo përsëri pas disa minutash.' });
    }

    res.on('finish', () => {
      if (res.statusCode === 401) {
        const e = attempts.get(key) || { count: 0, resetAt: Date.now() + windowMs };
        e.count += 1;
        attempts.set(key, e);
      } else if (res.statusCode === 200) {
        attempts.delete(key); // login i suksesshëm e zero-n numëruesin
      }
    });
    next();
  };
}

module.exports = { loginLimiter };

const http = require('http');
const fs = require('fs');
const path = require('path');
const PORT = Number(process.env.PORT || 3000);
const ROOT = path.join(__dirname, 'public');

// Demo rate card: replace with hotel-approved rates before real use.
const RATE_CARD = {
  couple: { hourly: { 1: 900, 2: 1500, 3: 2100, 4: 2600 }, overnight: 2600, includedGuests: 2, extraGuest: 500 },
  family: { nightly: 3200, includedGuests: 3, extraGuest: 700 },
  business: { nightly: 2800, includedGuests: 1, extraGuest: 600 }
};

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Access-Control-Allow-Origin': '*' });
  res.end(type.includes('json') ? JSON.stringify(body) : body);
}
function parseDate(value) {
  if (!value) return null;
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}
function dateNights(checkIn, checkOut) {
  const a = parseDate(checkIn);
  const b = parseDate(checkOut);
  if (!a || !b || b <= a) return 0;
  return Math.ceil((b - a) / 86400000);
}
function hoursBetween(start, end) {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return 0;
  let minutes = (eh * 60 + em) - (sh * 60 + sm);
  if (minutes < 0) minutes += 1440;
  return Math.ceil(minutes / 60);
}
function calculateQuote(input) {
  const category = String(input.category || '').toLowerCase();
  if (!RATE_CARD[category]) throw new Error('Select a valid category.');
  const guests = Math.max(1, Number(input.guests || 1));
  if (!Number.isFinite(guests) || guests > 20) throw new Error('Guest count must be between 1 and 20.');
  if (!input.checkIn || !input.checkOut) throw new Error('Check-in and check-out dates are required.');
  const nights = dateNights(input.checkIn, input.checkOut);
  if (nights < 1) throw new Error('Check-out date must be after check-in date.');
  const rate = RATE_CARD[category];
  let base = 0;
  let label = '';
  if (category === 'couple' && input.mode === 'hourly') {
    const hours = hoursBetween(input.checkInTime, input.checkOutTime);
    if (hours < 1 || hours > 24) throw new Error('Enter valid hourly check-in and check-out times.');
    const slab = Math.min(4, Math.max(1, hours));
    base = rate.hourly[slab];
    label = `${hours} hour(s) · hourly slab`;
  } else {
    base = rate.nightly * nights;
    label = `${nights} night(s)`;
  }
  const extraCount = Math.max(0, guests - rate.includedGuests);
  const extra = extraCount * rate.extraGuest * (category === 'couple' && input.mode === 'hourly' ? 1 : nights);
  const total = base + extra;
  return {
    currency: 'INR', total, base, extra, extraGuests: extraCount,
    nights, durationLabel: label, category, guests,
    pricingMode: category === 'couple' && input.mode === 'hourly' ? 'hourly' : 'nightly',
    ratesUsed: rate,
    disclaimer: 'Demo estimate using sample rates. Reception must review and approve before confirming.'
  };
}
function serveStatic(req, res) {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const full = path.join(ROOT, safePath);
  if (!full.startsWith(ROOT)) return send(res, 403, 'Forbidden', 'text/plain');
  fs.readFile(full, (error, data) => {
    if (error) return send(res, 404, 'Not found', 'text/plain; charset=utf-8');
    const ext = path.extname(full);
    const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8' };
    send(res, 200, data, types[ext] || 'application/octet-stream');
  });
}
const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
    return res.end();
  }
  if (req.method === 'POST' && req.url === '/api/quote') {
    let raw = '';
    req.on('data', chunk => { raw += chunk; if (raw.length > 1e6) req.destroy(); });
    req.on('end', () => {
      try { send(res, 200, calculateQuote(JSON.parse(raw || '{}'))); }
      catch (error) { send(res, 400, { error: error.message }); }
    });
    return;
  }
  if (req.method === 'GET' && req.url === '/api/health') return send(res, 200, { status: 'ok', service: 'Hotel Voice Price Calculator' });
  if (req.method === 'GET') return serveStatic(req, res);
  send(res, 405, { error: 'Method not allowed' });
});
server.listen(PORT, '0.0.0.0', () => console.log(`Hotel Voice MVP listening on ${PORT}`));

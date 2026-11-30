const byId = (id) => document.getElementById(id);
const inputs = ['guestName', 'category', 'guests', 'mode', 'checkIn', 'checkOut', 'checkInTime', 'checkOutTime'];
const speechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognizer = null;
let lastQuote = null;

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
function initializeDates() {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  byId('checkIn').value = localDateString(today);
  byId('checkOut').value = localDateString(tomorrow);
  byId('checkIn').min = localDateString(today);
  byId('checkOut').min = localDateString(today);
}
function formatINR(value) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
}
function updateModeVisibility() {
  const isCouple = byId('category').value === 'couple';
  byId('mode').disabled = !isCouple;
  if (!isCouple) byId('mode').value = 'nightly';
}
function setVoiceStatus(message, isError = false) {
  byId('voiceStatus').textContent = message;
  byId('voiceStatus').style.color = isError ? '#b94c45' : '';
}
function parseTranscript(text) {
  // Helpful partial extraction for demo; ask reception to verify fields.
  const nameMatch = text.match(/(?:my name is|name is|naam hai|mera naam|मेरा नाम)\s+([\p{L} .'-]{2,40})/iu);
  if (nameMatch && !byId('guestName').value) byId('guestName').value = nameMatch[1].trim().split(/(?:,| and | aur | है)/i)[0].trim();
  if (/family|परिवार|कुटुंब/i.test(text)) byId('category').value = 'family';
  if (/business|व्यापार|काम से|काम/i.test(text)) byId('category').value = 'business';
  if (/couple|दो लोग|जोडी|जोड़/i.test(text)) byId('category').value = 'couple';
  const guestsMatch = text.match(/(?:for|people|persons|guests|log|व्यक्ति|जन)\s*(\d{1,2})/i) || text.match(/(\d{1,2})\s*(?:people|persons|guests|log|व्यक्ति)/i);
  if (guestsMatch) byId('guests').value = guestsMatch[1];
  updateModeVisibility();
}
function startListening() {
  if (!speechRecognition) {
    setVoiceStatus('Speech recognition is not available in this browser. Use the transcript box or type details manually.', true);
    return;
  }
  if (recognizer) {
    try { recognizer.stop(); } catch (_) {}
  }
  recognizer = new speechRecognition();
  recognizer.lang = byId('voiceLanguage').value;
  recognizer.continuous = false;
  recognizer.interimResults = true;
  recognizer.maxAlternatives = 2;
  byId('listenButton').textContent = 'Listening…';
  setVoiceStatus('Listening. Speak naturally, then verify the captured details.');
  let finalText = '';
  recognizer.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript;
      if (event.results[i].isFinal) finalText += transcript;
      else interim += transcript;
    }
    byId('transcript').value = `${finalText}${interim}`.trim();
    if (finalText) parseTranscript(finalText);
  };
  recognizer.onerror = (event) => setVoiceStatus(`Voice error: ${event.error}. Please repeat or type the details.`, true);
  recognizer.onend = () => {
    byId('listenButton').textContent = 'Start listening';
    if (byId('transcript').value.trim()) setVoiceStatus('Captured input. Please verify the name, category, dates, times and guests before calculating.');
  };
  try { recognizer.start(); } catch (error) { setVoiceStatus('Could not start microphone. Check browser permission and try again.', true); }
}
function collectInput() {
  return {
    name: byId('guestName').value.trim(),
    category: byId('category').value,
    guests: Number(byId('guests').value),
    mode: byId('mode').value,
    checkIn: byId('checkIn').value,
    checkOut: byId('checkOut').value,
    checkInTime: byId('checkInTime').value,
    checkOutTime: byId('checkOutTime').value
  };
}
function validateClient(input) {
  if (!input.name) return 'Please enter the guest name.';
  if (!input.checkIn || !input.checkOut) return 'Please select check-in and check-out dates.';
  if (input.checkOut <= input.checkIn) return 'Check-out date should be after check-in date.';
  if (!input.guests || input.guests < 1 || input.guests > 20) return 'Guests must be between 1 and 20.';
  return '';
}
function showQuote(quote, input) {
  lastQuote = { quote, input };
  byId('quotePanel').hidden = false;
  byId('totalPrice').textContent = formatINR(quote.total);
  byId('basePrice').textContent = formatINR(quote.base);
  byId('extraPrice').textContent = formatINR(quote.extra);
  byId('duration').textContent = quote.durationLabel;
  byId('quoteSummary').innerHTML = '';
  const details = [input.name, input.category[0].toUpperCase() + input.category.slice(1), `${input.guests} guest(s)`, `${input.checkIn} → ${input.checkOut}`, `${input.checkInTime} → ${input.checkOutTime}`];
  details.forEach((detail) => {
    const chip = document.createElement('span');
    chip.className = 'summary-chip';
    chip.textContent = detail;
    byId('quoteSummary').appendChild(chip);
  });
  byId('approvalStatus').textContent = '';
  byId('quotePanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function calculate() {
  const input = collectInput();
  const invalid = validateClient(input);
  if (invalid) return alert(invalid);
  byId('calculateButton').disabled = true;
  byId('calculateButton').textContent = 'Calculating…';
  try {
    const response = await fetch('/api/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || 'Unable to calculate price.');
    showQuote(payload, input);
  } catch (error) {
    alert(error.message || 'Could not connect to calculator.');
  } finally {
    byId('calculateButton').disabled = false;
    byId('calculateButton').innerHTML = 'Calculate estimate <span>→</span>';
  }
}
function approveQuote() {
  if (!lastQuote) return;
  byId('approvalStatus').textContent = `Approved by reception (demo): ${formatINR(lastQuote.quote.total)} estimate for ${lastQuote.input.name}. Share only after confirming availability and rates.`;
  byId('approvalStatus').style.color = '#187451';
}
function rejectQuote() {
  byId('approvalStatus').textContent = 'Marked for correction. Edit guest details or rates and calculate again.';
  byId('approvalStatus').style.color = '#b94c45';
}
function resetForm() {
  inputs.forEach((id) => {
    const element = byId(id);
    if (element.type === 'number') element.value = '2';
  });
  byId('guestName').value = '';
  byId('category').value = 'couple';
  byId('mode').value = 'hourly';
  byId('checkInTime').value = '12:00';
  byId('checkOutTime').value = '18:00';
  byId('transcript').value = '';
  byId('quotePanel').hidden = true;
  lastQuote = null;
  initializeDates();
  updateModeVisibility();
}
byId('listenButton').addEventListener('click', startListening);
byId('calculateButton').addEventListener('click', calculate);
byId('approveButton').addEventListener('click', approveQuote);
byId('rejectButton').addEventListener('click', rejectQuote);
byId('resetButton').addEventListener('click', resetForm);
byId('category').addEventListener('change', updateModeVisibility);
byId('transcript').addEventListener('input', (event) => parseTranscript(event.target.value));
initializeDates();
updateModeVisibility();

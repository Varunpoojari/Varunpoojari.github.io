// First Hour. Everything runs in this page: nothing typed here is sent or stored.
const COUNTRIES = {
  ie: {
    name: 'Ireland',
    inst: 'bank or credit union',
    report: [
      { t: 'Report it to the Gardaí', d: 'Go to your local Garda station with your record from this page. Ask for a PULSE number, which is the Garda reference for your report. If you are in danger, call 999 or 112.' },
      { t: 'Forward the scam text to 7726', d: 'If it began with a text, forward it to 7726 so your mobile network can act on it.', when: ['clicked', 'code', 'card'] }
    ],
    id: 'Ask for your credit report from the Central Credit Register (ccr.ie) and look for loans you did not take out.',
    later: 'If you are unhappy with how your bank handled it, complain to the bank in writing first. After that you can go to the Financial Services and Pensions Ombudsman (fspo.ie), which is free.',
    sources: [['FraudSMART', 'https://www.fraudsmart.ie/'], ['FSPO', 'https://www.fspo.ie/']]
  },
  in: {
    name: 'India',
    urgent: { t: 'Call 1930 now', d: 'This is the national cyber fraud helpline. It alerts the banks along the money trail so they can try to hold the money. Have the transaction reference (UTR) ready.', tel: '1930', when: ['money', 'card', 'code', 'remote'] },
    report: [
      { t: 'File the complaint at cybercrime.gov.in', d: 'Do this the same day, even if you called 1930. Save the acknowledgement number.', url: 'https://cybercrime.gov.in/' }
    ],
    id: 'Tell your bank which documents were shared, and watch for loans or SIM cards you did not ask for.',
    later: 'If your bank does not resolve your complaint within 30 days, you can take it to the RBI Ombudsman (cms.rbi.org.in), which is free.',
    sources: [['National Cyber Crime Reporting Portal', 'https://cybercrime.gov.in/'], ['RBI complaints', 'https://cms.rbi.org.in/']]
  },
  za: {
    name: 'South Africa',
    urgent: { t: 'No bank number to hand? Call the Yima hotline', d: 'This one number, run by the Southern African Fraud Prevention Service, connects you to banks, insurers, retailers and the police.', tel: '083 123 7226' },
    report: [
      { t: 'Open a case with the police', d: 'Go to your nearest SAPS station and get a case number. Your bank may ask for it.' },
      { t: 'Report the scam to Yima', d: 'This helps warn other people.', url: 'https://www.yima.org.za/' }
    ],
    id: 'Apply for free Protective Registration at safps.org.za. It warns lenders to take extra care before opening credit in your name.',
    later: 'If you are unhappy with how your bank handled it, complain to the bank first, then to the National Financial Ombud (nfosa.co.za), which is free.',
    sources: [['SAFPS', 'https://www.safps.org.za/'], ['Yima', 'https://www.yima.org.za/']]
  },
  ng: {
    name: 'Nigeria',
    bank: 'Ask for the fraud desk. Ask them to place a no-debit restriction on the account that received your money, and to send a hold message to the receiving bank. Get a complaint tracking number.',
    ask: 'Please place a no-debit restriction on the receiving account and send a hold message to the receiving bank now.',
    report: [
      { t: 'Report it to the Police National Cybercrime Centre', d: 'Use the online reporting portal and attach your evidence.', url: 'https://nccc.npf.gov.ng/' }
    ],
    id: 'Tell your bank which documents were shared, and ask them to watch your account for new activity.',
    later: 'If your bank has not resolved it within two weeks, write to the Central Bank of Nigeria’s Consumer Protection Department at cpd@cbn.gov.ng. It only takes complaints your bank has already had.',
    sources: [['CBN complaints', 'https://www.cbn.gov.ng/supervision/cpdcomgt.html'], ['NPF-NCCC', 'https://nccc.npf.gov.ng/']]
  }
};

const has = (picked, keys) => !keys || keys.some(k => picked.includes(k));

export function plan(code, picked, org) {
  const c = COUNTRIES[code], s = [];
  const loss = has(picked, ['money', 'card', 'code', 'remote']);
  if (picked.includes('remote')) s.push({ t: 'Cut the connection', d: 'Turn off Wi-Fi and mobile data on the device they got into, or switch it off. Use a different phone for the calls below.' });
  s.push({ t: 'Stop talking to them', d: 'Hang up and stop replying. Do not warn them. Do not send any more money, even if they promise a refund or threaten you.' });
  if (c.urgent && code === 'in' && has(picked, c.urgent.when)) s.push(c.urgent);
  if (loss) s.push({ t: 'Call ' + (org ? org.name : 'your ' + (c.inst || 'bank')), num: org && org.phone, d: org ? 'This is our fraud line. Say you want to report fraud. Ask us to try to stop the money, and get a reference number.' : 'Use the number on the back of your card or in the official app. Never use a number from a message or a web search. ' + (c.bank || 'Say you want to report fraud. Ask them to contact the receiving bank and try to stop the money. Get a reference number.') });
  if (c.urgent && code === 'za') s.push(c.urgent);
  if (picked.includes('card')) s.push({ t: 'Block the card', d: 'Freeze it in your bank’s app if you can. Ask the bank to cancel it and dispute any payment you do not recognise.' });
  if (has(picked, ['code', 'remote', 'clicked'])) s.push({ t: 'Change your passwords, email first', d: 'Do it on a device the scammer never touched. Start with email, then your bank, then anything sharing the same password. Turn on two-step login and sign out other devices.' });
  if (picked.includes('remote')) s.push({ t: 'Get the device checked', d: 'Remove the app they asked you to install. Do not bank on that device until someone you trust has checked it, or it has been reset.' });
  if (picked.includes('id')) s.push({ t: 'Protect your identity', d: c.id });
  if (picked.includes('voice')) s.push({ t: 'Ring the real person', d: 'Call them on the number you already had. A voice or video can be copied by AI. Then agree a family safe word for next time.' });
  s.push({ t: 'Save the evidence', d: 'Take screenshots of messages, numbers, web addresses and payment receipts before anything is deleted. Then fill in the record below.' });
  c.report.filter(r => has(picked, r.when)).forEach(r => s.push(r));
  if (loss) s.push(org ? { t: 'If you are unhappy with how we handle it', d: 'Complain to us in writing first. After that you can go to the Financial Services and Pensions Ombudsman (fspo.ie), which is free.' } : { t: 'If the bank does not help', d: c.later });
  return s;
}

export function script(code, f) {
  const c = COUNTRIES[code], v = (x, alt) => (x || '').trim() || alt;
  return [
    'I need to report fraud on my account. Please open a fraud case now.',
    `Amount: ${v(f.amount, '[amount]')}\nWhen: ${v(f.when, '[date and time]')}\nHow it was paid: ${v(f.how, '[transfer, card, app]')}\nWho received it: ${v(f.to, '[name, account or number]')}\nPayment reference: ${v(f.ref, '[reference, if you have it]')}`,
    `What happened: ${v(f.story, '[one or two sentences]')}`,
    (c.ask || 'Please contact the receiving bank now and ask them to hold the money.') + ' Please secure my account, and give me a reference number and the time of this report.'
  ].join('\n\n');
}

function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(Boolean));
  return n;
}

function init() {
  const $ = id => document.getElementById(id), form = $('triage');
  const o = document.body.dataset, org = o.org ? { name: o.org, phone: o.phone } : null;
  let code = 'ie';
  const fields = () => Object.fromEntries(['amount', 'when', 'how', 'to', 'ref', 'story'].map(k => [k, $('f-' + k).value]));
  const refresh = () => { $('script').textContent = script(code, fields()); };
  form.addEventListener('submit', e => {
    e.preventDefault();
    const d = new FormData(form), picked = d.getAll('what');
    $('need').hidden = picked.length > 0;
    if (!picked.length) { $('need').focus(); return; }
    code = d.get('country');
    const c = COUNTRIES[code];
    $('steps').replaceChildren(...plan(code, picked, org).map((s, i) => {
      const id = 's' + i;
      return el('li', {}, el('input', { type: 'checkbox', id }), el('div', {},
        el('h3', {}, el('label', { htmlFor: id, textContent: s.t })),
        el('p', { textContent: s.d }),
        s.num && el('p', { className: 'call', textContent: s.num }),
        s.tel && el('a', { className: 'call', href: 'tel:' + s.tel.replace(/\s/g, ''), textContent: 'Call ' + s.tel }),
        s.url && el('a', { href: s.url, rel: 'noopener', target: '_blank', textContent: 'Open ' + new URL(s.url).host.replace(/^www\./, '') })));
    }));
    $('where').textContent = c.name;
    $('sources').replaceChildren('Contact details checked 23 December 2026. Official sites: ', ...c.sources.flatMap(([n, u], i) => [i ? ', ' : '', el('a', { href: u, rel: 'noopener', target: '_blank', textContent: n })]), '.');
    $('result').hidden = false;
    refresh();
    $('plan-title').focus();
  });
  $('record').addEventListener('input', refresh);
  $('record').addEventListener('submit', e => e.preventDefault());
  $('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('script').textContent); $('copied').textContent = 'Copied.'; }
    catch { getSelection().selectAllChildren($('script')); $('copied').textContent = 'Selected. Now copy it.'; }
  });
  $('print').addEventListener('click', () => print());
}
if (typeof document !== 'undefined') init();

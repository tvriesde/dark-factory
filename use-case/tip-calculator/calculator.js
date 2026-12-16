(() => {
  'use strict';

  const maxValue = 9007199254740991n;
  const maxDigits = maxValue.toString();
  const presetRates = { '10': 1000n, '15': 1500n, '20': 2000n };
  const negativeDecimal = /^-(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)$/;
  const decimal = /^(?:[0-9]+(?:\.[0-9]{0,2})?|\.[0-9]{1,2})$/;
  const digitsOnly = /^[0-9]+$/;

  const messages = {
    bill: {
      minimum: 'Enter a bill amount of $0 or more.',
      format: 'Enter the amount with up to 2 decimal places, like 12.50. Use a decimal point and omit the dollar sign and commas.',
      range: 'This amount is too large. Enter a smaller bill amount.'
    },
    custom: {
      minimum: 'Enter a tip of 0% or more.',
      format: 'Enter the tip with up to 2 decimal places, like 12.5. Use a decimal point and omit the percent sign and commas.',
      range: 'This tip is too large. Enter a smaller tip percentage.'
    },
    people: {
      minimum: 'Enter at least 1 person.',
      format: 'Enter a whole number of people using digits only, like 2.',
      range: 'This group is too large. Enter a smaller number of people.'
    }
  };

  const invalid = reason => ({ kind: 'invalid', reason });
  const valid = value => ({ kind: 'valid', value });
  const blank = { kind: 'blank' };

  function parseInput(raw, wholeNumber = false) {
    const text = raw.trim();
    if (text === '') return blank;
    if (negativeDecimal.test(text)) return invalid('minimum');
    if (!(wholeNumber ? digitsOnly : decimal).test(text)) return invalid('format');

    const [whole, fraction = ''] = text.split('.');
    const scaled = wholeNumber ? whole : whole + fraction.padEnd(2, '0');
    const significant = scaled.replace(/^0+/, '') || '0';
    if (wholeNumber && significant === '0') return invalid('minimum');
    if (significant.length > maxDigits.length ||
        (significant.length === maxDigits.length && significant > maxDigits)) {
      return invalid('range');
    }
    return valid(BigInt(significant));
  }

  function roundHalfUp(numerator, denominator) {
    const quotient = numerator / denominator;
    return quotient + (2n * (numerator % denominator) >= denominator ? 1n : 0n);
  }

  function calculate(bill, rate, people) {
    const tip = roundHalfUp(bill * rate, 10000n);
    const total = bill + tip;
    if (total > maxValue) return null;
    const share = roundHalfUp(total, people);
    return { tip, total, share, approximate: share * people !== total };
  }

  function formatMoney(cents) {
    return `$${cents / 100n}.${(cents % 100n).toString().padStart(2, '0')}`;
  }

  const byId = id => document.getElementById(id);
  const inputs = byId('inputs');
  const fields = Object.fromEntries(Object.keys(messages).map(key => [key, {
    input: byId(key), error: byId(`${key}-error`), messages: messages[key]
  }]));
  const customField = byId('custom-field');
  const status = byId('status');
  const shareOutput = byId('share');
  const tipOutput = byId('tip');
  const totalOutput = byId('total');
  const roundingNote = byId('rounding-note');
  const hint = byId('result-hint');
  const placeholder = '—';
  let lastAnnouncement = { summary: '', errors: {} };
  let timer;

  function renderError(field, message) {
    field.error.hidden = !message;
    if (field.error.textContent !== message) field.error.textContent = message;
    if (message) {
      field.input.setAttribute('aria-invalid', 'true');
      field.input.setAttribute('aria-describedby', field.error.id);
    } else {
      field.input.removeAttribute('aria-invalid');
      field.input.removeAttribute('aria-describedby');
    }
  }

  function renderResults(result, hasErrors) {
    const share = result ? `${result.approximate ? 'About ' : ''}${formatMoney(result.share)}` : placeholder;
    const tip = result ? formatMoney(result.tip) : placeholder;
    const total = result ? formatMoney(result.total) : placeholder;
    shareOutput.textContent = share;
    tipOutput.textContent = tip;
    totalOutput.textContent = total;
    roundingNote.hidden = !result?.approximate;
    hint.hidden = Boolean(result);
    hint.textContent = hasErrors ? 'Fix the highlighted fields to see results.' : 'Fill in the fields to see results.';
    return result
      ? `Amount per person: ${share}. Tip amount: ${tip}. Total with tip: ${total}.${result.approximate ? ` ${roundingNote.textContent}` : ''}`
      : 'Results unavailable.';
  }

  function announce(summary, errors) {
    const updates = [];
    if (summary !== lastAnnouncement.summary) updates.push(summary);
    for (const [key, message] of Object.entries(errors)) {
      if (message && message !== lastAnnouncement.errors[key]) updates.push(message);
    }
    lastAnnouncement = { summary, errors };
    const text = updates.join(' ');
    // Clear an earlier message when quiet so the same error can be announced on recurrence.
    if (status.textContent !== text) status.textContent = text;
  }

  function update(announcement) {
    clearTimeout(timer);
    const mode = inputs.querySelector('input[name="tip-mode"]:checked').value;
    const useCustom = mode === 'custom';
    customField.hidden = !useCustom;
    fields.custom.input.disabled = !useCustom;

    const bill = parseInput(fields.bill.input.value);
    const rate = useCustom ? parseInput(fields.custom.input.value) : valid(presetRates[mode]);
    const people = parseInput(fields.people.input.value, true);
    const reasons = { bill: bill.reason, custom: rate.reason, people: people.reason };
    let result = null;
    if ([bill, rate, people].every(input => input.kind === 'valid')) {
      result = calculate(bill.value, rate.value, people.value);
      if (!result) reasons[useCustom ? 'custom' : 'bill'] = 'range';
    }

    const errors = {};
    for (const [key, field] of Object.entries(fields)) {
      errors[key] = field.messages[reasons[key]] || '';
      renderError(field, errors[key]);
    }
    const summary = renderResults(result, Object.values(errors).some(Boolean));

    if (announcement === 'typing') {
      timer = setTimeout(() => announce(summary, errors), 300);
    } else if (announcement === 'selection') {
      announce(summary, errors);
    } else {
      lastAnnouncement = { summary, errors };
    }
  }

  inputs.addEventListener('input', event => {
    if (event.target.matches('input[type="text"]')) update('typing');
  });
  inputs.addEventListener('change', event => {
    if (event.target.matches('input[type="radio"]')) update('selection');
  });
  update();
})();

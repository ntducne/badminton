const MAX_DIGITS = 10;
const SEPARATOR = ',';

const digitsOf = (text: string) => text.replace(/\D/g, '');

export function formatMoneyInput(value: string): string {
  return /^\d+$/.test(value) ? value.replace(/\B(?=(\d{3})+$)/g, SEPARATOR) : value;
}

export function trimLeadingZeros(digits: string): string {
  return digits.replace(/^0+(?=\d)/, '');
}

export function editMoneyInput(text: string, previous: string): string {
  const digits = digitsOf(text);
  const keepZeros = digits.length < previous.length || /^0\d/.test(previous);
  const next = keepZeros ? digits : trimLeadingZeros(digits);
  return next.length > MAX_DIGITS ? previous : next;
}

export function digitsBeforeCaret(text: string, caret: number, digits: string): number {
  const dropped = Math.max(0, digitsOf(text).length - digits.length);
  return Math.max(0, digitsOf(text.slice(0, caret)).length - dropped);
}

export function moneyCaret(formatted: string, digitsBefore: number): number {
  let position = 0;
  for (let seen = 0; position < formatted.length && seen < digitsBefore; position += 1) {
    if (formatted[position] !== SEPARATOR) seen += 1;
  }
  return position;
}

export function isSeparator(character: string | undefined): boolean {
  return character === SEPARATOR;
}

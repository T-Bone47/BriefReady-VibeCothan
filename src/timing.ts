const month =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const day = '\\d{1,2}(?:st|nd|rd|th)?';
const named = '(?:' + day + '[ /-]' + month + '|' + month + ' ' + day + ')';
export const dates = new RegExp('\\b(?:\\d{4}-\\d{1,2}-\\d{1,2}|' + named + '[ ,/-]+20\\d\\d)\\b', 'gi');
const partial = new RegExp('\\b(?:' + named + '|\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?)\\b', 'gi');
const relative =
  /\b(?:asap|as soon as (?:possible|you can)|soon|quickly|urgent(?:ly)?|fast|tomorrow|today|tonight|eod|eow|(?:by (?:the )?)?end of (?:the |this |next )?(?:week|month|day|quarter)|(?:early |late )?(?:this|next) (?:week|month|quarter|year)|(?:(?:by|next|this) )?(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:in|within|under) (?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|a|an|a couple of) (?:business |working )?(?:hours?|days?|weeks?|months?)|(?:no|flexible) (?:fixed )?deadline)\b/gi;
const performance =
  /\b(?:load(?:s|ing)?|speed|performance|response time|animation|scroll(?:ing)?|search results|page speed)\b/i;
const milestone =
  /\b(?:pickup|meeting|workshop on|photos? (?:by|on)|payment due|event (?:on|date)|invoice|deposit|kickoff|sign.off (?:by|on)|content (?:by|on)|send (?:the )?(?:copy|assets|photos))\b/i;
const approximate =
  /\b(?:around|roughly|about|expected|approximately|aim(?:ing)?|targeting|hopefully|tentative|ideally|either|or|between|before|after|earliest|at least)\b/i;

// Compare calendar values without parsing regional dates in the host timezone.
export function calendar(text: string) {
  const matched = text.match(dates);
  if (matched?.length !== 1) return;
  const d = matched[0].toLowerCase();
  let year: number, m: number, n: number;
  if (/^\d{4}-/.test(d)) [year, m, n] = d.split('-').map(Number);
  else {
    const nums = d.match(/\d+/g)!;
    n = Number(nums[0]);
    year = Number(nums[1]);
    m =
      'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(d.match(/[a-z]{3}/)![0]) + 1;
  }
  const value = new Date(Date.UTC(year, m - 1, n));
  if (value.getUTCFullYear() === year && value.getUTCMonth() === m - 1 && value.getUTCDate() === n)
    return value.toISOString().slice(0, 10);
}
export function validLaunch(quote: string, part: string) {
  if ((part.match(dates)?.length ?? 0) > 1) return correctedLaunch(part)?.[0] === quote;
  return (
    !!calendar(quote) &&
    !milestone.test(part) &&
    !approximate.test(part) &&
    !/\b(?:not|no|never|exclude)\b/i.test(part.replace(/\bno later than\b/gi, ''))
  );
}
export function timings(part: string) {
  const exact = [...part.matchAll(dates)];
  const matches = [...part.matchAll(relative), ...part.matchAll(partial)].filter(
    (m) =>
      !exact.some((d) => m.index! >= d.index! && m.index! < d.index! + d[0].length) &&
      !(/^(?:fast|quickly)$/i.test(m[0]) && performance.test(part)),
  );
  return matches.sort((a, b) => a.index! - b.index!);
}
export function timingQuestion(phrase: string, form: boolean) {
  const subject = form ? 'the form' : 'the project';
  if (/\b(?:in|within|under) .+ (?:days?|weeks?|months?|hours?)\b/i.test(phrase))
    return (
      'You mentioned “' +
      phrase +
      '”. What starts that period, and what calendar date should we plan for?'
    );
  if (/\d{1,2}\/\d{1,2}/.test(phrase))
    return 'Could you spell out the month, day and year for “' + phrase + '”?';
  return 'You mentioned “' + phrase + '”. What exact date should ' + subject + ' go live?';
}

// A rejected date is evidence of a correction, never a second launch target.
export function correctedLaunch(part: string) {
  const pair = [...part.matchAll(dates)];
  if (pair.length !== 2 || milestone.test(part) || approximate.test(part) || part.endsWith('?')) return;
  const [a, b] = pair;
  if (!calendar(a[0]) || !calendar(b[0]) || calendar(a[0]) === calendar(b[0])) return;
  const before = part.slice(0, a.index).trim();
  const between = part.slice(a.index + a[0].length, b.index).trim();
  const end = part.slice(b.index + b[0].length).trim();
  if (end || !/\b(?:launch|deadline|go live|release|delivery|due)\b/i.test(before)) return;
  if (
    /^(?:,\s*)?(?:not|instead of|rather than)$/i.test(between) &&
    !/\b(?:no|not|never|don't|cancel|exclude|from|avoid)\b/i.test(before)
  )
    return a;
  if (
    /\bfrom$/i.test(before) &&
    /^to$/i.test(between) &&
    !/\b(?:no|not|never|don't|cancel|exclude|avoid)\b/i.test(before)
  )
    return b;
}

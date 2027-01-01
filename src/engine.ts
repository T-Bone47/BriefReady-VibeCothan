import { correctedLaunch, calendar, dates, timings, timingQuestion, validLaunch } from './timing.js';
export const topics = [
  'Deliverable',
  'Order confirmation',
  'Form fields',
  'Launch date',
  'Content owner',
  'Pages',
  'Features',
  'Design',
  'Acceptance',
  'Technology',
  'Budget',
  'Payments',
  'Audience',
  'File formats',
  'Data source',
  'Platform',
  'Channels',
  'Other',
] as const;
export type Topic = (typeof topics)[number];
export type Status = 'Confirmed' | 'Unclear' | 'Excluded';
export type Fact = {
  topic: Topic;
  quote: string;
  status: Status;
  start: number;
  source: string;
  origin: 'Original' | 'Reply' | 'Manual' | 'Gemini';
  wording?: string;
};
export type Candidate = { topic: Topic; quote: string };
export type Question = {
  topic: Topic;
  text: string;
  why: string;
  priority: number;
  impact: string;
  options?: [string, string, string, string];
};
const vague =
  /\b(?:simple|modern|minimal|clean|intuitive|user.friendly|sleek|beautiful|easy|affordable)\b/i;
const negative =
  /\b(?:no|not(?! only)|never|exclude[d]?|avoid|without|don['’]t|won['’]t|doesn['’]t|isn['’]t|cannot|can['’]t|mustn['’]t|out of scope|remove|do not|skip|except|cancel|drop|omit|disabled|isn't needed)\b/i;
const uncertain =
  /\b(?:might|may|maybe|could|possibly|perhaps|if|unless|optional(?:ly)?|consider(?:ing)?|ideally|tentative(?:ly)?|pending|tbd|preferably|subject to|not sure|should we|later|phase (?:2|two))\b/i;
const payments =
  /\b(?:payments?|pay online|checkout|stripe|razorpay|paypal|paytm|payment gateway|card processing)\b/i;
const form =
  /\b(?:forms?|sign[ -]?up|registrations?|bookings?|reservations?|enquir(?:ies|y)|inquiry)\b/i;
const auto = /\b(?:instant(?:ly)?|automatic(?:ally)?|auto[- ]?confirm|reserves?|guaranteed)\b/i;
const manual =
  /\b(?:staff|manual(?:ly)?|only collect|approval|send (?:an? )?(?:request|enquir|email)|review first|approve)\b/i;
const deliver =
  /\b(?:(?:(?:cake|food|product|custom|catering|appointment|event|workshop|table|hotel|salon|customer|service|course|ticket|consultation|quote|job|donation|pre[- ]?order) )?(?:(?:order|enquiry|inquiry|reservation|booking|registration|request|contact|application|survey|sign[- ]?up|feedback|intake|enrollment|payment|checkout|subscription) )?form|(?:e-commerce |portfolio |bakery |business )?website|mobile app|web app|landing page|online store|portfolio site|website|dashboard|shopfront|brochure|logo design|logo|brand identity|branding kit|brand guidelines|brand kit|poster|flyer|pitch deck|presentation|illustration|chatbot|web site|storefront|app|site)\b/gi;
const features =
  /\b(?:login|search|filters?|shopping cart|user accounts?|email notifications?|newsletter|catalogue|gallery|live chat|whatsapp|contact form|online booking|customer reviews|map|order tracking|sign[- ]?in|inventory management|csv export|pdf export|push notifications|offline mode|charts?|reports?|data export|analytics|product listings|discount codes)\b/gi;
// Match the complete handoff, so a supplied design asset cannot become a build task.
const asset = String.raw`(?:(?:the|all|our|final|product|written|existing|a|an) )*(?:copy|content|images?|assets?|text|photos?|logos?|pictures?|videos?|posters?|flyers?|brochures?|illustrations?|pitch decks?|presentations?)\b`;
const handoff = new RegExp(
  String.raw`\b(?:we|i|the client|client|our team)(?:['’]ll| will| shall| can| must| to| might| may)? (?:provide|send|supply|share|upload) ` +
    asset + '(?:(?:, (?:and )?| and | & )' + asset + ')*',
  'gi',
);
const owner =
  /\b(?:we|i|you|the client|client|our team|the team)(?:['’]ll| will| shall| can| must| to)? (?:provide|send|supply|write|handle|own|share|create|deliver|upload) (?:the |all |our |final |product |written )*(?:copy|content|images?|assets?|text|photos?|logo|pictures?|videos?)(?:(?:, | and | & )(?:the )?(?:copy|content|images?|assets?|text|photos?|logo|pictures?|videos?))*/gi;

function clauses(source: string) {
  return [...source.matchAll(/[^.!?;\n]+(?:\.\d+)?[?]?/g)].flatMap((m) => {
    const raw = m[0],
      text = raw.trim();
    if (!text) return [];
    // Preserve the entire sentence if a condition may govern several clauses.
    const parts =
      tentative(text) || text.endsWith('?')
        ? [text]
        : text.split(
            /,\s*(?=(?:no |without |we |but |exclude |don't |do not |launch |go live ))|\s+but\s+|\s+(?:and|with)\s+(?=no |we |without |don't |do not |not |launch |go live )|\s+(?=without )/i,
          );
    let at = m.index! + raw.indexOf(text);
    return parts.map((part) => {
      const start = source.indexOf(part, at);
      at = start + part.length;
      return { part, start };
    });
  });
}
const norm = (s: string) => s.toLowerCase().trim().replace(/\s+/g, ' ');
const tentative = (text: string) =>
  uncertain.test(
    text
      .replace(dates, '')
      .replace(/\b(?:no later than|may (?=\d)|\d{1,2}(?:st|nd|rd|th)? may\b)/gi, ''),
  );
export const key = (f: Fact) => [f.topic, f.start, f.status, f.source, f.quote].join('|');
export function evidence(
  source: string,
  c: Candidate,
  origin: Fact['origin'],
  at = source.indexOf(c.quote),
): Fact | undefined {
  const quote = c.quote.trim();
  if (!quote || at < 0 || source.slice(at, at + quote.length) !== quote || !topics.includes(c.topic))
    return;
  const ctx = clauses(source).find(
    ({ part, start }) => at >= start && at + quote.length <= start + part.length,
  );
  if (!ctx) return;
  const { part, start } = ctx;
  if (c.topic === 'Deliverable') {
    const supplied = [...part.matchAll(handoff)].find(
      (m) => m.index! <= at - start && at - start + quote.length <= m.index! + m[0].length,
    );
    if (supplied)
      return evidence(source, { topic: 'Content owner', quote: supplied[0] }, origin, start + supplied.index!);
  }
  const correction = correctedLaunch(part);
  const corrected =
    correction &&
    c.topic === 'Launch date' &&
    at === start + correction.index &&
    quote === correction[0];
  const neg =
    !corrected && negative.test(part.replace(/\bno (?:later than|(?:fixed )?deadline)\b/gi, ''));
  const unsure =
    tentative(part) ||
    part.endsWith('?') ||
    /\b(?:not (?:only|yet)|no longer|not excluded|no restrictions)\b/i.test(part);
  const timing = timings(quote);
  const topic =
    c.topic === 'Launch date' || timing.some((m) => m[0] === quote)
      ? 'Launch date'
      : payments.test(quote)
        ? 'Payments'
        : c.topic;
  const ambiguous =
    ((vague.test(quote) || timing.length > 0) && !(topic === 'Deliverable' && deliverableNoun(quote))) ||
    (topic === 'Launch date' && !validLaunch(quote, part));
  const mixed =
    neg &&
    /\b(?:and|or|with|except)\b/i.test(part) &&
    !/^(?:no|without|do not|exclude|avoid)\b/i.test(part);
  const status: Status =
    unsure || mixed || (topic === 'Launch date' && neg)
      ? 'Unclear'
      : neg
        ? 'Excluded'
        : ambiguous
          ? 'Unclear'
          : 'Confirmed';
  return {
    topic,
    source,
    origin,
    quote: neg || unsure ? part : quote,
    start: neg || unsure ? start : at,
    status,
  };
}
function deliverableNoun(text: string) {
  return new RegExp(deliver.source, 'i').test(text);
}
export function extract(source: string, origin: Fact['origin'] = 'Original'): Fact[] {
  const facts: Fact[] = [];
  for (const { part, start } of clauses(source)) {
    function add(topic: Topic, quote = part, offset = part.indexOf(quote)) {
      const f = evidence(source, { topic, quote }, origin, start + offset);
      if (!f) return;
      if (
        facts.some(
          (e) =>
            e.start === f.start &&
            e.quote === f.quote &&
            (e.topic === f.topic || (e.status !== 'Confirmed' && f.topic !== 'Launch date')),
        )
      )
        return;
      facts.push(f);
    }
    function scan(topic: Topic, rx: RegExp) {
      for (const m of part.matchAll(rx)) add(topic, m[0], m.index);
    }
    if (payments.test(part)) {
      if (negative.test(part) || uncertain.test(part)) add('Payments');
      else
        scan(
          'Payments',
          /\b(?:online payments?|payment gateway|payments?|stripe|razorpay|paypal|paytm|checkout|pay online)\b/gi,
        );
    }
    if (/\b(?:formats?|file types?|exports?)\s*:/i.test(part)) add('File formats');
    else if (
      /\b(?:deliver|provide|supply|need|export|send|require|use|want)\b/i.test(part) &&
      /\b(?:svg|png|eps|psd|jpeg|pptx)\b/i.test(part)
    )
      add('File formats');
    if (/\b(?:audience|users|target market)\s*:/i.test(part)) add('Audience');
    if (
      /\b(?:data source\s*:|pull data from|connect to|read from|data comes from|use data from|import from)\s*\S/i.test(
        part,
      )
    )
      add('Data source');
    if (/\bchannels?\s*:/i.test(part)) add('Channels');
    if (/\b(?:platforms?)\s*:/i.test(part)) add('Platform');
    const supplied = [...part.matchAll(handoff)];
    const nouns = [...part.matchAll(deliver)].filter(
      (m) =>
        !supplied.some((s) => m.index! >= s.index! && m.index! < s.index! + s[0].length) &&
        !(
          /^logo$/i.test(m[0]) &&
          !/\b(?:design|create|make|build|need|want)\s+(?:(?:a|an|the|new) )?(?:\w+ and )?$/i.test(part.slice(0, m.index)) &&
          /\b(?:provide|send|supply|upload|share|existing|our|use|have)\b/i.test(part.slice(0, m.index))
        ) &&
        (!/^form$/i.test(m[0]) || !/^\s+fields?\b/i.test(part.slice(m.index! + m[0].length))),
    );
    for (const m of nouns) {
      const nested =
        /form$/i.test(m[0]) &&
        (nouns.some((n) => n.index! < m.index!) ||
          (/\b(?:add|include|with)\s*(?:an? )?$/i.test(part.slice(0, m.index)) &&
            (origin === 'Reply' ||
              facts.some((f) => f.topic === 'Deliverable' && f.status === 'Confirmed'))));
      add(nested ? 'Features' : 'Deliverable', m[0], m.index);
    }
    if (
      /\b(?:approve[ds]?|approval|only collect requests?|request only|confirm(?:s|ed)? (?:each |every |all )?(?:orders?|requests?|instantly|automatically)|reservations?(?!\s+forms?\b)|reserve[sd]? (?:a|the)|auto[- ]?confirm|staff (?:will )?confirm|manual confirmation)\b/i.test(
        part,
      ) &&
      !/\b(?:design|copy|content|logo|assets?) approval\b/i.test(part) &&
      !/\b(?:done when|complete when|ready when|acceptance criteria|sign[- ]off when)\b/i.test(part)
    )
      add('Order confirmation');
    if (
      /\b(?:(?:form )?fields?\s*[:\-]|(?:add|remove|exclude|drop|skip|omit|include|without|no) (?:the )?(?:name|address|phone(?: number)?|postcode|zip code|email|quantity|company|pickup date)(?: field)?\b(?! notifications)|collect(?:s|ing)? (?!requests?\b)|ask for |capture |(?:name|phone|email|quantity) (?:and|,)|must (?:enter|provide) )/i.test(
        part,
      )
    )
      add('Form fields');
    for (const m of supplied) add('Content owner', m[0], m.index);
    for (const m of part.matchAll(owner))
      if (!supplied.some((s) => s.index === m.index)) add('Content owner', m[0], m.index);
    if (/\b(?:pages|screens|sections)\s*:/i.test(part)) add('Pages');
    else
      scan(
        'Pages',
        /\b(?:(?:\d+|one|two|three|four|five|single)[ -](?:pages?|screens?)|(?:home|about|services|contact|pricing)(?:, | and )(?:about|contact|services|pricing)(?: and contact)?(?: pages?)?)\b/gi,
      );
    if (
      /\b(?:customers?|users?|visitors?) (?:must |should |can |need to |will |must be able to |should be able to )?(?:order|book|reserve|upload|download|request|submit|track|schedule)\b/i.test(
        part,
      )
    )
      add('Features');
    for (const m of part.matchAll(features))
      if (!nouns.some((n) => n[0] === m[0])) add('Features', m[0], m.index);
    if (
      /\b(?:done when|sign[- ]off when|complete when|acceptance criteria|passes when|ready when)\b/i.test(
        part,
      )
    )
      add('Acceptance');
    scan(
      'Technology',
      /\b(?:React|Shopify|WordPress|Webflow|Vue|NextJS|TypeScript|iOS|Android|responsive|mobile[- ]friendly)\b/gi,
    );
    scan('Budget', /(?:₹|\$|£|€|\b(?:INR|USD|Rs)\s*)\s*[\d,]+(?:k| lakh)?/gi);
    const correction = correctedLaunch(part);
    for (const d of correction ? [correction] : part.matchAll(dates)) {
      if (validLaunch(d[0], part)) add('Launch date', d[0], d.index);
      else {
        const f = evidence(source, { topic: 'Launch date', quote: part }, origin, start);
        if (f && !facts.some((x) => x.topic === f.topic && x.start === f.start))
          facts.push({ ...f, status: 'Unclear' });
        break;
      }
    }
    for (const m of timings(part)) add('Launch date', m[0], m.index);
    for (const m of part.matchAll(new RegExp(vague.source, 'gi'))) {
      add(/simple|easy/i.test(m[0]) && form.test(part) ? 'Form fields' : 'Design', m[0], m.index);
    }
    if (negative.test(part) && !facts.some((f) => f.start >= start)) add('Other');
  }
  return facts;
}
export function clashes(a: Fact, b: Fact) {
  if (a.status === 'Unclear' || b.status === 'Unclear') return false;
  if (a.topic !== b.topic) return false;
  if (a.topic === 'Form fields' && a.status !== b.status) {
    const [excluded, positive] = a.status === 'Excluded' ? [a, b] : [b, a];
    return fieldParts(positive).some((item) => excludesField(excluded, item.quote));
  }

  if (a.topic === 'Payments') return a.status !== b.status;
  if (a.topic === 'Order confirmation') {
    const mode = (f: Fact) => (auto.test(f.quote) ? 1 : manual.test(f.quote) ? -1 : 0);
    return mode(a) * mode(b) * (a.status === b.status ? 1 : -1) < 0;
  }
  if (a.topic === 'Launch date') return calendar(a.quote) !== calendar(b.quote);
  if (a.topic === 'Budget') return norm(a.quote) !== norm(b.quote);
  if (a.status === b.status) return false;
  const [excluded, positive] = a.status === 'Excluded' ? [a, b] : [b, a];
  return norm(excluded.quote).includes(norm(positive.quote));
}
// Retain verbatim subspans when only one item of a simple field list is removed.
function fieldParts(f: Fact): Fact[] {
  const prefix =
    f.quote.match(
      /^(?:(?:also |please )*(?:collects?|capture|ask for|include|add|require|only collect)|(?:form )?fields?\s*[:-])\s*(?:only )?/i,
    )?.[0] ?? '';
  const parts = f.quote.slice(prefix.length).split(/\s*(?:,\s*(?:and\s+)?|\s+and\s+|&)\s*/i);
  let at = prefix.length;
  return parts.filter(Boolean).map((quote) => {
    const i = f.quote.indexOf(quote, at);
    at = i + quote.length;
    return { ...f, quote, start: f.start + i, wording: undefined };
  });
}
function excludesField(exclusion: Fact, field: string) {
  const cleaned = (t: string) =>
    norm(t)
      .replace(/\b(?:field|number|the|too|also)\b/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  const token = cleaned(field);
  return !!token && (' ' + cleaned(exclusion.quote) + ' ').includes(' ' + token + ' ');
}
export function commit(facts: Fact[], next: Fact) {
  const single =
    ['Launch date', 'Budget'].includes(next.topic) ||
    (next.topic === 'Order confirmation' && next.status === 'Confirmed') ||
    (next.topic === 'Form fields' &&
      /\b(?:instead|only|replace|switch to|no longer|rather than)\b/i.test(next.quote));
  return [
    ...facts
      .flatMap((f) =>
        next.topic === 'Form fields' && next.status === 'Excluded' && clashes(f, next)
          ? fieldParts(f).filter((part) => !excludesField(next, part.quote))
          : [f],
      )
      .filter(
        (f) =>
          !(
            next.topic === f.topic &&
            ((next.status !== 'Unclear' &&
              (f.status === 'Unclear' || (single && f.status === next.status))) ||
              norm(f.quote) === norm(next.quote))
          ) && !clashes(f, next),
      ),
    next,
  ];
}
export function reviewed(facts: Fact[]) {
  return facts.filter((f) => f.status !== 'Unclear' && !facts.some((g) => g !== f && clashes(g, f)));
}
export function isForm(facts: Fact[]) {
  return facts.some((f) => f.status === 'Confirmed' && f.topic === 'Deliverable' && form.test(f.quote));
}
export function profile(facts: Fact[]) {
  const subject = reviewed(facts)
    .filter((f) => f.topic === 'Deliverable' && f.status === 'Confirmed')
    .map((f) => f.quote)
    .join(' ');
  if (isForm(facts)) return 'Form';
  if (/dashboard/i.test(subject)) return 'Dashboard';
  if (/logo|brand|illustration|poster|flyer|brochure|pitch deck|presentation/i.test(subject))
    return 'Design';
  if (/chatbot/i.test(subject)) return 'Chatbot';
  if (/\bapp\b/i.test(subject)) return 'App';
  if (/store|shopfront/i.test(subject)) return 'Store';
  return 'Website';
}
const impactWeights: Partial<Record<Topic, [number, string]>> = {
  Deliverable: [100, 'Scope'],
  Payments: [95, 'Cost & integration'],
  'Order confirmation': [94, 'Workflow'],
  Pages: [91, 'Design effort'],
  'Data source': [94, 'Integration'],
  Channels: [92, 'Integration'],
  'Form fields': [90, 'Validation'],
  Features: [89, 'Build effort'],
  'File formats': [92, 'Production'],
  Audience: [91, 'Design direction'],
  Platform: [90, 'Build effort'],
  'Launch date': [80, 'Schedule'],
  Budget: [92, 'Cost'],
  'Content owner': [65, 'Dependencies'],
  Acceptance: [60, 'Sign-off'],
  Design: [52, 'Design effort'],
};
export function questions(facts: Fact[]): Question[] {
  const known = reviewed(facts);
  const disputed = new Set(facts.filter((f) => facts.some((g) => clashes(f, g))).map((f) => f.topic));
  const has = (topic: Topic) =>
    !disputed.has(topic) &&
    known.some(
      (f) =>
        f.topic === topic &&
        (f.status === 'Confirmed' ||
          !['Deliverable', 'Launch date', 'Content owner', 'Form fields', 'Features'].includes(topic)),
    );
  const q: Question[] = [];
  const kind = profile(facts);
  const urgent = facts.some(
    (f) =>
      f.topic === 'Launch date' &&
      f.status === 'Unclear' &&
      /urgent|tomorrow|today|tonight|eod/i.test(f.quote),
  );
  const ask = (topic: Topic, text: string, why: string, options?: Question['options']) => {
    if (
      !(
        topic === 'Platform' &&
        known.some(
          (f) => f.status === 'Confirmed' && f.topic === 'Technology' && /iOS|Android/i.test(f.quote),
        )
      ) &&
      !has(topic) &&
      !q.some((a) => a.topic === topic)
    ) {
      const conflict = disputed.has(topic);
      const [weight, impact] = impactWeights[topic] ?? [55, 'Scope'];
      const priority = conflict ? 120 : topic === 'Launch date' && urgent ? 98 : weight;
      q.push({ topic, text, why, options, priority, impact: conflict ? 'Conflict' : impact });
    }
  };
  for (const f of facts)
    if (disputed.has(f.topic))
      ask(
        f.topic,
        'Which instruction should we follow for ' + f.topic.toLowerCase() + '?',
        'The request contains conflicting instructions.',
      );
  ask(
    'Deliverable',
    'What should we build, and who will use it?',
    'The primary deliverable determines what to estimate.',
  );
  if (isForm(facts)) {
    const cake = known.some((f) => /\bcake\b/i.test(f.quote));
    const enquiry = known.some((f) => /\b(?:enquiry|inquiry|contact|feedback|intake)\b/i.test(f.quote));
    if (enquiry)
      ask(
        'Order confirmation',
        'Who receives each submission and how should they respond?',
        'Routing determines whether a shared inbox or a review workflow is needed.',
        [
          'Shared inbox',
          'Send each request to one address.',
          'Assigned reviewer',
          'Route requests to the right team member and track their status.',
        ],
      );
    else
      ask(
        'Order confirmation',
        cake
          ? 'Does the form reserve a cake or send a request for staff approval?'
          : 'Should submissions be confirmed instantly or reviewed by staff first?',
        'The answer determines whether we need availability checks.',
        [
          'Staff approval',
          'Route requests to a staff member. Agree who responds and how.',
          'Instant confirmation',
          'Check availability before confirming. Handle full dates and duplicate bookings.',
        ],
      );
    ask(
      'Form fields',
      'Which details must the customer provide?',
      'The fields determine validation and privacy requirements.',
      [
        'Basic details',
        'Collect contact details and validate required fields.',
        'Custom request',
        'Add options, conditional fields and additional validation.',
      ],
    );
  } else if (kind === 'Design') {
    ask(
      'Audience',
      'Who should the design reach, and where will they see it?',
      'The audience and intended use guide the creative direction.',
    );
    ask(
      'File formats',
      'Which sizes and file formats should we deliver?',
      'Print and digital assets have different production requirements.',
    );
  } else if (kind === 'Dashboard') {
    ask(
      'Data source',
      'Where will the data come from and how often should it refresh?',
      'The data connection determines integration and refresh work.',
    );
    ask(
      'Features',
      'Which metrics and filters must users see first?',
      'The metrics determine calculations and visualisations.',
    );
  } else if (kind === 'Chatbot') {
    ask(
      'Channels',
      'Where should the assistant run?',
      'Each channel needs its own delivery and testing.',
    );
    ask(
      'Data source',
      'What sources may the assistant use for answers?',
      'Approved material determines the boundaries of its responses.',
    );
    ask(
      'Features',
      'Which requests should be handed to a person?',
      'Escalation affects routing and staffing.',
    );
  } else {
    if (
      kind === 'App' &&
      !known.some((f) => f.status === 'Confirmed' && /web app|iOS|Android/i.test(f.quote))
    )
      ask(
        'Platform',
        'Which devices and operating systems must we support?',
        'Platform coverage changes the build and test plan.',
      );
    if (kind === 'Store')
      ask(
        'Payments',
        'Should customers pay online or place a request for manual processing?',
        'Checkout affects payment setup and testing.',
      );
    ask(
      'Pages',
      kind === 'App'
        ? 'Which screens make up the main user journey?'
        : kind === 'Store'
          ? 'Which product and catalogue pages are needed?'
          : known.some((f) => /landing page/i.test(f.quote))
            ? 'Which sections should the landing page contain?'
            : 'Which pages or screens should the first version include?',
      'The number of layouts affects design and build time.',
      [
        'One page',
        'Organise the content into sections on one page.',
        'Multiple pages',
        'Plan navigation, shared layouts and links between pages.',
      ],
    );
    ask(
      'Features',
      kind === 'App'
        ? 'Which actions must users complete in the app?'
        : kind === 'Store'
          ? 'How should customers find and select products?'
          : 'What must visitors be able to do at launch?',
      'A static site and an interactive service take different amounts of work.',
      [
        'Information only',
        'Present the content and contact details.',
        'Interactive service',
        'Define inputs, actions, validation and error handling.',
      ],
    );
  }
  const hint = facts.find((f) => f.topic === 'Launch date' && f.status === 'Unclear');
  ask(
    'Launch date',
    hint && hint.quote.length <= 65
      ? timingQuestion(hint.quote, isForm(facts))
      : isForm(facts)
        ? 'What date should the form go live?'
        : 'What calendar date should we plan to launch?',
    'A fixed date determines what can fit in the first release.',
    [
      'Fixed deadline',
      'Prioritise the smallest usable release and reserve time for testing.',
      'Flexible date',
      'Schedule the release after content and review are complete.',
    ],
  );
  if (kind === 'Store' || kind === 'Website')
    ask('Content owner', 'Who will provide the copy and images?', 'Missing content can block launch.');
  for (const f of facts.filter((f) => f.status === 'Unclear'))
    ask(
      f.topic,
      'Could you clarify what you mean by “' + f.quote + '”?',
      'This wording leaves room for different interpretations.',
    );
  ask(
    'Acceptance',
    'What should we check before you sign off?',
    'Agree on a concrete definition of done.',
  );
  return q.sort((a, b) => b.priority - a.priority);
}
export function readiness(facts: Fact[]) {
  const open = questions(facts);
  const kind = profile(facts);
  const essential: Topic[] = ['Deliverable', 'Launch date', 'Acceptance'];
  if (kind === 'Form') essential.push('Order confirmation', 'Form fields');
  else if (kind === 'Design') essential.push('Audience', 'File formats');
  else if (kind === 'Dashboard') essential.push('Data source', 'Features');
  else if (kind === 'Chatbot') essential.push('Channels', 'Data source', 'Features');
  else {
    essential.push('Pages', 'Features');
    if (kind !== 'App') essential.push('Content owner');
    if (kind === 'Store') essential.push('Payments');
    if (
      kind === 'App' &&
      !reviewed(facts).some((f) => f.status === 'Confirmed' && /web app/i.test(f.quote))
    )
      essential.push('Platform');
  }
  const decisions = [...new Set([...essential, ...open.map((q) => q.topic)])];
  const resolved = decisions.filter((t) => !open.some((q) => q.topic === t));
  const blockers = open.filter((q) => q.priority >= 80);
  return {
    resolved,
    decisions,
    open,
    blockers,
    kind,
    percent: Math.round((100 * resolved.length) / decisions.length),
  };
}
export function checklist(f: Fact) {
  if (f.status === 'Excluded') return 'Verify this exclusion: “' + f.quote + '”';
  switch (f.topic) {
    case 'Deliverable':
      return 'Build the ' + f.quote;
    case 'Content owner':
      return 'Check the content handoff: “' + f.quote + '”';
    case 'Form fields':
      return 'Verify required inputs: “' + f.quote + '”';
    case 'Launch date':
      return 'Check launch against ' + f.quote;
    case 'Features':
      return 'Verify ' + f.quote;
    default:
      return 'Verify ' + f.topic.toLowerCase() + ': “' + f.quote + '”';
  }
}
// Only render preset wording built from the intact quote. Free text remains private.
export function wordings(f: Fact) {
  const quoted = '“' + f.quote + '”';
  const prefix: Partial<Record<Topic, string>> = {
    Deliverable: 'Build the ',
    'Content owner': 'Client message: ',
    'Form fields': 'Required inputs: ',
    'Launch date': 'Target launch: ',
    Features: 'Include ',
    'Order confirmation': 'Submission rule: ',
  };
  return [
    f.quote,
    f.status === 'Excluded'
      ? 'Out of scope: ' + quoted
      : (prefix[f.topic] ?? 'Client request: ') + quoted,
  ];
}
export function display(f: Fact) {
  return wordings(f).find((w) => w === f.wording) ?? f.quote;
}
export function report(facts: Fact[], checked: string[], kind: 'brief' | 'list' | 'full' = 'full') {
  const active = reviewed(facts);
  const rows = active
    .filter((f) => f.status === 'Confirmed')
    .map((f) => '- ' + f.topic + ': ' + display(f));
  const exclusions = active.filter((f) => f.status === 'Excluded').map((f) => '- ' + display(f));
  const open = questions(facts).map((q) => '- ' + q.topic + ': To be confirmed');
  const tasks = active.map((f) => '- [' + (checked.includes(key(f)) ? 'x' : ' ') + '] ' + checklist(f));
  return [
    ...(kind === 'list'
      ? []
      : [
          'Project brief',
          rows.join('\n') || 'To be confirmed',
          ...(exclusions.length ? ['Excluded from scope', exclusions.join('\n')] : []),
          ...(open.length ? ['Open decisions', open.join('\n')] : []),
        ]),
    ...(kind === 'brief' ? [] : ['Delivery checklist', tasks.join('\n') || 'No confirmed work yet.']),
  ].join('\n\n');
}

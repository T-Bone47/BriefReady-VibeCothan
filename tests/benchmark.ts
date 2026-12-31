import assert from 'node:assert/strict';
import {
  extract,
  key,
  questions,
  report,
  reviewed,
  type Fact,
  type Topic,
  type Status,
} from '../src/engine';
import { pending, project, update, selection } from '../src/review';
import { verify } from '../api/review';
import { writeFileSync } from 'node:fs';

const results: { group: string; input: string; error?: string }[] = [];
const inputs = new Set<string>();
const groups = new Map<string, number>();
function run(group: string, input: string, check: (facts: Fact[]) => void) {
  assert.ok(!inputs.has(input), 'Duplicate case ' + input);
  inputs.add(input);
  groups.set(group, (groups.get(group) ?? 0) + 1);
  try {
    const facts = extract(input);
    for (const f of facts) {
      assert.ok(f.quote.length > 0);
      assert.equal(input.slice(f.start, f.start + f.quote.length), f.quote);
    }
    assert.equal(new Set(facts.map(key)).size, facts.length, 'Duplicate finding');
    check(facts);
    results.push({ group, input });
  } catch (e) {
    results.push({ group, input, error: String(e) });
  }
}
// Brackets mark the expected verbatim evidence. Every row below expects exactly one finding.
function field(group: string, topic: Topic, status: Status, rows: string) {
  for (const line of rows.trim().split('\n')) {
    const quote = line.match(/\[(.+)\]/)![1];
    const input = line.replace('[', '').replace(']', '');
    run(group, input, (facts) => {
      assert.deepEqual(
        facts.map((f) => [f.topic, f.status, f.quote]),
        [[topic, status, quote]],
      );
      const brief = report(facts, [], 'brief'),
        list = report(facts, [], 'list');
      if (status === 'Unclear') {
        assert.ok(!brief.includes(quote) && !list.includes(quote));
        assert.ok(questions(facts).some((q) => q.topic === topic));
      } else {
        assert.ok(brief.includes(quote) && list.includes(quote));
        if (status === 'Excluded')
          assert.ok(brief.includes('Excluded from scope') && list.includes('Verify this exclusion'));
      }
    });
  }
}
const yes = 'Confirmed',
  open = 'Unclear',
  no = 'Excluded';
field(
  'Deliverables',
  'Deliverable',
  yes,
  `Please build our [portfolio site].
A new [online store] for our books.
Our association needs a [landing page].
Design a [dashboard] for dispatchers.
Our team wants a [chatbot] for visitors.
We want a [bakery website].
Produce a [brochure] for our exhibition.
The project is a [web app] for teachers.
Please quote a [storefront] for musicians.
Commissioning a [logo design] for our choir.`,
);
field(
  'Form types',
  'Deliverable',
  yes,
  `We need a [cake order form].
A [salon booking form] for our stylists.
Please make a [catering enquiry form].
Build the [workshop registration form].
I need a [feedback form] for alumni.
Set up a [customer intake form].
Create a [consultation request form].
Please send an estimate for a [table reservation form].
Set up a [course sign-up form].
We want a [job application form].`,
);
field(
  'Inputs',
  'Form fields',
  yes,
  `[Collect name and phone].
[Capture the postal address].
[Fields: quantity and flavour].
[Ask for the preferred time].
[Customer must enter a delivery address].
[Form fields: address, postcode].
[Collect pickup date and quantity].
[Attendees must provide a badge name].
[Capture dietary preferences].
[Collect name, email and reference number].`,
);
field(
  'Responsibilities',
  'Content owner',
  yes,
  `[We’ll supply photos].
[We will provide the copy].
[Our team will send images] separately.
[The client will provide all content].
[You will write text] for visitors.
[We supply assets] separately.
[I’ll share our logo].
[Client will upload product photos].
[I'll deliver videos].
[We will provide copy and images].`,
);
field(
  'Scope',
  'Pages',
  yes,
  `The first version has [five pages].
Please build [2 screens].
It should be a [single-page] layout.
[Pages: Home, About, Services].
We want [Home and Contact pages].
[Sections: Intro and Pricing].
[Screens: Details, Summary].
Allow for [three screens] at launch.
I am requesting [4 pages].
Limit this to [one page].`,
);
field(
  'Features',
  'Features',
  yes,
  `Please add [search].
Integrate [live chat] for agents.
Support [shopping cart] persistence.
Visitors need [order tracking].
Add [user accounts].
The team needs [email notifications].
Show [customer reviews].
We require [inventory management].
Create a [gallery] for our artists.
Include [filters] by brand.`,
);
field(
  'Constraints',
  'Technology',
  yes,
  `Build it on [Shopify].
Please use [React].
This must support [iOS].
We prefer [TypeScript].
[Android] support is required.
We already chose [WordPress].
Use [Webflow] for delivery.
Make the layout [responsive].
The team chose [Vue].
Keep it [mobile-friendly].`,
);
field(
  'Budgets',
  'Budget',
  yes,
  `Budget is [₹50,000].
Total [USD 2500].
We have [$350] available.
Our cap is [£3,000].
Please stay within [INR 40,000].
Budget [€900].
We set aside [₹25k].
Funding: [Rs 10000].
We can spend [INR 2 lakh].
The budget is [$2,500].`,
);
field(
  'Firm launch',
  'Launch date',
  yes,
  `Launch by [2028-02-29].
Ship on [12 May 2027].
Deadline [February 17, 2028].
Publish [3rd July 2027].
Due [2027-11-30].
Go live [5 Jun 2028].
Launch no later than [19 March 2027].
Deliver by [January 1st, 2028].
Launch on [24-Sep-2027].
Public release [Apr 4, 2027].`,
);
field(
  'Relative timing',
  'Launch date',
  open,
  `Deliver [ASAP].
We need it [as soon as possible].
Launch [within three weeks].
Please ship [by Friday].
Have it done [tomorrow].
We need delivery [in 2 working days].
Release [next quarter].
Ready by [EOD].
We need this [urgently].
Ship at the [end of the month].`,
);
field(
  'Incomplete timing',
  'Launch date',
  open,
  `Due [05/06/27].
Go live [May 12].
Launch on [1 July].
Our deadline is [10/12].
Target [Apr 3].
Publish [August 23rd].
Go live [11/07/2027].
Launch [4th June].
Please ship [next Monday].
We want a [flexible deadline].`,
);
field(
  'Unreliable dates',
  'Launch date',
  open,
  `[Launch by 29 February 2027].
[Go live on 2027-04-31].
[Targeting 2027-11-10].
[The event date is 12 March 2028].
[Meeting on 14 May 2027].
[Launch by 2027-13-02].
[Release before 12 July 2027].
[Go live on 31 September 2027].
[Release around May 10, 2027].
[Launch 2027-01-00].`,
);
field(
  'Excluded payments',
  'Payments',
  no,
  `[No checkout].
[We do not need online payments].
[Exclude Stripe].
[Skip the payment gateway].
[Do not add Razorpay].
[No card processing].
[PayPal is out of scope].
[Remove checkout].
[We won't accept payments].
[Never add Stripe].`,
);
field(
  'Conditional features',
  'Features',
  open,
  `[Maybe add login].
[We might need search].
[Include filters if possible].
[Gallery is optional].
[Could we add a map?]
[Live chat is tentative].
[We may want a newsletter].
[Consider a shopping cart].
[Order tracking is for phase two].
[Perhaps add user accounts].`,
);
field(
  'Subjective language',
  'Design',
  open,
  `Keep the colours [modern].
We like [sleek] typography.
Make it [minimal].
Use a [clean] look.
Our client requested [simple] navigation.
The flow should be [intuitive].
Make it [user-friendly].
Give it a [beautiful] finish.
It should be [easy] for beginners.
Keep things [affordable].`,
);
field(
  'Approval rules',
  'Acceptance',
  yes,
  `[Done when the owner approves].
[Ready when the editor signs].
[Complete when all links work].
[Acceptance criteria: labels are readable].
[Sign off when the review ends].
[Passes when every button works].
[Done when the PDF opens].
[Ready when the client agrees].
[Acceptance criteria: exports work].
[Complete when keyboard navigation works].`,
);

const workflows: [string, string, string, string][] = [
  [
    'We need a simple cake order form ASAP. We’ll supply photos. No online payments.',
    'cake order form',
    'No online payments',
    'Order confirmation',
  ],
  ['Build a website with no checkout.', 'website', 'no checkout', 'Pages'],
  ['Please provide an order form without Stripe.', 'order form', 'without Stripe', 'Order confirmation'],
  ['Build a website with login and no payments.', 'website', 'no payments', 'Pages'],
  ['Build a mobile app. No login.', 'mobile app', 'No login', 'Pages'],
  ['A landing page with a contact form. No checkout.', 'landing page', 'No checkout', 'Pages'],
  [
    'We need a registration form. Collect name and email. No payments.',
    'registration form',
    'No payments',
    'Order confirmation',
  ],
  [
    'Design a catering enquiry form. Exclude PayPal.',
    'catering enquiry form',
    'Exclude PayPal',
    'Order confirmation',
  ],
  ['We want a web app. Pages: Home and About. No login.', 'web app', 'No login', 'Features'],
  [
    'Create a booking form. Only collect requests. No automatic reservations.',
    'booking form',
    'No automatic reservations',
    'Form fields',
  ],
];
for (const [text, item, excluded, first] of workflows)
  run('Mixed requests', text, (facts) => {
    const p = project('Review', text);
    const selected = selection(p).selected;
    assert.equal(selected[0], first);
    assert.ok(selected.length <= 3);
    assert.ok(
      facts.some((f) => f.quote === item && f.status === 'Confirmed' && f.topic === 'Deliverable'),
    );
    assert.ok(facts.some((f) => f.quote === excluded && f.status === 'Excluded'));
    assert.ok(report(facts, [], 'list').includes('Verify this exclusion: “' + excluded + '”'));
  });
for (const text of [
  'Add Stripe. No payments.',
  'No login. Add login.',
  'Launch by 15 January 2028. Launch on 2028-01-20.',
  'We have ₹20k. Budget is ₹40k.',
  'Include search. Exclude search.',
  'No checkout. Add PayPal.',
  'Add filters. No filters.',
  'Add a map. Remove the map.',
  'Deadline 2028-06-01. Deadline 3 June 2028.',
  'Include live chat. Skip live chat.',
]) {
  run('Conflicts', text, (facts) => {
    assert.equal(facts.length, 2);
    assert.equal(reviewed(facts).length, 0);
    assert.equal(questions(facts)[0].topic, facts[0].topic);
    assert.equal(report(facts, [], 'list'), 'Delivery checklist\n\nNo confirmed work yet.');
  });
}
for (const [request, reply, expected] of [
  ['Build a website ASAP.', 'Launch by 12 March 2028.', '12 March 2028'],
  ['We want a booking form.', 'Staff must approve each request.', 'Staff must approve each request'],
  ['Design a mobile app.', 'Budget is ₹25,000.', '₹25,000'],
  ['Build a modern website.', 'Pages: Home, Studio, Contact.', 'Pages: Home, Studio, Contact'],
  ['Create a cake order form.', 'Collect quantity and name.', 'Collect quantity and name'],
  ['Create a dashboard.', 'Add search.', 'search'],
  ['We need a landing page.', 'We will supply photos.', 'We will supply photos'],
  ['Make a portfolio site.', 'Use Webflow.', 'Webflow'],
  ['We need a form next week.', 'Launch by 2028-08-01.', '2028-08-01'],
  ['Build a shop website. No Stripe.', 'Add Stripe.', 'Stripe'],
])
  run('Accepted replies', request, (facts) => {
    const p = project('Test', request);
    const [f] = pending(p, reply);
    assert.equal(f?.quote, expected);
    assert.equal(f.status, 'Confirmed');
    const changed = update(p, f);
    assert.ok(report(changed.facts, [], 'list').includes(expected));
    assert.ok(!questions(changed.facts).some((q) => q.topic === f.topic));
    assert.equal(report(p.facts, []), report(facts, []));
    if (reply === 'Add Stripe.') assert.doesNotMatch(report(changed.facts, []), /No Stripe/);
  });
for (const [text, quote] of [
  ['No online payments for our store.', 'online payments'],
  ['Do not include login.', 'login'],
  ['We do not want Stripe.', 'Stripe'],
  ['No checkout on launch.', 'checkout'],
  ['Exclude the shopping cart.', 'shopping cart'],
  ['We might include a gallery.', 'gallery'],
  ['Maybe include search.', 'search'],
  ['Add filters if the owner agrees.', 'filters'],
  ['We may want live chat.', 'live chat'],
  ['Perhaps support PayPal.', 'PayPal'],
])
  run('Simulated provider guard', text, () => {
    const result = verify(text, {
      items: [
        { topic: 'Features', quote },
        { topic: 'Features', quote: 'invented feature' },
      ],
    });
    assert.equal(result.length, 1);
    assert.notEqual(result[0].status, 'Confirmed');
    assert.equal(result[0].quote, text.slice(0, -1));
    assert.ok(!report(result, []).includes('invented feature'));
  });

// Exercise complete turn transitions, not just isolated keyword matches.
function turn(
  group: string,
  input: string,
  reply: string,
  check: (p: ReturnType<typeof project>, f: Fact) => void,
) {
  run(group, input + ' → ' + reply, () => {
    const p = project('Review', input);
    const changes = pending(p, reply);
    assert.equal(changes.length, 1);
    const f = changes[0];
    assert.equal(reply.slice(f.start, f.start + f.quote.length), f.quote);
    check(p, f);
  });
}
const initial = 'Create a registration form. Collect name and email.';
for (const reply of [
  'Also collect phone number',
  'Collect pickup date too',
  'Add postcode',
  'Include company',
  'Collect a dietary preference',
  'Ask for a postal address',
  'Capture the order number',
  'Also collect quantity',
  'Add the phone field',
  'Collect a delivery note as well',
]) {
  turn('Additional fields', initial, reply, (p, f) => {
    assert.equal(f.topic, 'Form fields');
    const next = update(p, f);
    assert.deepEqual(
      reviewed(next.facts)
        .filter((x) => x.topic === 'Form fields')
        .map((x) => x.quote),
      ['Collect name and email', reply],
    );
  });
}
for (const field of [
  'name',
  'email',
  'phone',
  'address',
  'postcode',
  'quantity',
  'company',
  'zip code',
  'pickup date',
  'phone number',
]) {
  const other = field === 'name' ? 'email' : 'name';
  turn(
    'Partial removal',
    'Build a booking form. Collect ' + other + ' and ' + field + '.',
    'Remove ' + field + '.',
    (p, f) => {
      assert.equal(f.status, 'Excluded');
      const next = update(p, f);
      assert.deepEqual(
        reviewed(next.facts)
          .filter((x) => x.topic === 'Form fields' && x.status === 'Confirmed')
          .map((x) => x.quote),
        [other],
      );
      assert.match(report(next.facts, []), /Excluded from scope/);
    },
  );
}
for (const reply of [
  'Only collect phone',
  'Collect address instead',
  'Collect only quantity',
  'Collect only their postcode',
  'Only collect a name',
  'Ask for company instead',
  'Capture phone number instead',
  'Collect only a first name',
  'Collect only an email address',
  'Ask for pickup date instead',
]) {
  turn('Field replacement', initial, reply, (p, f) => {
    assert.equal(f.topic, 'Form fields');
    const after = update(p, f);
    assert.ok(report(after.facts, []).includes(reply));
    assert.doesNotMatch(report(after.facts, []), /name and email/);
  });
}
for (const [reply, date] of [
  ['Actually launch by 15 May 2027, not 10 May 2027.', '15 May 2027'],
  ['Change launch from 10 May 2027 to 2027-06-02.', '2027-06-02'],
  ['Deadline 1 July 2027 instead of 10 May 2027.', '1 July 2027'],
  ['Move delivery from 10 May 2027 to 11 May 2027.', '11 May 2027'],
  ['Go live on May 20, 2027, not 10 May 2027.', 'May 20, 2027'],
  ['Please launch by 9 September 2027 rather than 10 May 2027.', '9 September 2027'],
  ['Release on 2027-06-28 not 10 May 2027.', '2027-06-28'],
  ['Due 12th May 2027, not 10 May 2027.', '12th May 2027'],
  ['New deadline 29 February 2028, not 10 May 2027.', '29 February 2028'],
  ['Shift the deadline from 10 May 2027 to 14 Jun 2027.', '14 Jun 2027'],
]) {
  turn('Date corrections', 'Launch by 10 May 2027.', reply, (p, f) => {
    assert.equal(f.status, 'Confirmed');
    assert.equal(f.quote, date);
    const after = update(p, f);
    assert.equal(reviewed(after.facts).length, 1);
    assert.doesNotMatch(report(after.facts, []), /10 May 2027/);
  });
}
for (const input of [
  'Maybe launch by 15 May 2027, not 10 May 2027.',
  'Deadline 11 June 2027 or 12 June 2027.',
  'Launch by 31 April 2027, not 10 April 2027.',
  'Launch on 3 June 2027, not 4 June 2027?',
  'Move launch from 1 July 2027 to 10 July 2027 if approved.',
  'Delivery between 1 May 2027 and 3 May 2027.',
  'Do not launch by 15 May 2027, not 10 May 2027.',
  'Launch around 10 September 2027 instead of 1 October 2027.',
  'Meeting on 11 April 2027, not 10 April 2027.',
  'Launch 1 August 2027 or perhaps 4 August 2027.',
]) {
  run('Unsettled corrections', input, (facts) => {
    assert.ok(facts.some((x) => x.topic === 'Launch date' && x.status === 'Unclear'));
    assert.ok(!reviewed(facts).some((x) => x.topic === 'Launch date'));
  });
}
for (const noun of [
  'logo',
  'poster',
  'illustration',
  'brand identity',
  'flyer',
  'pitch deck',
  'brand kit',
  'presentation',
  'brand guidelines',
  'brochure',
]) {
  run('Creative briefs', 'Design a ' + noun + ' for a cafe. No website.', (facts) => {
    assert.ok(reviewed(facts).some((f) => f.quote === noun && f.status === 'Confirmed'));
    const topics = questions(facts).map((q) => q.topic);
    assert.deepEqual(topics.slice(0, 2), ['File formats', 'Audience']);
    assert.ok(!topics.includes('Pages'));
  });
}
for (const [input, topic, match] of [
  ['A fleet dashboard for managers.', 'Data source', 'refresh'],
  ['A dashboard. Data source: sales CSV.', 'Features', 'metrics'],
  ['Develop a coaching app.', 'Pages', 'screens'],
  ['Create an app with three screens.', 'Platform', 'devices'],
  ['Build a web app with two screens.', 'Features', 'app'],
  ['Create a store for ceramics. We need a storefront.', 'Payments', 'online'],
  ['Build a chatbot for visitors.', 'Data source', 'sources'],
  ['Make a chatbot. Data source: handbooks.', 'Channels', 'assistant'],
  ['Create an online store. No payments.', 'Pages', 'catalogue'],
  ['Create a landing page for our band.', 'Pages', 'sections'],
]) {
  run('Contextual priorities', input, (facts) => {
    const q = questions(facts)[0];
    assert.equal(q.topic, topic);
    assert.ok(q.text.includes(match));
  });
}
for (const [input, topic] of [
  ['Data source: payroll CSV', 'Data source'],
  ['Connect to the catalogue', 'Data source'],
  ['Read from our spreadsheet', 'Data source'],
  ['Channels: SMS and web', 'Channels'],
  ['Audience: new parents', 'Audience'],
  ['Target market: teachers', 'Audience'],
  ['Send SVG and PNG files', 'File formats'],
  ['Formats: print and web', 'File formats'],
  ['Platform: Android tablets', 'Platform'],
  ['Users: dispatchers', 'Audience'],
]) {
  run('Contextual answers', input, (facts) =>
    assert.ok(reviewed(facts).some((x) => x.quote === input && x.topic === topic)),
  );
}
for (const feature of [
  'search',
  'login',
  'filters',
  'live chat',
  'CSV export',
  'gallery',
  'analytics',
  'offline mode',
  'push notifications',
  'order tracking',
]) {
  turn(
    'Feature reversals',
    'Build an app. Include ' + feature + '.',
    'Remove ' + feature + '.',
    (p, f) => {
      assert.equal(f.status, 'Excluded');
      const after = reviewed(update(p, f).facts);
      assert.ok(after.includes(f));
      assert.ok(!after.some((x) => x.status === 'Confirmed' && x.quote === feature));
    },
  );
}
for (const input of [
  'Website urgently',
  'We need an app tomorrow',
  'Build an order form today',
  'Create a logo by EOD',
  'A dashboard tonight',
  'A registration form tomorrow',
  'Chatbot needed urgently',
  'A poster today',
  'A web app tonight',
  'Need a storefront by EOD',
]) {
  run('Urgent launch priority', input, (facts) => {
    assert.equal(questions(facts)[0].topic, 'Launch date');
    assert.ok(!reviewed(facts).some((x) => x.topic === 'Launch date'));
  });
}
assert.equal(results.length, 300);
for (const [group, count] of groups)
  console.log(group, results.filter((r) => r.group === group && !r.error).length + '/' + count);
const failures = results.filter((r) => r.error);
console.log('Unique regression cases:', results.length - failures.length + '/' + results.length);
for (const f of failures) console.error(f.input, f.error?.slice(0, 190));
writeFileSync(
  'validation/benchmark-results.json',
  JSON.stringify({ passed: results.length - failures.length, total: results.length, results }, null, 2) +
    '\n',
);
if (failures.length) process.exitCode = 1;

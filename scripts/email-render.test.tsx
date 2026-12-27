/**
 * Guard: order and shipping emails render to HTML and plain text.
 *
 * Why: the 2026-12 domutils advisories (GHSA-42h4-gpjh-8xhf and others) made
 * `npm audit --omit=dev` fail through @react-email/render -> html-to-text@10 ->
 * htmlparser2@10 -> domutils@3. package.json overrides htmlparser2 to ^12 for
 * html-to-text@^10 only, which mixes ESM-only domhandler 6 nodes into
 * html-to-text's CommonJS code. Live sends only render HTML (Resend makes the
 * plain-text part server-side), but this checks both so the override is safe
 * either way. Remove the override when html-to-text ships a release on
 * htmlparser2 >= 12 and @react-email/render adopts it.
 *
 * Run: npm run test:email-render
 */
import { execFileSync } from 'node:child_process';
import { render } from '@react-email/render';
import { OrderConfirmationEmail } from '../components/emails/order-confirmation-email';
import { ShippingNotificationEmail } from '../components/emails/shipping-notification-email';

let failures = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures++;
};

// Customer-controlled text, so escaping is covered too.
const tricky = 'Sam <b>"Rivera"</b> & Co';
const address = {
  name: tricky,
  address1: '1 Main St',
  address2: 'Apt 2',
  city: 'Alexandria',
  province: 'KY',
  zip: '41001',
  country: 'US',
};
const items = [
  {
    title: 'Tie-dye onesie No. 13',
    quantity: 2,
    price: '$30.00',
    variantTitle: '6-12 months',
    imageUrl: 'https://cdn.example.com/onesie.jpg',
  },
  { title: 'Tooled card wallet', quantity: 1, price: '$45.00' },
];

async function main() {
  const order = (
    <OrderConfirmationEmail
      orderNumber="1042"
      customerName={tricky}
      items={items}
      subtotal="$105.00"
      shipping="$5.00"
      tax="$6.30"
      total="$116.30"
      shippingAddress={address}
      orderStatusUrl="https://wildenflower.com/account/orders/1042"
    />
  );
  const html = await render(order);
  const text = await render(order, { plainText: true });
  check('order html renders', html.includes('1042') && html.includes('Tooled card wallet'), `${html.length} chars`);
  check('order html escapes customer text', !html.includes('<b>"Rivera"</b>') && html.includes('&amp; Co'));
  for (const want of ['1042', '$116.30', 'Tie-dye onesie No. 13', '6-12 months', 'Tooled card wallet', 'Apt 2', 'Alexandria']) {
    check(`order plain text has ${want}`, text.includes(want));
  }
  check('order plain text has no tags', !/<[a-z/]/i.test(text.split(tricky).join('')), `${text.length} chars`);

  const ship = (
    <ShippingNotificationEmail
      firstName="Sam"
      orderNumber="1042"
      trackingNumber="9400100000000000000000"
      trackingUrl="https://tools.usps.com/go/TrackConfirmAction?tLabels=9400100000000000000000"
      carrier="USPS"
      estimatedDelivery="Dec 30"
      items={items}
      shippingAddress={address}
    />
  );
  const shipHtml = await render(ship);
  const shipText = await render(ship, { plainText: true });
  check('shipping html renders', shipHtml.includes('9400100000000000000000'), `${shipHtml.length} chars`);
  for (const want of ['1042', '9400100000000000000000', 'USPS', 'Dec 30', 'Tooled card wallet', 'Apt 2']) {
    check(`shipping plain text has ${want}`, shipText.includes(want));
  }

  // tsx uses its own loader; also prove bare Node can load the chain both ways.
  const cjs = execFileSync(process.execPath, ['-e', "process.stdout.write(require('html-to-text').convert('<h1>hi</h1><p>a &amp; b</p>'))"]).toString();
  check('bare Node require() of html-to-text works', cjs.includes('HI') && cjs.includes('a & b'));
  const esm = execFileSync(process.execPath, ['--input-type=module', '-e', "import { convert } from 'html-to-text'; process.stdout.write(convert('<p>ok</p>'))"]).toString();
  check('bare Node import of html-to-text works', esm.trim() === 'ok');

  console.log(failures ? `\nFAIL — ${failures} failing check(s)` : '\nPASS — 0 failing check(s)');
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

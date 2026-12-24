/**
 * Story mode scripts. Text is editorial; every number is pulled from the ledger
 * by id at build time ({{id}} placeholders), so stories cannot drift from the data.
 * A placeholder whose id is missing renders as "[unavailable]".
 */
export interface StoryStep { highlight: string | null; kicker: string; title: string; body: string; figures?: string[] }
export interface Story { slug: string; title: string; dek: string; steps: StoryStep[]; outro: string }

export const STORIES: Story[] = [
  {
    slug: 'chocolate-bar',
    title: 'Who gets paid when you buy chocolate',
    dek: 'A bar of chocolate passes through farms, traders, grinders, factories and shops. Here is where each rupee goes, and what nobody publishes.',
    steps: [
      { highlight: null, kicker: 'Start', title: 'One bar, many hands', body: 'Think of the price as a stack. We will peel it apart one layer at a time, from the farm to the till. The split comes from a published value-chain study of a plain milk-chocolate bar; it is one well-documented example, so we label it illustrative.' },
      { highlight: 'raw-materials', kicker: 'The farm', title: 'The cocoa farmer', body: 'Cocoa farmers receive a small slice: {{choc-farmer-share-one}} of a bar\'s final value, according to ONE. The Cocoa Barometer puts the farm-gate share at {{choc-farmer-share-barometer}}. Two countries grow {{choc-origin-gh-ci-production}} of the world\'s cocoa.', figures: ['choc-farmer-share-one', 'choc-farmer-share-barometer', 'choc-origin-gh-ci-production'] },
      { highlight: 'processing', kicker: 'Grinding', title: 'Traders and grinders', body: 'Beans are exported, roasted and ground into liquor, butter and powder. In the study\'s model this adds {{choc-share-processing}} of the price.', figures: ['choc-share-processing'] },
      { highlight: 'manufacturing', kicker: 'The factory', title: 'The chocolate maker', body: 'Sugar, milk, recipe, brand and advertising: the manufacturer\'s slice is the largest single block at {{choc-share-manufacturing}}.', figures: ['choc-share-manufacturing'] },
      { highlight: 'retail', kicker: 'The shop', title: 'The retailer', body: 'Shops earn {{choc-share-retail}} once tax is taken out: rent, staff, the shelf position near the till, and profit.', figures: ['choc-share-retail'] },
      { highlight: 'taxes', kicker: 'The state', title: 'Tax', body: 'In the European example, VAT takes {{choc-share-taxes-france}}. In India, chocolate pays GST of {{choc-gst-india}}, so tax is a smaller slice here.', figures: ['choc-share-taxes-france', 'choc-gst-india'] },
      { highlight: null, kicker: 'Price shocks', title: 'When cocoa jumps', body: 'When cocoa prices rise, shelf prices can rise by more than the cocoa cost. In one documented case, the cocoa in a Milka bar cost {{choc-passthrough-milka}}, while the bar\'s retail price rose by 50 cents.', figures: ['choc-passthrough-milka'] },
    ],
    outro: 'Packaging, wholesale and brand marketing are not separated in any public study we found, so they are marked unavailable in the dossier rather than guessed.',
  },
  {
    slug: 'cotton-tshirt',
    title: 'How a basic T-shirt is priced',
    dek: 'A cotton tee crosses fields, spinning mills, sewing floors and container ships before it reaches a shop rail. The factory that sews it is paid surprisingly little.',
    steps: [
      { highlight: null, kicker: 'Start', title: 'A shirt as a stack of costs', body: 'The best-known split of a T-shirt\'s price comes from a Clean Clothes Campaign graphic, republished by Statista. It is old and one example, so we label it illustrative, and anchor it with recent trade data.' },
      { highlight: 'raw-materials', kicker: 'The field and the mill', title: 'Cotton and fabric', body: 'Materials take about {{tee-share-raw-materials}} of the shelf price. World cotton cost {{tee-cotton-price-nov2026}} in the latest month.', figures: ['tee-share-raw-materials', 'tee-cotton-price-nov2026'] },
      { highlight: 'manufacturing', kicker: 'The sewing floor', title: 'The factory', body: 'The factory\'s own margin is around {{tee-share-manufacturing}} of the shelf price. The EU paid on average {{tee-eu-import-price-2025}} per imported cotton T-shirt in 2025, and {{tee-bd-import-price-2025}} for one from Bangladesh. Garment workers\' wages are about {{tee-wages-share-retail}} of the retail price.', figures: ['tee-share-manufacturing', 'tee-eu-import-price-2025', 'tee-bd-import-price-2025', 'tee-wages-share-retail'] },
      { highlight: 'transport', kicker: 'The ship', title: 'Shipping', body: 'Transport is about {{tee-share-transport}} of the price in the graphic. Ocean shipping alone is small: NPR found about {{tee-ship-cost-npr}} to ship one shirt from Bangladesh to the US.', figures: ['tee-share-transport', 'tee-ship-cost-npr'] },
      { highlight: 'brand', kicker: 'The label', title: 'The brand', body: 'Design, marketing and profit for the brand: {{tee-share-brand}}.', figures: ['tee-share-brand'] },
      { highlight: 'retail', kicker: 'The shop', title: 'The retailer', body: 'The biggest slice, {{tee-share-retail}}, stays with the shop: rent, staff, markdowns, sales tax and profit.', figures: ['tee-share-retail'] },
      { highlight: 'taxes', kicker: 'India', title: 'GST in India', body: 'In India, a garment up to ₹2,500 pays GST of {{tee-gst-india-low}}; above that, {{tee-gst-india-high}}.', figures: ['tee-gst-india-low', 'tee-gst-india-high'] },
    ],
    outro: 'Real buying prices for T-shirts have fallen in real terms over 25 years ({{tee-real-price-erosion}}), even as costs rose, according to Public Eye and the Clean Clothes Campaign.',
  },
];

export const storyBySlug = (s: string) => STORIES.find((x) => x.slug === s);

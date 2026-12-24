/**
 * Editorial metadata for each launch object and archetype.
 * Rule: no numbers live here. Every figure comes from data/ledger/<slug>.json,
 * where it carries its label, source, quote and dates.
 */
export type ArchetypeKey =
  | 'packaged-food' | 'beverage-commodity' | 'apparel-footwear'
  | 'consumer-electronics' | 'vehicle' | 'household-durable';

export type DriverKey = 'commodity' | 'fx' | 'freight' | 'disruption';

export interface JourneyStep {
  stage: string; // a PRICE_STAGE or free label
  title: string;
  where: string; // qualitative geography
  text: string;
}

export interface ObjectMeta {
  slug: string; // must match the ledger `object` field and file name
  name: string;
  kicker: string;
  unit: string;
  archetype: ArchetypeKey;
  synonyms: string[];
  hue: string; // accent for this object's plate
  glyph: string; // svg path id used by the ObjectGlyph component
  intro: string;
  journey: JourneyStep[];
  drivers: { key: DriverKey; name: string; series?: string; explain: string }[];
  story?: boolean;
  scopeNote: string;
}

export const OBJECTS: ObjectMeta[] = [
  {
    slug: 'chocolate-bar',
    name: 'Chocolate bar',
    kicker: 'A bar of milk or dark chocolate',
    unit: 'one bar',
    archetype: 'packaged-food',
    synonyms: ['chocolate', 'choc', 'cocoa bar', 'candy bar', 'dark chocolate', 'milk chocolate', 'cocoa', 'cacao'],
    hue: '#7a3b22',
    glyph: 'bar',
    intro: 'Cocoa is grown by smallholders, fermented and dried on the farm, shipped as beans, ground into liquor, butter and powder, and only then mixed with sugar and milk by a confectioner. Most of the price is earned far from the farm.',
    journey: [
      { stage: 'raw-materials', title: 'Cocoa farm', where: 'West Africa, Latin America, South-East Asia', text: 'Pods are cut by hand, beans fermented and sun-dried. Farm-gate prices in the two largest producers are set by the state each season.' },
      { stage: 'processing', title: 'Grinding', where: 'Origin countries and Europe', text: 'Beans are roasted and ground into cocoa liquor, then pressed into butter and powder by a handful of large grinders.' },
      { stage: 'manufacturing', title: 'Confectioner', where: 'Near the consumer market', text: 'Liquor, butter, sugar and milk are conched and tempered into bars. Recipes, brand and advertising sit here.' },
      { stage: 'packaging', title: 'Wrap & pack', where: 'Factory', text: 'Foil, paper or plastic flow-wrap, then cartons and pallets.' },
      { stage: 'transport', title: 'Distribution', where: 'Road and cold chain', text: 'Chocolate melts, so warm-climate distribution needs care.' },
      { stage: 'retail', title: 'Shop shelf', where: 'Kirana stores, supermarkets, online', text: 'Retailers and distributors take a margin; impulse placement near the till is a paid-for position.' },
      { stage: 'taxes', title: 'GST', where: 'India', text: 'GST is charged on the final sale.' },
    ],
    drivers: [
      { key: 'commodity', name: 'Cocoa price', series: 'cocoa', explain: 'Cocoa beans are traded internationally in US dollars.' },
      { key: 'fx', name: 'USD/INR', explain: 'Imported cocoa products are priced in dollars.' },
      { key: 'freight', name: 'Fuel & freight', explain: 'Beans and finished bars move by sea and road.' },
      { key: 'disruption', name: 'Disruption shock', explain: 'Crop disease, weather or conflict hitting supply.' },
    ],
    story: true,
    scopeNote: 'Generic mass-market bar. Global value-chain figures; India GST.',
  },
  {
    slug: 'smartphone',
    name: 'Smartphone',
    kicker: 'A flagship phone',
    unit: 'one handset',
    archetype: 'consumer-electronics',
    synonyms: ['phone', 'mobile', 'mobile phone', 'cell phone', 'iphone', 'android', 'handset', 'cellphone'],
    hue: '#2c3e66',
    glyph: 'phone',
    intro: 'A phone is a few hundred components from dozens of countries: chips, a display, cameras, memory, a battery. Teardown analysts estimate the parts bill; everything else (assembly, software, research, marketing, logistics, retail and profit) is rarely disclosed.',
    journey: [
      { stage: 'raw-materials', title: 'Mines & refineries', where: 'Global', text: 'Copper, aluminium, cobalt, lithium, rare earths, gold and tin.' },
      { stage: 'processing', title: 'Chips & display', where: 'East Asia', text: 'Foundries make the processor and memory; panel makers make the screen.' },
      { stage: 'manufacturing', title: 'Final assembly', where: 'China, India, Vietnam', text: 'Contract manufacturers assemble and test. Assembly cost per unit is not public.' },
      { stage: 'transport', title: 'Air freight', where: 'Global', text: 'High value per kilogram means phones often fly.' },
      { stage: 'brand', title: 'Brand', where: 'Headquarters', text: 'Design, software, research, marketing and profit.' },
      { stage: 'retail', title: 'Retail & carriers', where: 'Stores and online', text: 'Retail and carrier margins vary and are not disclosed.' },
      { stage: 'taxes', title: 'Duty & GST', where: 'India', text: 'Imported phones pay basic customs duty; all phones pay GST.' },
    ],
    drivers: [
      { key: 'commodity', name: 'Copper price', series: 'copper', explain: 'A small share of materials; memory prices matter more but have no free series.' },
      { key: 'fx', name: 'USD/INR', explain: 'Components are bought in dollars.' },
      { key: 'freight', name: 'Air freight', explain: 'Phones are light and valuable, so freight is a small share.' },
      { key: 'disruption', name: 'Disruption shock', explain: 'Chip shortages and factory shutdowns.' },
    ],
    scopeNote: 'Generic flagship. Component figures are a named analyst estimate for one model, quoted as such.',
  },
  {
    slug: 'cotton-tshirt',
    name: 'Cotton T-shirt',
    kicker: 'A basic cotton tee',
    unit: 'one T-shirt',
    archetype: 'apparel-footwear',
    synonyms: ['t-shirt', 'tshirt', 't shirt', 'tee', 'tee shirt', 'cotton shirt', 'shirt', 'top', 'clothes', 'clothing'],
    hue: '#a33a2a',
    glyph: 'shirt',
    intro: 'Cotton is grown, ginned, spun, knitted, dyed, cut and sewn, usually in different places. The factory that sews it is paid very little of what you pay; most of the price is earned by brands and shops.',
    journey: [
      { stage: 'raw-materials', title: 'Cotton field', where: 'India, China, USA, Brazil', text: 'Picked by hand or machine, then ginned to separate fibre from seed.' },
      { stage: 'processing', title: 'Spinning & knitting', where: 'South Asia, China', text: 'Fibre becomes yarn, yarn becomes jersey fabric, fabric is dyed.' },
      { stage: 'manufacturing', title: 'Cut & sew', where: 'Bangladesh, India, Vietnam', text: 'Workers sew a tee in minutes. The factory-gate price is set by brand buyers.' },
      { stage: 'transport', title: 'Container ship', where: 'Ocean freight', text: 'Thousands of shirts share one container, so freight per shirt is small.' },
      { stage: 'brand', title: 'Brand', where: 'Market country', text: 'Design, marketing and profit.' },
      { stage: 'retail', title: 'Store', where: 'High street and online', text: 'Rent, staff, markdowns and profit. The largest slice.' },
      { stage: 'taxes', title: 'GST / VAT', where: 'India / EU', text: 'In India the GST rate depends on the price of the garment.' },
    ],
    drivers: [
      { key: 'commodity', name: 'Cotton price', series: 'cotton', explain: 'Raw cotton is traded globally (Cotlook A index).' },
      { key: 'fx', name: 'USD/INR', explain: 'Fabric and garments are traded in dollars.' },
      { key: 'freight', name: 'Ocean freight', explain: 'Container rates swing widely.' },
      { key: 'disruption', name: 'Disruption shock', explain: 'Factory closures, strikes, shipping-route closures.' },
    ],
    story: true,
    scopeNote: 'Generic basic tee. Value-chain split from a published European example; trade prices for EU imports; India GST.',
  },
  {
    slug: 'sneakers',
    name: 'Sneakers',
    kicker: 'A pair of branded trainers',
    unit: 'one pair',
    archetype: 'apparel-footwear',
    synonyms: ['shoes', 'shoe', 'trainers', 'running shoes', 'sports shoes', 'footwear', 'kicks', 'sneaker'],
    hue: '#3d5a3a',
    glyph: 'shoe',
    intro: 'A sneaker is foam, rubber, textile and glue assembled largely by hand. One rare published breakdown shows how a branded pair splits between the factory, the brand and the shop. It is old and from one company, so we show it as illustrative.',
    journey: [
      { stage: 'raw-materials', title: 'Rubber, foam, textile', where: 'Global', text: 'Natural and synthetic rubber, EVA foam, polyester mesh, leather.' },
      { stage: 'manufacturing', title: 'Shoe factory', where: 'Vietnam, Indonesia, China, India', text: 'Cutting, stitching, lasting and gluing; very labour-intensive.' },
      { stage: 'transport', title: 'Shipping', where: 'Ocean freight', text: 'Boxed pairs travel by container.' },
      { stage: 'brand', title: 'Brand', where: 'Headquarters', text: 'Design, athlete deals, marketing, overhead and profit.' },
      { stage: 'wholesale', title: 'Wholesale', where: 'Distributors', text: 'The brand sells to retailers at a wholesale price.' },
      { stage: 'retail', title: 'Retailer', where: 'Stores and online', text: 'The retailer earns the gap between wholesale and shelf price.' },
      { stage: 'taxes', title: 'GST', where: 'India', text: 'Footwear GST depends on the price per pair.' },
    ],
    drivers: [
      { key: 'commodity', name: 'Natural rubber', series: 'natural_rubber', explain: 'Outsoles use natural and synthetic rubber.' },
      { key: 'fx', name: 'USD/INR', explain: 'Imported pairs are priced in dollars.' },
      { key: 'freight', name: 'Ocean freight', explain: 'Bulky boxes make freight noticeable.' },
      { key: 'disruption', name: 'Disruption shock', explain: 'Factory lockdowns have delayed whole seasons.' },
    ],
    scopeNote: 'Generic branded pair. Split from one dated company presentation, shown as illustrative.',
  },
  {
    slug: 'electric-car',
    name: 'Electric car',
    kicker: 'A battery electric car',
    unit: 'one car',
    archetype: 'vehicle',
    synonyms: ['ev', 'electric vehicle', 'electric car', 'car', 'tesla', 'battery car', 'bev', 'e-car', 'vehicle'],
    hue: '#1f5c66',
    glyph: 'car',
    intro: 'The battery is the single most expensive part of an electric car, and its price per kilowatt-hour is one of the few cost figures published every year. The rest of the car\'s cost structure is not public.',
    journey: [
      { stage: 'raw-materials', title: 'Lithium, nickel, iron, copper', where: 'Australia, Chile, Indonesia, DRC, China', text: 'Mined and refined into battery-grade chemicals.' },
      { stage: 'processing', title: 'Cells', where: 'Mostly China', text: 'Cathode and anode materials become cells; LFP and NMC are the main chemistries.' },
      { stage: 'manufacturing', title: 'Pack & vehicle assembly', where: 'Global', text: 'Cells go into packs; packs, motors and body come together on the line.' },
      { stage: 'transport', title: 'Car carrier', where: 'Ro-ro ships and trucks', text: 'Cars are driven onto ships and trucks.' },
      { stage: 'retail', title: 'Dealer', where: 'Showrooms and online', text: 'Dealer margins and incentives vary.' },
      { stage: 'taxes', title: 'GST', where: 'India', text: 'Electric vehicles carry a lower GST rate than petrol cars.' },
    ],
    drivers: [
      { key: 'commodity', name: 'Aluminium price', series: 'aluminium', explain: 'Body, pack housing and wiring use aluminium and copper.' },
      { key: 'fx', name: 'USD/INR', explain: 'Cells are largely imported and priced in dollars.' },
      { key: 'freight', name: 'Freight', explain: 'Heavy, bulky goods.' },
      { key: 'disruption', name: 'Disruption shock', explain: 'Mineral export curbs, chip shortages.' },
    ],
    scopeNote: 'Generic battery electric car. Battery figures from published price surveys; the rest of the cost structure is not public.',
  },
  {
    slug: 'cup-of-coffee',
    name: 'Cup of coffee',
    kicker: 'A café cup',
    unit: 'one cup',
    archetype: 'beverage-commodity',
    synonyms: ['coffee', 'cappuccino', 'latte', 'espresso', 'filter coffee', 'cafe coffee', 'kaapi', 'americano'],
    hue: '#5a3a24',
    glyph: 'cup',
    intro: 'In a café cup, the beans are a small part of what you pay. Rent, staff, milk, the cup itself and the café\'s margin make up most of the price; the farmer\'s share is small and varies with the world coffee price.',
    journey: [
      { stage: 'raw-materials', title: 'Coffee farm', where: 'Brazil, Vietnam, Colombia, Ethiopia, India', text: 'Cherries are picked and processed (washed or natural) to green beans.' },
      { stage: 'processing', title: 'Export & roasting', where: 'Origin and consumer countries', text: 'Green beans are exported, then roasted close to the market.' },
      { stage: 'transport', title: 'Shipping', where: 'Ocean freight', text: 'Green coffee travels in bags or bulk containers.' },
      { stage: 'retail', title: 'Café', where: 'Your neighbourhood', text: 'Rent, staff, milk, cup and margin.' },
      { stage: 'taxes', title: 'GST', where: 'India', text: 'Restaurant service and roasted beans are taxed under different entries.' },
    ],
    drivers: [
      { key: 'commodity', name: 'Arabica price', series: 'coffee_arabica', explain: 'Green coffee is traded in US cents per pound.' },
      { key: 'fx', name: 'USD/INR', explain: 'Imported beans and machines are priced in dollars.' },
      { key: 'freight', name: 'Freight', explain: 'A very small share of a café cup.' },
      { key: 'disruption', name: 'Disruption shock', explain: 'Frost or drought in a major origin.' },
    ],
    scopeNote: 'Generic café cup. Farmer-share figures are global estimates.',
  },
  {
    slug: 'milk-india',
    name: 'Litre of milk',
    kicker: 'A litre of packaged milk in India',
    unit: 'one litre',
    archetype: 'packaged-food',
    synonyms: ['milk', 'doodh', 'dairy', 'toned milk', 'packet milk', 'cow milk', 'amul', 'litre of milk'],
    hue: '#4a6075',
    glyph: 'milk',
    intro: 'India\'s dairy cooperatives collect milk from millions of small farmers twice a day. Cooperatives say the farmer receives most of the consumer\'s rupee, an unusually high share, but that is a self-reported claim.',
    journey: [
      { stage: 'raw-materials', title: 'Village farmer', where: 'Across rural India', text: 'Small herds; milk is poured at the village collection centre, tested for fat and paid for.' },
      { stage: 'processing', title: 'Chilling & dairy plant', where: 'District dairies', text: 'Chilled, pasteurised, standardised and packed.' },
      { stage: 'packaging', title: 'Pouch', where: 'Dairy plant', text: 'Plastic pouches or cartons.' },
      { stage: 'transport', title: 'Cold chain', where: 'Overnight trucks', text: 'Delivered to distributors before dawn.' },
      { stage: 'retail', title: 'Milk booth & shop', where: 'Your street', text: 'Small distributor and retailer commissions.' },
      { stage: 'taxes', title: 'GST', where: 'India', text: 'Fresh milk is exempt from GST.' },
    ],
    drivers: [
      { key: 'commodity', name: 'Fodder & feed', explain: 'No free monthly fodder series is used; enter your own change.' },
      { key: 'fx', name: 'USD/INR', explain: 'Barely relevant: Indian milk is almost entirely domestic.' },
      { key: 'freight', name: 'Diesel & transport', explain: 'Daily collection and distribution runs on diesel.' },
      { key: 'disruption', name: 'Disruption shock', explain: 'Heatwaves, disease outbreaks among cattle.' },
    ],
    scopeNote: 'India only. Farmer-share figure is a cooperative\'s own claim.',
  },
  {
    slug: 'cooking-oil-india',
    name: 'Litre of cooking oil',
    kicker: 'Palm, soybean or sunflower oil in India',
    unit: 'one litre',
    archetype: 'packaged-food',
    synonyms: ['cooking oil', 'edible oil', 'palm oil', 'soybean oil', 'sunflower oil', 'refined oil', 'vegetable oil', 'oil', 'tel'],
    hue: '#9a7a12',
    glyph: 'oil',
    intro: 'India imports most of its edible oil, so the price of your litre depends on world palm, soy and sunflower prices, the rupee, and import duties that the government changes often. It is the clearest example of policy moving a price.',
    journey: [
      { stage: 'raw-materials', title: 'Plantations & fields', where: 'Indonesia, Malaysia, Argentina, Brazil, Russia, Ukraine', text: 'Palm fruit, soybeans and sunflower seed.' },
      { stage: 'processing', title: 'Crushing', where: 'Origin countries', text: 'Seeds and fruit are crushed into crude oil.' },
      { stage: 'transport', title: 'Tanker to India', where: 'Indian Ocean, Black Sea', text: 'Crude oil arrives at Indian ports.' },
      { stage: 'taxes', title: 'Customs duty', where: 'Indian port', text: 'Basic customs duty, cess and surcharge are charged on import; refined oil pays more than crude.' },
      { stage: 'manufacturing', title: 'Refining & packing', where: 'Indian refineries', text: 'Crude oil is refined, bottled or pouched.' },
      { stage: 'retail', title: 'Shop', where: 'Kirana stores, supermarkets', text: 'Distributor and retailer margins.' },
    ],
    drivers: [
      { key: 'commodity', name: 'Palm oil price', series: 'palm_oil', explain: 'Crude palm oil is the most imported edible oil.' },
      { key: 'fx', name: 'USD/INR', explain: 'Imports are paid in dollars; a weaker rupee raises costs directly.' },
      { key: 'freight', name: 'Tanker freight', explain: 'Sea freight to Indian ports.' },
      { key: 'disruption', name: 'Disruption shock', explain: 'Export bans by producers, war in the Black Sea.' },
    ],
    scopeNote: 'India only. Duties and GST from government notifications.',
  },
];

export interface ArchetypeMeta {
  key: ArchetypeKey;
  name: string;
  examples: string[];
  synonyms: string[];
  stages: { stage: string; name: string; what: string; why: string }[];
  closest: string[];
  drivers: string[];
}

const commonTail = [
  { stage: 'transport', name: 'Transport', what: 'Freight by sea, air or road', why: 'Freight rates are public as indices, but the cost per item depends on packing density and route, which brands do not disclose.' },
  { stage: 'wholesale', name: 'Wholesale & distribution', what: 'Distributors and wholesalers', why: 'Margins vary by channel and are rarely published.' },
  { stage: 'retail', name: 'Retail', what: 'Shop rent, staff, markdowns and margin', why: 'Retailers report company-wide margins, not per product.' },
  { stage: 'taxes', name: 'Taxes', what: 'GST/VAT and any import duty', why: 'Rates are public, but they depend on the exact tariff code and price, so we only state them for curated objects.' },
];

export const ARCHETYPES: ArchetypeMeta[] = [
  {
    key: 'packaged-food', name: 'Packaged food',
    examples: ['biscuits', 'instant noodles', 'chips', 'bread', 'ketchup'],
    synonyms: ['biscuit', 'biscuits', 'cookies', 'noodles', 'maggi', 'chips', 'crisps', 'bread', 'ketchup', 'cereal', 'snack', 'snacks', 'jam', 'butter', 'cheese', 'paneer', 'rice', 'atta', 'flour', 'sugar', 'pasta', 'ghee', 'curd', 'yoghurt', 'ice cream', 'namkeen', 'sauce', 'food'],
    stages: [
      { stage: 'raw-materials', name: 'Farm ingredients', what: 'Grain, oil, sugar, dairy, salt', why: 'Commodity prices are public; the recipe and quantities of a specific product are not.' },
      { stage: 'manufacturing', name: 'Processing & factory', what: 'Mixing, baking, frying, packing lines', why: 'Factory costs are internal to manufacturers.' },
      { stage: 'packaging', name: 'Packaging', what: 'Films, cartons, labels', why: 'Packaging cost per unit is not disclosed.' },
      { stage: 'brand', name: 'Brand & marketing', what: 'Advertising, trade promotions, profit', why: 'Reported at company level only.' },
      ...commonTail,
    ],
    closest: ['chocolate-bar', 'cooking-oil-india', 'milk-india'],
    drivers: ['Grain, sugar and vegetable-oil prices', 'Fuel and freight', 'Packaging (plastics follow crude oil)', 'GST changes'],
  },
  {
    key: 'beverage-commodity', name: 'Beverages',
    examples: ['tea', 'juice', 'soft drinks', 'beer'],
    synonyms: ['tea', 'chai', 'green tea', 'juice', 'soda', 'cola', 'soft drink', 'beer', 'wine', 'water', 'bottled water', 'energy drink', 'drink', 'beverage', 'matcha', 'cocoa drink'],
    stages: [
      { stage: 'raw-materials', name: 'Crop', what: 'Tea leaf, fruit, sugar, barley', why: 'Auction or commodity prices exist for some crops; product recipes are private.' },
      { stage: 'processing', name: 'Processing & bottling', what: 'Withering, brewing, blending, bottling', why: 'Plant costs are internal.' },
      { stage: 'packaging', name: 'Packaging', what: 'Bottles, cans, cartons, tea bags', why: 'Often a large share for cheap drinks, but rarely published.' },
      { stage: 'brand', name: 'Brand & marketing', what: 'Advertising and profit', why: 'Company-level only.' },
      ...commonTail,
    ],
    closest: ['cup-of-coffee', 'milk-india'],
    drivers: ['Crop prices', 'Sugar price', 'Aluminium and plastics for packaging', 'Fuel and freight'],
  },
  {
    key: 'apparel-footwear', name: 'Apparel & footwear',
    examples: ['jeans', 'saree', 'hoodie', 'socks', 'sandals'],
    synonyms: ['jeans', 'denim', 'saree', 'sari', 'kurta', 'hoodie', 'jacket', 'dress', 'socks', 'sandals', 'slippers', 'chappal', 'boots', 'heels', 'trousers', 'pants', 'sweater', 'underwear', 'cap', 'hat', 'bag', 'handbag', 'apparel', 'fashion', 'polo', 'shorts', 'leggings'],
    stages: [
      { stage: 'raw-materials', name: 'Fibre & leather', what: 'Cotton, polyester, wool, leather, rubber', why: 'Fibre prices are public; the yardage and quality in a garment are not.' },
      { stage: 'processing', name: 'Yarn, fabric, dyeing', what: 'Spinning, weaving or knitting, finishing', why: 'Mill prices are private contracts.' },
      { stage: 'manufacturing', name: 'Cut, make & trim', what: 'Sewing and assembly', why: 'Factory-gate prices are set in private buyer contracts; trade statistics give averages only.' },
      { stage: 'brand', name: 'Brand', what: 'Design, marketing, profit', why: 'Company-level only.' },
      ...commonTail,
    ],
    closest: ['cotton-tshirt', 'sneakers'],
    drivers: ['Cotton and polyester prices', 'Wages in producing countries', 'Ocean freight', 'Exchange rates'],
  },
  {
    key: 'consumer-electronics', name: 'Consumer electronics',
    examples: ['laptop', 'earbuds', 'TV', 'smartwatch', 'tablet'],
    synonyms: ['laptop', 'computer', 'pc', 'tablet', 'ipad', 'tv', 'television', 'earbuds', 'headphones', 'earphones', 'speaker', 'bluetooth speaker', 'smartwatch', 'watch', 'camera', 'console', 'playstation', 'charger', 'power bank', 'router', 'monitor', 'keyboard', 'mouse', 'gadget', 'electronics'],
    stages: [
      { stage: 'raw-materials', name: 'Metals & minerals', what: 'Copper, aluminium, lithium, rare earths, gold', why: 'Metal prices are public; the content per device is rarely disclosed.' },
      { stage: 'processing', name: 'Components', what: 'Chips, memory, display, battery', why: 'Teardown estimates exist for a few flagship devices, mostly behind paywalls.' },
      { stage: 'manufacturing', name: 'Assembly & test', what: 'Contract manufacturing', why: 'Per-unit assembly fees are confidential.' },
      { stage: 'brand', name: 'Brand, software & R&D', what: 'Design, software, patents, marketing, profit', why: 'Company-level only.' },
      ...commonTail,
    ],
    closest: ['smartphone'],
    drivers: ['Memory and chip prices', 'Exchange rates', 'Import duty', 'Air freight'],
  },
  {
    key: 'vehicle', name: 'Vehicles',
    examples: ['scooter', 'motorbike', 'bicycle', 'petrol car'],
    synonyms: ['scooter', 'e-scooter', 'electric scooter', 'bike', 'motorbike', 'motorcycle', 'bicycle', 'cycle', 'petrol car', 'diesel car', 'truck', 'bus', 'auto', 'rickshaw', 'tractor', 'suv', 'hybrid'],
    stages: [
      { stage: 'raw-materials', name: 'Steel, aluminium, plastics', what: 'Body, chassis, interior', why: 'Material content per model is not disclosed.' },
      { stage: 'processing', name: 'Components', what: 'Engine or motor, battery, electronics, tyres', why: 'Supplier contracts are private.' },
      { stage: 'manufacturing', name: 'Assembly', what: 'Body shop, paint, final assembly', why: 'Plant costs are internal.' },
      { stage: 'brand', name: 'Brand & R&D', what: 'Engineering, warranty, marketing, profit', why: 'Company-level only.' },
      ...commonTail,
    ],
    closest: ['electric-car'],
    drivers: ['Steel and aluminium prices', 'Battery prices (for EVs)', 'Exchange rates', 'Tax rates by fuel type'],
  },
  {
    key: 'household-durable', name: 'Household durables',
    examples: ['fridge', 'washing machine', 'ceiling fan', 'mattress', 'sofa'],
    synonyms: ['fridge', 'refrigerator', 'washing machine', 'washer', 'fan', 'ceiling fan', 'ac', 'air conditioner', 'microwave', 'mixer', 'grinder', 'iron', 'kettle', 'mattress', 'sofa', 'chair', 'table', 'furniture', 'bed', 'cooker', 'pressure cooker', 'appliance', 'bulb', 'led bulb', 'cupboard', 'geyser'],
    stages: [
      { stage: 'raw-materials', name: 'Steel, copper, plastics, wood', what: 'Body, motor windings, foam', why: 'Material content per product is not disclosed.' },
      { stage: 'processing', name: 'Components', what: 'Compressors, motors, controllers', why: 'Supplier prices are private.' },
      { stage: 'manufacturing', name: 'Assembly', what: 'Factory assembly and testing', why: 'Internal to manufacturers.' },
      { stage: 'brand', name: 'Brand, warranty & service', what: 'After-sales service, marketing, profit', why: 'Company-level only.' },
      ...commonTail,
    ],
    closest: ['smartphone', 'electric-car'],
    drivers: ['Copper, steel and aluminium prices', 'Exchange rates', 'Freight', 'GST rates'],
  },
];

export const objectBySlug = (slug: string) => OBJECTS.find((o) => o.slug === slug);
export const archetypeByKey = (key: string) => ARCHETYPES.find((a) => a.key === key);

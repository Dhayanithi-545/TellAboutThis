export const REPO = 'https://github.com/Dhayanithi-545/TellAboutThis';
export const ISSUE_REQUEST = `${REPO}/issues/new?template=request-product.yml`;
export const ISSUE_CORRECTION = `${REPO}/issues/new?template=correction.yml`;
/** Optional contact email for corrections/requests (set PUBLIC_CONTACT_EMAIL at build). */
export const CONTACT_EMAIL = (import.meta.env.PUBLIC_CONTACT_EMAIL as string | undefined) ?? '';

/** Coarse family for grouping product groups on the categories index. */
export const FAMILY: [RegExp, string][] = [
  [/chocolate|dairy|oil|bakery|biscuit|snack|sugar|grain|meat|packaged/, 'Food'],
  [/tea|coffee|drink|beverage|alcohol/, 'Beverages'],
  [/apparel|textile|footwear|leather|jewel|watch/, 'Clothing & accessories'],
  [/phone|computer|electronic|batter|electrical|medical/, 'Electronics'],
  [/vehicle|two-wheeler|bicycle|tyre/, 'Vehicles'],
  [/appliance|furniture|wood|utensil|metal|glass|ceramic|plastic|paint|paper|printing|toys|soap|cosmetic/, 'Home & everyday goods'],
  [/cement|petroleum|pharma|tobacco/, 'Materials, fuel & health'],
];
export const familyOf = (id: string) => FAMILY.find(([re]) => re.test(id))?.[1] ?? 'Other';

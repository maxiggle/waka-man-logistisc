// Company contact and bank details shown to customers. Edit them here only.

export const BUSINESS_PHONE = { display: "0911 588 0937", href: "tel:+2349115880937" } as const;

export const OFFICE_ADDRESS =
  "Destiny Plaza, opposite Watgo Filling Station, Okutukutu, by the Express";

/**
 * Display only. A transfer here never marks a delivery as paid — only a
 * verified Paystack payment does (src/server/payments.ts), and that is what
 * creates the confirmation code. Don't offer it as a way to pay for a
 * delivery booked in the app.
 */
export const BANK_ACCOUNT = {
  name: "The Wakaman Logistics",
  number: "5367202288",
  bank: "Moniepoint",
} as const;

/** The customer site. The admin screens also run on admin.wakaman.xyz, so links out of them need the full address. */
export const SITE_ORIGIN = "https://www.wakaman.xyz";

/** Where riders sign up and work. The mobile app loads this address (capacitor.config.ts). */
export const DRIVER_ORIGIN = "https://driver.wakaman.xyz";

export function isDriverAddress(hostname: string): boolean {
  return hostname === "driver.wakaman.xyz" || hostname === "driver.localhost";
}

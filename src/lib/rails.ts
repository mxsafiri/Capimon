/**
 * The markets CAPX runs on, and where the rails are meant to reach.
 *
 * `live` markets trade on CAPX today. The rest are the ambition: Africa's
 * other exchanges, which the copy presents as where the rails go next, never
 * as markets anyone can buy on yet. Coordinates are the exchange's city, for
 * the globe.
 */
export type RailMarket = { code: string; name: string; city: string; at: [number, number]; live: boolean };

export const RAILS: RailMarket[] = [
  { code: "DSE", name: "Dar es Salaam Stock Exchange", city: "Dar es Salaam", at: [-6.79, 39.21], live: true },
  { code: "US", name: "US equities", city: "New York", at: [40.71, -74.0], live: true },
  { code: "NSE", name: "Nairobi Securities Exchange", city: "Nairobi", at: [-1.29, 36.82], live: false },
  { code: "NGX", name: "Nigerian Exchange", city: "Lagos", at: [6.52, 3.38], live: false },
  { code: "JSE", name: "Johannesburg Stock Exchange", city: "Johannesburg", at: [-26.2, 28.05], live: false },
  { code: "EGX", name: "Egyptian Exchange", city: "Cairo", at: [30.04, 31.24], live: false },
  { code: "GSE", name: "Ghana Stock Exchange", city: "Accra", at: [5.6, -0.19], live: false },
  { code: "CSE", name: "Casablanca Stock Exchange", city: "Casablanca", at: [33.57, -7.59], live: false },
];

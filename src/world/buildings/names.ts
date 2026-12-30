import type { Point } from "../map/parse.ts";

/** Coordinates are metres from the Caltex circle. The wall index follows the shell's oriented outline. */
export interface ShopName {
  osmId: number;
  name: string;
  malayalam?: string;
  category: string;
  wall: readonly [buildingId: number, index: number];
  point: Point;
}

export const SHOP_NAMES: readonly ShopName[] = [
  // The room behind this door is invented, so the name is too.
  { osmId: 5168639807, name: "Sunday Meals", category: "Restaurant", wall: [1130886743, 2], point: { x: 21.5, z: 44.5 } },
  { osmId: 5168673853, name: "Lakshmi Medical Supplies", category: "Pharmacy", wall: [1061452991, 9], point: { x: 19.2, z: 99.4 } },
  { osmId: 5168799143, name: "Federal Bank", category: "ATM", wall: [924858637, 20], point: { x: 85.3, z: 83.9 } },
  { osmId: 9524071968, name: "Cocktail Juice Corner", category: "Juice shop", wall: [1130887029, 1], point: { x: -37.0, z: 122.9 } },
  { osmId: 5168774228, name: "Kerala State Electricity Board", malayalam: "വൈദ്യുതി ഭവനം", category: "Electricity office", wall: [9720630, 2], point: { x: 80.2, z: -81.7 } },
  { osmId: 5168775547, name: "State Bank of India", category: "Bank", wall: [1130887114, 3], point: { x: 36.1, z: -56.7 } },
  { osmId: 5168977545, name: "Federal Bank ATM", category: "ATM", wall: [1130886714, 1], point: { x: 47.1, z: -7.5 } },
  { osmId: 5170685549, name: "Shuchitva Mission Office", category: "Government office", wall: [532563629, 16], point: { x: -55.5, z: 17.9 } },
  { osmId: 9530666543, name: "Milma", category: "Dairy", wall: [9237571, 2], point: { x: 56.3, z: 63.2 } },
  { osmId: 10732441100, name: "Kannur Library", category: "Library", wall: [884260855, 2], point: { x: 36.1, z: -115.1 } },
  { osmId: 10743785560, name: "District Tourism Promotion Council Kannur", category: "Government office", wall: [1130887217, 1], point: { x: 3.9, z: -65.9 } },
  { osmId: 10743963182, name: "Village Office Kannur 2", category: "Government office", wall: [1130887075, 2], point: { x: 7.0, z: -108.4 } },
  { osmId: 10743984231, name: "village office kannur1", category: "Government office", wall: [1130886969, 4], point: { x: 6.8, z: -101.6 } },
  { osmId: 10743998499, name: "Labour Court Kannur", category: "Government office", wall: [7651707, 3], point: { x: -62.6, z: -88.0 } },
  { osmId: 532563629, name: "Civil Station", malayalam: "കണ്ണൂർ സിവിൽ സ്റ്റേഷൻ", category: "Government office", wall: [532563629, 22], point: { x: -113.6910, z: 49.0323 } },
  { osmId: 532658608, name: "Indian Oil", category: "Fuel station", wall: [1130886714, 1], point: { x: 40.5845, z: -10.5653 } },
  { osmId: 799286817, name: "caltex milma booth", category: "Booth", wall: [799286817, 0], point: { x: 25.5240, z: -86.0929 } },
  { osmId: 1382333130, name: "Kannankandy E-store", malayalam: "കണ്ണങ്കണ്ടി ഇ-സ്റ്റോർ", category: "Building", wall: [1382333130, 3], point: { x: 101.5621, z: 3.3637 } },
  { osmId: 884260855, name: "Indian Coffee House", category: "Hotel", wall: [884260855, 1], point: { x: 39.8692, z: -112.5662 } },
  { osmId: 7502643858, name: "Ali's", category: "Hotel", wall: [924858637, 18], point: { x: 95.16, z: 93.66 } },
  { osmId: 5170685546, name: "Wheat House", category: "Restaurant", wall: [1061453047, 1], point: { x: -36.65, z: 134.09 } },
  { osmId: 5170685548, name: "Raravi's Restaurant", category: "Restaurant", wall: [1061453043, 1], point: { x: 24.95, z: 135.39 } },
  { osmId: 5170685547, name: "Bank of India", category: "Bank", wall: [1061453040, 0], point: { x: 48.03, z: 133.33 } },
  { osmId: 5168685898, name: "Al Orabi Travel & Tourism", category: "Travel agency", wall: [9142543, 0], point: { x: -69.44, z: 124.01 } },
];

/** The map shell is replaced by the detailed corner model. Coordinates here are local to it. */
export const CORNER_SHOP: ShopName & { local: readonly [number, number, number] } = {
  osmId: 7502643820, name: "Sheen Bakery", category: "Bakery",
  wall: [532550301, 1], point: { x: 8.2574, z: 35.2399 },
  local: [-6.69, 3.32, -5.675],
};

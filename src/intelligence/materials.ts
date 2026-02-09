import { MaterialRef, MaterialType } from '../core/types';

/** Retailer product info. */
export interface RetailerProduct {
  sku: string;
  name: string;
  retailer: 'lowes' | 'home-depot';
  price: number;
  unitCoverage: number; // square metres per unit
  inStock: boolean;
  url?: string;
}

/** Material with retailer data. */
export interface CatalogMaterial extends MaterialRef {
  products: RetailerProduct[];
  estimatedCost: number; // for the room area
  coverageNeeded: number; // square metres
}

/**
 * Built-in material catalog with retailer product mappings.
 *
 * In production this would integrate with Lowe's / Home Depot APIs
 * for real-time SKU availability and pricing.
 */
const MATERIAL_CATALOG: Record<MaterialType, RetailerProduct[]> = {
  'marble-brick': [
    {
      sku: 'MB-001-WHT',
      name: 'Carrara White Marble Brick Tile 12x24',
      retailer: 'lowes',
      price: 12.99,
      unitCoverage: 0.186, // per tile
      inStock: true,
    },
    {
      sku: 'MB-002-GRY',
      name: 'Calacatta Grey Marble Brick 6x24',
      retailer: 'home-depot',
      price: 14.49,
      unitCoverage: 0.093,
      inStock: true,
    },
  ],
  'persian-tile': [
    {
      sku: 'PT-010-BLU',
      name: 'Moroccan Blue Persian Pattern 8x8',
      retailer: 'lowes',
      price: 8.99,
      unitCoverage: 0.041,
      inStock: true,
    },
    {
      sku: 'PT-011-TRQ',
      name: 'Isfahan Turquoise Ceramic Tile 12x12',
      retailer: 'home-depot',
      price: 6.49,
      unitCoverage: 0.093,
      inStock: true,
    },
  ],
  hardwood: [
    {
      sku: 'HW-100-OAK',
      name: 'White Oak Engineered Hardwood',
      retailer: 'lowes',
      price: 4.29,
      unitCoverage: 0.186,
      inStock: true,
    },
    {
      sku: 'HW-101-WAL',
      name: 'American Walnut Solid Hardwood',
      retailer: 'home-depot',
      price: 5.99,
      unitCoverage: 0.186,
      inStock: true,
    },
  ],
  carpet: [
    {
      sku: 'CP-200-BEI',
      name: 'Plush Beige Residential Carpet',
      retailer: 'lowes',
      price: 2.49,
      unitCoverage: 0.093,
      inStock: true,
    },
  ],
  drywall: [
    {
      sku: 'DW-300-STD',
      name: '4x8 Standard Drywall Panel',
      retailer: 'home-depot',
      price: 12.98,
      unitCoverage: 2.973,
      inStock: true,
    },
  ],
  concrete: [
    {
      sku: 'CN-400-MIX',
      name: '80lb Concrete Mix',
      retailer: 'lowes',
      price: 6.47,
      unitCoverage: 0.037, // approx per bag at 4" thick
      inStock: true,
    },
  ],
  glass: [
    {
      sku: 'GL-500-TMP',
      name: 'Tempered Glass Panel 24x36',
      retailer: 'home-depot',
      price: 89.99,
      unitCoverage: 0.557,
      inStock: true,
    },
  ],
  metal: [
    {
      sku: 'MT-600-ALU',
      name: 'Brushed Aluminum Sheet 24x48',
      retailer: 'lowes',
      price: 42.99,
      unitCoverage: 0.743,
      inStock: true,
    },
  ],
  custom: [],
};

/**
 * Look up products for a material type.
 */
export function getProducts(type: MaterialType): RetailerProduct[] {
  return MATERIAL_CATALOG[type] ?? [];
}

/**
 * Estimate material cost for a given area.
 */
export function estimateCost(
  type: MaterialType,
  areaSqM: number,
  preferredRetailer?: 'lowes' | 'home-depot',
): { product: RetailerProduct; unitsNeeded: number; totalCost: number } | null {
  let products = MATERIAL_CATALOG[type] ?? [];

  if (preferredRetailer) {
    products = products.filter((p) => p.retailer === preferredRetailer);
  }

  // Pick cheapest in-stock product
  const available = products.filter((p) => p.inStock);
  if (available.length === 0) return null;

  available.sort((a, b) => a.price / a.unitCoverage - b.price / b.unitCoverage);
  const best = available[0];

  const unitsNeeded = Math.ceil(areaSqM / best.unitCoverage);
  return {
    product: best,
    unitsNeeded,
    totalCost: unitsNeeded * best.price,
  };
}

/**
 * Build a catalog material with cost estimates for a specific room.
 */
export function buildCatalogMaterial(
  material: MaterialRef,
  roomAreaSqM: number,
): CatalogMaterial {
  const products = getProducts(material.type);
  const estimate = estimateCost(material.type, roomAreaSqM);

  return {
    ...material,
    products,
    estimatedCost: estimate?.totalCost ?? 0,
    coverageNeeded: roomAreaSqM,
  };
}

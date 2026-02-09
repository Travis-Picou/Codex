import { getProducts, estimateCost, buildCatalogMaterial } from './materials';
import { MaterialRef } from '../core/types';

describe('materials', () => {
  describe('getProducts', () => {
    it('returns products for marble-brick', () => {
      const products = getProducts('marble-brick');
      expect(products.length).toBeGreaterThan(0);
      expect(products[0].sku).toBeDefined();
    });

    it('returns products for persian-tile', () => {
      const products = getProducts('persian-tile');
      expect(products.length).toBeGreaterThan(0);
    });

    it('returns empty array for custom', () => {
      const products = getProducts('custom');
      expect(products).toHaveLength(0);
    });
  });

  describe('estimateCost', () => {
    it('estimates cost for hardwood flooring', () => {
      const result = estimateCost('hardwood', 20);
      expect(result).not.toBeNull();
      expect(result!.unitsNeeded).toBeGreaterThan(0);
      expect(result!.totalCost).toBeGreaterThan(0);
    });

    it('filters by retailer', () => {
      const result = estimateCost('marble-brick', 10, 'lowes');
      expect(result).not.toBeNull();
      expect(result!.product.retailer).toBe('lowes');
    });

    it('returns null for custom material', () => {
      const result = estimateCost('custom', 10);
      expect(result).toBeNull();
    });
  });

  describe('buildCatalogMaterial', () => {
    it('builds catalog material with cost estimate', () => {
      const ref: MaterialRef = {
        id: 'mat-1',
        name: 'Test Floor',
        type: 'hardwood',
        color: '#8B7355',
        properties: { roughness: 0.6, metalness: 0 },
      };
      const catalog = buildCatalogMaterial(ref, 25);
      expect(catalog.estimatedCost).toBeGreaterThan(0);
      expect(catalog.coverageNeeded).toBe(25);
      expect(catalog.products.length).toBeGreaterThan(0);
    });
  });
});

import { getProductsForSale } from '@/lib/shopify-helpers';
import ProductCard from '@/components/product-card';
import type { ShopifyProduct } from '@/types/shopify';

interface RelatedProductsProps {
  productType: string;
  currentProductId: string;
  tags: string[];
}

export default async function RelatedProducts({
  productType,
  currentProductId,
  tags,
}: RelatedProductsProps) {
  let products: ShopifyProduct[] = [];

  try {
    // Try to get related products by product type
    const query = productType
      ? `product_type:${productType}`
      : tags.length > 0
        ? `tag:${tags[0]}`
        : '';

    // Pages past sold pieces until 4 for sale (not this one) are found.
    products = await getProductsForSale(
      { query: query || undefined, sortKey: 'BEST_SELLING' },
      4,
      p => p.id !== currentProductId
    );
  } catch (error) {
    console.error('Error fetching related products:', error);
    products = [];
  }

  // If no related products found, try to get best sellers
  if (products.length === 0) {
    try {
      products = await getProductsForSale(
        { sortKey: 'BEST_SELLING' },
        4,
        p => p.id !== currentProductId
      );
    } catch (error) {
      console.error('Error fetching best sellers:', error);
      products = [];
    }
  }

  if (products.length === 0) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {products.map(product => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}

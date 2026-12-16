import { ShopifyOrder } from '@/types/shopify';

import Price from '@/components/price';

interface OrderListProps {
    orders: ShopifyOrder[];
}

export default function OrderList({ orders }: OrderListProps) {
    if (orders.length === 0) {
        return (
            <div className="text-center py-8 bg-neutral-200 rounded-lg">
                <p className="text-neutral-600">You haven&apos;t placed any orders yet.</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {orders.map((order) => (
                <div key={order.id} className="bg-white border border-neutral-300 rounded-lg overflow-hidden">
                    <div className="bg-neutral-200 px-6 py-4 border-b border-neutral-300 flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <p className="font-semibold text-earth">
                                Order #{order.orderNumber}
                            </p>
                            <p className="text-sm text-neutral-600">
                                {new Date(order.processedAt).toLocaleDateString()}
                            </p>
                        </div>
                        <div className="text-right">
                            <p className="font-semibold text-earth">
                                <Price amount={order.totalPrice.amount} currencyCode={order.totalPrice.currencyCode} />
                            </p>
                            <div className="flex gap-2 text-sm mt-1">
                                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${order.financialStatus === 'PAID' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                                    }`}>
                                    {order.financialStatus}
                                </span>
                                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${order.fulfillmentStatus === 'FULFILLED' ? 'bg-primary-100 text-primary-800' : 'bg-neutral-200 text-earth'
                                    }`}>
                                    {order.fulfillmentStatus}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="px-6 py-4">
                        <ul className="divide-y divide-neutral-300">
                            {order.lineItems.edges.map(({ node: item }, index) => (
                                <li key={index} className="py-2 flex justify-between text-sm">
                                    <span className="text-neutral-600">
                                        {item.quantity}x {item.title}
                                    </span>
                                    <span className="text-earth font-medium">
                                        <Price amount={item.originalTotalPrice.amount} currencyCode={item.originalTotalPrice.currencyCode} />
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            ))}
        </div>
    );
}

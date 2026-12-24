import { OrderHistoryPanel } from '../../components/OrderHistoryPanel'

export function DealerOrdersPage() {
  return <div><p className="text-xs font-extrabold uppercase tracking-wider text-[#f16a3b]">Purchase history</p><h1 className="mt-1 text-3xl font-extrabold text-[#17283d]">My Orders</h1><p className="mt-2 text-sm text-slate-500">Only orders placed by your approved dealer account are shown here.</p>
    <OrderHistoryPanel testId="dealer-orders-page" emptyTestId="dealer-orders-empty" detailsTestId="dealer-order-details" emptyMessage="No dealer orders yet." orderLabel="Dealer order" />
  </div>
}

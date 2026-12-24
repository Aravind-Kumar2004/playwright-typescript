import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'

export function AdminCustomersPage() {
  const { users } = useAuth()
  const customers = users.filter((user) => user.role === 'CUSTOMER')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = customers.find((customer) => customer.id === selectedId)
  return <div data-testid="admin-customers-page"><p className="text-xs font-extrabold uppercase tracking-wider text-[#f16a3b]">Accounts</p><h1 className="mt-1 text-3xl font-extrabold text-[#17283d]">Customers</h1><p className="mt-2 text-sm text-slate-500">View customer contact details.</p>
    <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white"><table className="w-full min-w-[40rem] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400"><tr><th className="px-5 py-3">Customer</th><th className="px-5 py-3">Email</th><th className="px-5 py-3">Phone</th><th className="px-5 py-3">Details</th></tr></thead><tbody>{customers.map((customer) => <tr key={customer.id} data-testid={`customer-row-${customer.id}`} className="border-t border-slate-100"><td className="px-5 py-4 font-bold text-[#17283d]">{customer.fullName}</td><td className="px-5 py-4 text-slate-600">{customer.email}</td><td className="px-5 py-4 text-slate-600">{customer.phone}</td><td className="px-5 py-4"><button type="button" data-testid={`view-customer-${customer.id}`} onClick={() => setSelectedId(selectedId === customer.id ? null : customer.id)} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-[#17283d]">{selectedId === customer.id ? 'Close' : 'View details'}</button></td></tr>)}</tbody></table>{customers.length === 0 && <p className="p-8 text-center text-slate-500">No customer accounts registered.</p>}</div>
    {selected && <section data-testid="customer-details" className="mt-5 rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-extrabold text-[#17283d]">{selected.fullName}</h2><div className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2"><p>Email: {selected.email}</p><p>Phone: {selected.phone}</p><p>Account ID: {selected.id}</p><p>Account type: {selected.role}</p></div></section>}
  </div>
}

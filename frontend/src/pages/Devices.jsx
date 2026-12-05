import { useEffect, useState } from "react";
import { api } from "../api";
import { LoadingState, ErrorState, InlineError } from "../components/AsyncState";

export default function Devices() {
  const [devices, setDevices] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState({ serial_number: "", model: "", product_type: "", customer_id: "" });
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");

  // After a save or delete, refresh in the background so the list stays on
  // screen instead of being swapped for the full-page loading state.
  const load = async ({ background = false } = {}) => {
    if (!background) {
      setLoading(true);
      setError(null);
    }
    try {
      const [d, c] = await Promise.all([api.get("/devices"), api.get("/customers")]);
      setDevices(d);
      setCustomers(c);
    } catch (e) {
      const message = e.message || String(e);
      if (background) {
        setActionError(`Your change was saved, but the list could not be refreshed. ${message}`);
      } else {
        setError(message);
      }
    } finally {
      if (!background) setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  if (loading) return <LoadingState message="Loading devices…" />;
  if (error) return <ErrorState error={error} onRetry={() => load()} />;

  const handleSubmit = async () => {
    setActionError(null);
    if (!form.serial_number.trim()) {
      setActionError("Serial number is required.");
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await api.put(`/devices/${editing}`, form);
      } else {
        await api.post("/devices", form);
      }
      setForm({ serial_number: "", model: "", product_type: "", customer_id: "" });
      setEditing(null);
      setShowForm(false);
      await load({ background: true });
    } catch (e) {
      setActionError(e.message || String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (d) => {
    setForm({ serial_number: d.serial_number, model: d.model || "", product_type: d.product_type || "", customer_id: d.customer_id || "" });
    setEditing(d.id);
    setActionError(null);
    setShowForm(true);
  };

  const getCustomerName = (id) => customers.find(c => c.id === id)?.name || "—";
  const normalizedQuery = query.trim().toLowerCase();
  const filteredDevices = devices.filter((device) => {
    const customer = customers.find((item) => item.id === device.customer_id);
    return [
      device.serial_number,
      device.model,
      device.product_type,
      customer?.name,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(normalizedQuery);
  });

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-2xl font-bold">Devices</h2>
        <button
          onClick={() => { setShowForm(!showForm); setEditing(null); setActionError(null); setForm({ serial_number: "", model: "", product_type: "", customer_id: "" }); }}
          className="self-start bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 sm:self-auto"
        >
          {showForm ? "Cancel" : "+ New Device"}
        </button>
      </div>

      <InlineError error={actionError} />

      {showForm && (
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h3 className="font-semibold mb-4">{editing ? "Edit Device" : "New Device"}</h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="text-sm text-gray-600">Serial Number *</label>
              <input className="w-full border rounded px-3 py-2 mt-1 text-sm" value={form.serial_number}
                onChange={e => setForm({ ...form, serial_number: e.target.value })} />
            </div>
            <div>
              <label className="text-sm text-gray-600">Model</label>
              <input className="w-full border rounded px-3 py-2 mt-1 text-sm" value={form.model}
                onChange={e => setForm({ ...form, model: e.target.value })} />
            </div>
            <div>
              <label className="text-sm text-gray-600">Product Type</label>
              <input className="w-full border rounded px-3 py-2 mt-1 text-sm" value={form.product_type}
                onChange={e => setForm({ ...form, product_type: e.target.value })} />
            </div>
            <div>
              <label className="text-sm text-gray-600">Customer</label>
              <select className="w-full border rounded px-3 py-2 mt-1 text-sm" value={form.customer_id}
                onChange={e => setForm({ ...form, customer_id: e.target.value })}>
                <option value="">— None —</option>
                {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <button onClick={handleSubmit} disabled={saving}
            className="mt-4 bg-green-600 text-white px-6 py-2 rounded hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50">
            {saving ? "Saving…" : editing ? "Update" : "Create"}
          </button>
        </div>
      )}

      <div className="mb-2">
        <label htmlFor="device-search" className="sr-only">Search devices</label>
        <input
          id="device-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search serial numbers, models, product types, or customers"
          className="w-full border bg-white px-3 py-2 text-sm"
        />
      </div>

      <p className="mb-2 text-xs text-gray-500" aria-live="polite">
        Showing {filteredDevices.length} of {devices.length} devices
      </p>

      <div className="bg-white rounded-lg shadow overflow-x-auto">
        <table className="w-full min-w-[680px] text-sm">
          <thead className="bg-gray-50 text-gray-600 uppercase text-xs">
            <tr>
              {["Serial Number", "Model", "Product Type", "Customer", "Actions"].map(h => (
                <th key={h} className="px-4 py-3 text-left">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredDevices.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-gray-400">
                  {devices.length === 0 ? "No devices yet" : "No devices match this search"}
                </td>
              </tr>
            ) : filteredDevices.map(d => (
              <tr key={d.id} className="border-t hover:bg-gray-50">
                <td className="px-4 py-3 font-mono font-medium">{d.serial_number}</td>
                <td className="px-4 py-3 text-gray-600">{d.model || "—"}</td>
                <td className="px-4 py-3 text-gray-600">{d.product_type || "—"}</td>
                <td className="px-4 py-3 text-gray-600">{getCustomerName(d.customer_id)}</td>
                <td className="px-4 py-3">
                  <button disabled={saving} onClick={() => handleEdit(d)} className="text-blue-600 hover:underline mr-2 disabled:opacity-50">Edit</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

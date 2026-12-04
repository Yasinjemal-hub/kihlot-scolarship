import { useEffect, useState } from 'react';
import { Check, X, RefreshCw } from 'lucide-react';
import { apiFetch } from '../api';

export default function EngagementsSection({ onReviewed }) {
  const [items, setItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [pointsMap, setPointsMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load(status = statusFilter) {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch(`/engagements?status=${encodeURIComponent(status)}`);
      setItems(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(statusFilter);
  }, [statusFilter]);

  async function handleReview(id, status) {
    try {
      const points = status === 'APPROVED' ? Number(pointsMap[id] ?? 10) : 0;
      await apiFetch(`/engagements/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ status, points }),
      });
      await load(statusFilter);
      if (onReviewed) onReviewed();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">Engagement Evaluation</h2>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="">All</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
          <button
            onClick={() => load(statusFilter)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-slate-500">Loading submissions...</div>
      ) : error ? (
        <div className="p-6 text-sm text-red-600">{error}</div>
      ) : items.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">
          No engagement submissions found.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider border-b border-slate-200">
                <th className="py-3 px-4">Participant</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Content</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Points (0-30)</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">
                      {item.participant?.firstName || 'Participant'}
                    </div>
                    <div className="text-xs text-slate-500">
                      {item.participant?.username ? `@${item.participant.username}` : '-'}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs font-medium text-slate-700">{item.type}</td>
                  <td className="py-3 px-4 max-w-xs truncate text-slate-700" title={item.content}>
                    {item.content}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                        item.status === 'APPROVED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : item.status === 'REJECTED'
                          ? 'bg-red-50 text-red-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    {item.status === 'PENDING' ? (
                      <input
                        type="number"
                        min="0"
                        max="30"
                        value={pointsMap[item.id] ?? 10}
                        onChange={(e) =>
                          setPointsMap((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        className="w-20 px-2 py-1 rounded border border-slate-300 text-sm"
                      />
                    ) : (
                      <span className="font-medium">{item.score}</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right space-x-2">
                    {item.status === 'PENDING' ? (
                      <>
                        <button
                          onClick={() => handleReview(item.id, 'APPROVED')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          onClick={() => handleReview(item.id, 'REJECTED')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Reject
                        </button>
                      </>
                    ) : (
                      <span className="text-xs text-slate-400">Reviewed</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

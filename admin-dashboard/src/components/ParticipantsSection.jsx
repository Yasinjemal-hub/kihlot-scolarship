import { useEffect, useState } from 'react';
import { Search, UserCheck, UserX } from 'lucide-react';
import { apiFetch } from '../api';

export default function ParticipantsSection() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load(q = search) {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch(`/participants?search=${encodeURIComponent(q)}`);
      setItems(data.items || []);
      setTotal(data.total || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load('');
  }, []);

  async function toggleEligibility(id, nextEligible) {
    try {
      await apiFetch(`/participants/${id}/eligibility`, {
        method: 'PATCH',
        body: JSON.stringify({ isEligible: nextEligible }),
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Participant Management</h2>
          <p className="text-xs text-slate-500">{total} total registered</p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            load(search);
          }}
          className="flex items-center gap-2"
        >
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, @user, code..."
              className="pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 cursor-pointer"
          >
            Search
          </button>
        </form>
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-slate-500">Loading participants...</div>
      ) : error ? (
        <div className="p-6 text-sm text-red-600">{error}</div>
      ) : items.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">No participants found.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider border-b border-slate-200">
                <th className="py-3 px-4">Participant</th>
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Verified Ref</th>
                <th className="py-3 px-4">Eng. Pts</th>
                <th className="py-3 px-4">Verified</th>
                <th className="py-3 px-4">Eligibility</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">
                      {p.firstName || 'Participant'} {p.lastName || ''}
                    </div>
                    <div className="text-xs text-slate-500">
                      {p.username ? `@${p.username}` : `ID: ${p.telegramId}`}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-700">
                    {p.referralCode}
                  </td>
                  <td className="py-3 px-4">{p.verifiedReferrals}</td>
                  <td className="py-3 px-4">{p.engagementPoints}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                        p.isVerified
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {p.isVerified ? 'Verified' : 'Pending'}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                        p.isEligible
                          ? 'bg-indigo-50 text-indigo-700'
                          : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {p.isEligible ? 'Eligible' : 'Disqualified'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => toggleEligibility(p.id, !p.isEligible)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                        p.isEligible
                          ? 'bg-red-50 text-red-700 hover:bg-red-100'
                          : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      {p.isEligible ? (
                        <>
                          <UserX className="w-3.5 h-3.5" /> Disqualify
                        </>
                      ) : (
                        <>
                          <UserCheck className="w-3.5 h-3.5" /> Restore
                        </>
                      )}
                    </button>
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

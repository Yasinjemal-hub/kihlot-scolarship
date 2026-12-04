import { useEffect, useState } from 'react';
import { Award, Lock, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../api';

export default function WinnersSection({ onUpdated }) {
  const [competition, setCompetition] = useState(null);
  const [winners, setWinners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch('/winners');
      setCompetition(data.competition);
      setWinners(data.winners || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleFreeze() {
    if (!window.confirm('Freeze competition records now?')) return;
    setMessage('');
    try {
      await apiFetch('/competition', {
        method: 'PATCH',
        body: JSON.stringify({ freezeRecords: true }),
      });
      setMessage('Competition records frozen.');
      await load();
      if (onUpdated) onUpdated();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleFinalize() {
    if (!window.confirm('Finalize winners and mark competition COMPLETED?')) return;
    setMessage('');
    try {
      await apiFetch('/winners/finalize', {
        method: 'POST',
        body: JSON.stringify({ competitionId: competition?.id }),
      });
      setMessage('Competition finalized and winners locked.');
      await load();
      if (onUpdated) onUpdated();
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading winners...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-500" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">Final Winner Management</h2>
              <p className="text-xs text-slate-500">
                Top {competition?.winnerCount ?? 2} eligible participants by final score
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleFreeze}
              disabled={competition?.status === 'FROZEN' || competition?.status === 'COMPLETED'}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 text-white text-xs font-medium hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              Freeze Records
            </button>
            <button
              onClick={handleFinalize}
              disabled={competition?.status === 'COMPLETED'}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Finalize Winners
            </button>
          </div>
        </div>

        {error && <div className="mb-4 text-sm text-red-600">{error}</div>}
        {message && <div className="mb-4 text-sm text-emerald-600">{message}</div>}

        {winners.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            No eligible winners available yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {winners.map((w) => (
              <div
                key={w.participantId}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-semibold text-indigo-600 uppercase">
                    Winner #{w.rank}
                  </div>
                  <div className="text-base font-bold text-slate-900">
                    {w.firstName || 'Participant'} {w.username ? `(@${w.username})` : ''}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Referrals: {w.verifiedReferrals} • Referral Pts: {w.referralScore} •
                    Engagement Pts: {w.engagementScore}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-slate-900">{w.finalScore}</div>
                  <div className="text-xs text-slate-500">/ 100</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

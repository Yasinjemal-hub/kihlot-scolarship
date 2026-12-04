import { Trophy, RefreshCw } from 'lucide-react';

export default function LeaderboardSection({ leaderboard, loading, error, onRefresh }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="p-5 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-amber-500" />
          <h2 className="text-base font-semibold text-slate-900">Referral Leaderboard</h2>
        </div>
        <button
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-slate-500">Loading leaderboard...</div>
      ) : error ? (
        <div className="p-6 text-sm text-red-600">{error}</div>
      ) : leaderboard.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">
          No eligible participants on the leaderboard yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider border-b border-slate-200">
                <th className="py-3 px-4">Rank</th>
                <th className="py-3 px-4">Participant</th>
                <th className="py-3 px-4">Verified Referrals</th>
                <th className="py-3 px-4">Referral (70)</th>
                <th className="py-3 px-4">Engagement (30)</th>
                <th className="py-3 px-4">Final Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leaderboard.map((row) => (
                <tr key={row.participantId} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-semibold text-slate-900">#{row.rank}</td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">
                      {row.firstName || 'Participant'}
                    </div>
                    {row.username && (
                      <div className="text-xs text-slate-500">@{row.username}</div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-700">{row.verifiedReferrals}</td>
                  <td className="py-3 px-4 text-indigo-600 font-medium">{row.referralScore}</td>
                  <td className="py-3 px-4 text-emerald-600 font-medium">
                    {row.engagementScore}
                  </td>
                  <td className="py-3 px-4 font-bold text-slate-900">{row.finalScore}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

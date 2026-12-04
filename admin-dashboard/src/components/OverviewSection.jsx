import { Users, UserPlus, UserCheck, Share2, Clock, Target, RefreshCw } from 'lucide-react';

export default function OverviewSection({ overview, leaderboard, loading, error, onRefresh }) {
  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-28 bg-white rounded-xl border border-slate-200" />
          ))}
        </div>
        <div className="h-32 bg-white rounded-xl border border-slate-200" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-xl text-red-700 flex items-center justify-between">
        <span>{error}</span>
        <button
          onClick={onRefresh}
          className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700"
        >
          Retry
        </button>
      </div>
    );
  }

  const stats = overview?.stats || {};
  const competition = overview?.competition;
  const topFive = (leaderboard || []).slice(0, 5);

  const cards = [
    {
      label: 'Total Subscribers',
      value: stats.totalSubscribers ?? 0,
      icon: Users,
      color: 'text-indigo-600 bg-indigo-50',
    },
    {
      label: 'New Subscribers (24h)',
      value: stats.newSubscribers ?? 0,
      icon: UserPlus,
      color: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Registered Participants',
      value: stats.totalParticipants ?? 0,
      icon: UserCheck,
      color: 'text-sky-600 bg-sky-50',
    },
    {
      label: 'Verified Referrals',
      value: stats.verifiedReferrals ?? 0,
      icon: Share2,
      color: 'text-violet-600 bg-violet-50',
    },
    {
      label: 'Pending Engagements',
      value: stats.pendingSubmissions ?? 0,
      icon: Clock,
      color: 'text-amber-600 bg-amber-50',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Overview Statistics</h2>
          <p className="text-sm text-slate-500">
            {competition ? competition.name : 'No active competition found'}
          </p>
        </div>
        <button
          onClick={onRefresh}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  {card.label}
                </span>
                <div className={`p-2 rounded-lg ${card.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-bold text-slate-900">
                {Number(card.value).toLocaleString()}
              </div>
            </div>
          );
        })}
      </div>

      {/* Competition Progress */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-indigo-600" />
            <h3 className="text-base font-semibold text-slate-900">Competition Progress</h3>
          </div>
          <span className="text-sm font-medium text-slate-700">
            {(stats.verifiedReferrals ?? 0).toLocaleString()} /{' '}
            {(stats.subscriberTarget ?? 0).toLocaleString()} verified referrals (
            {stats.progressPercent ?? 0}%)
          </span>
        </div>
        <div className="w-full h-3.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-indigo-600 rounded-full transition-all duration-500"
            style={{ width: `${Math.min(100, stats.progressPercent ?? 0)}%` }}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
          <span>
            Status:{' '}
            <strong className="text-slate-800">{competition?.status || 'N/A'}</strong>
          </span>
          <span>
            Registration:{' '}
            <strong className="text-slate-800">
              {competition?.registrationOpen ? 'Open' : 'Closed'}
            </strong>
          </span>
          <span>
            Winner Slots:{' '}
            <strong className="text-slate-800">{competition?.winnerCount ?? 2}</strong>
          </span>
        </div>
      </div>

      {/* Score Breakdown Chart */}
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Top 5 Score Breakdown
            </h3>
            <p className="text-xs text-slate-500">
              Referral Score (max 70) + Engagement Score (max 30)
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-indigo-600 inline-block" /> Referral
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-emerald-500 inline-block" /> Engagement
            </span>
          </div>
        </div>

        {topFive.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            No ranked participants yet.
          </p>
        ) : (
          <div className="space-y-3">
            {topFive.map((row) => (
              <div key={row.participantId} className="space-y-1">
                <div className="flex justify-between text-xs font-medium text-slate-700">
                  <span>
                    #{row.rank} {row.firstName || 'Participant'}{' '}
                    {row.username ? `(@${row.username})` : ''}
                  </span>
                  <span>{row.finalScore} / 100</span>
                </div>
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex">
                  <div
                    className="bg-indigo-600 h-full"
                    style={{ width: `${Math.min(70, row.referralScore)}%` }}
                    title={`Referral: ${row.referralScore}`}
                  />
                  <div
                    className="bg-emerald-500 h-full"
                    style={{ width: `${Math.min(30, row.engagementScore)}%` }}
                    title={`Engagement: ${row.engagementScore}`}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

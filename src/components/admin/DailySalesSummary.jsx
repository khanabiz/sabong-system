import React from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { format } from 'date-fns';

export default function DailySalesSummary() {
  const { data: archives = [] } = useQuery({
    queryKey: ['archives'],
    queryFn: () => base44.entities.FightArchive.list('-event_date', 200),
    refetchInterval: 10000,
  });

  const today = format(new Date(), 'yyyy-MM-dd');
  const todayArchives = archives.filter(a => a.event_date === today);

  const todayPool   = todayArchives.reduce((s, a) => s + (a.total_pool || 0), 0);
  const todayHouse  = todayArchives.reduce((s, a) => s + (a.house_cut || 0), 0);
  const todayPayout = todayArchives.reduce((s, a) => s + (a.total_payout || 0), 0);
  const todayBets   = todayArchives.reduce((s, a) => s + (a.bet_count || 0), 0);
  const meronWins   = todayArchives.filter(a => a.winner === 'meron').length;
  const walaWins    = todayArchives.filter(a => a.winner === 'wala').length;
  const drawCount   = todayArchives.filter(a => a.winner === 'draw').length;
  const cancelled   = todayArchives.filter(a => a.winner === 'cancelled').length;
  const bayongCount = todayArchives.filter(a => a.bayong_triggered).length;

  const stat = (label, value, color = 'text-foreground') => (
    <div className="bg-secondary/30 rounded-lg p-4 text-center">
      <p className="font-heading text-[10px] tracking-widest text-muted-foreground mb-1">{label}</p>
      <p className={`font-heading text-xl font-bold ${color}`}>{value}</p>
    </div>
  );

  return (
    <Card className="p-6 bg-card border-border">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-heading text-lg font-bold tracking-wider text-primary">TODAY'S SUMMARY</h2>
        <span className="text-xs text-muted-foreground font-heading">{format(new Date(), 'MMMM d, yyyy')}</span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 mb-4">
        {stat('FIGHTS', todayArchives.length)}
        {stat('TOTAL POOL', `₱${todayPool.toLocaleString()}`, 'text-primary')}
        {stat('HOUSE CUT', `₱${todayHouse.toLocaleString()}`, 'text-yellow-400')}
        {stat('PAID OUT', `₱${todayPayout.toLocaleString()}`, 'text-green-400')}
        {stat('TOTAL BETS', todayBets)}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-center">
          <p className="font-heading text-[10px] text-red-400 tracking-widest">MERON WINS</p>
          <p className="font-heading text-2xl font-bold text-red-400">{meronWins}</p>
        </div>
        <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 text-center">
          <p className="font-heading text-[10px] text-blue-400 tracking-widest">WALA WINS</p>
          <p className="font-heading text-2xl font-bold text-blue-400">{walaWins}</p>
        </div>
        <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3 text-center">
          <p className="font-heading text-[10px] text-green-400 tracking-widest">DRAWS</p>
          <p className="font-heading text-2xl font-bold text-green-400">{drawCount}</p>
        </div>
        <div className="bg-gray-500/10 border border-gray-500/20 rounded-lg p-3 text-center">
          <p className="font-heading text-[10px] text-gray-400 tracking-widest">CANCELLED</p>
          <p className="font-heading text-2xl font-bold text-gray-400">{cancelled}</p>
        </div>
        <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-3 text-center">
          <p className="font-heading text-[10px] text-yellow-400 tracking-widest">🎰 BAYONG</p>
          <p className="font-heading text-2xl font-bold text-yellow-400">{bayongCount}</p>
        </div>
      </div>

      {todayArchives.length === 0 && (
        <p className="text-center text-muted-foreground text-sm py-4 font-heading">No fights completed today yet</p>
      )}
    </Card>
  );
}
import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { format } from 'date-fns';

export default function OperatorReport() {
  const [search, setSearch] = useState('');
  const [selectedOp, setSelectedOp] = useState(null);

  const { data: operators = [] } = useQuery({
    queryKey: ['operators'],
    queryFn: () => base44.entities.Operator.list(),
  });

  const { data: bets = [] } = useQuery({
    queryKey: ['bets-all'],
    queryFn: () => base44.entities.Bet.list('-created_date', 2000),
    refetchInterval: 10000,
  });

  const { data: archives = [] } = useQuery({
    queryKey: ['archives'],
    queryFn: () => base44.entities.FightArchive.list('-created_date', 200),
  });

  const today = format(new Date(), 'yyyy-MM-dd');

  const opStats = operators
    .filter(op => !search || op.name?.toLowerCase().includes(search.toLowerCase()) || op.username?.toLowerCase().includes(search.toLowerCase()))
    .map(op => {
      const opBets = bets.filter(b => b.operator_id === op.id);
      const todayBets = opBets.filter(b => b.created_date?.startsWith(today));
      const totalBetAmount = opBets.reduce((s, b) => s + (b.amount || 0), 0);
      const totalPaidOut = opBets.filter(b => b.status === 'paid').reduce((s, b) => s + (b.payout || 0), 0);
      const wonBets = opBets.filter(b => b.status === 'won' || b.status === 'paid').length;
      const lostBets = opBets.filter(b => b.status === 'lost').length;
      const todayAmount = todayBets.reduce((s, b) => s + (b.amount || 0), 0);
      const commission = totalBetAmount * ((op.commission_rate || 0) / 100);
      return { op, opBets, todayBets, totalBetAmount, totalPaidOut, wonBets, lostBets, todayAmount, commission };
    });

  const selectedStats = selectedOp ? opStats.find(s => s.op.id === selectedOp) : null;

  return (
    <div className="space-y-6">
      <Card className="p-6 bg-card border-border">
        <h2 className="font-heading text-lg font-bold tracking-wider mb-4 text-primary">OPERATOR REPORT</h2>
        <Input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search operator..."
          className="bg-background mb-4 max-w-xs"
        />

        {/* Summary table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                {['OPERATOR', 'TERMINAL', 'STATUS', 'CREDITS', 'TOTAL BETS', 'TODAY BETS', 'WON', 'LOST', 'COMMISION', 'LOADED'].map(h => (
                  <th key={h} className="py-2 px-3 text-[10px] font-heading tracking-wider text-muted-foreground whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {opStats.map(({ op, totalBetAmount, todayAmount, wonBets, lostBets, commission }) => (
                <tr
                  key={op.id}
                  onClick={() => setSelectedOp(selectedOp === op.id ? null : op.id)}
                  className={`border-b border-border/50 cursor-pointer hover:bg-secondary/20 transition-colors ${selectedOp === op.id ? 'bg-primary/5' : ''}`}
                >
                  <td className="py-2 px-3 font-heading font-bold">{op.name}</td>
                  <td className="py-2 px-3 text-xs text-muted-foreground">{op.terminal_id}</td>
                  <td className="py-2 px-3">
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-heading ${op.status === 'active' ? 'bg-green-500/20 text-green-400' : 'bg-muted text-muted-foreground'}`}>
                      {op.status?.toUpperCase()}
                    </span>
                  </td>
                  <td className={`py-2 px-3 font-heading font-bold ${(op.credit_balance||0) < 500 ? 'text-red-400' : 'text-green-400'}`}>₱{(op.credit_balance||0).toLocaleString()}</td>
                  <td className="py-2 px-3 font-heading">₱{totalBetAmount.toLocaleString()}</td>
                  <td className="py-2 px-3 font-heading text-yellow-400">₱{todayAmount.toLocaleString()}</td>
                  <td className="py-2 px-3 font-heading text-green-400">{wonBets}</td>
                  <td className="py-2 px-3 font-heading text-red-400">{lostBets}</td>
                  <td className="py-2 px-3 font-heading text-primary">₱{commission.toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
                  <td className="py-2 px-3 font-heading text-blue-400">₱{(op.loaded_total||0).toLocaleString()}</td>
                </tr>
              ))}
              {opStats.length === 0 && (
                <tr><td colSpan={10} className="py-8 text-center text-muted-foreground text-sm">No operators found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Detailed bet history for selected operator */}
      {selectedStats && (
        <Card className="p-6 bg-card border-border">
          <h3 className="font-heading font-bold tracking-wider mb-1 text-primary">{selectedStats.op.name} — BET HISTORY</h3>
          <p className="text-xs text-muted-foreground mb-4">@{selectedStats.op.username} · {selectedStats.op.terminal_id}</p>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            {[
              { label: 'TOTAL VOLUME', value: `₱${selectedStats.totalBetAmount.toLocaleString()}`, color: 'text-yellow-400' },
              { label: 'TOTAL PAID OUT', value: `₱${selectedStats.totalPaidOut.toLocaleString()}`, color: 'text-green-400' },
              { label: 'COMMISSION EARNED', value: `₱${selectedStats.commission.toLocaleString(undefined, { maximumFractionDigits: 0 })}`, color: 'text-primary' },
              { label: 'CURRENT CREDITS', value: `₱${(selectedStats.op.credit_balance||0).toLocaleString()}`, color: (selectedStats.op.credit_balance||0) < 500 ? 'text-red-400' : 'text-green-400' },
            ].map(s => (
              <div key={s.label} className="bg-secondary/20 rounded-lg p-3 text-center">
                <p className="text-[10px] font-heading tracking-wider text-muted-foreground">{s.label}</p>
                <p className={`font-heading font-bold text-lg ${s.color}`}>{s.value}</p>
              </div>
            ))}
          </div>

          <div className="max-h-64 overflow-auto space-y-1">
            {selectedStats.opBets.slice(0, 100).map(b => (
              <div key={b.id} className="flex items-center justify-between p-2 bg-secondary/20 rounded text-xs">
                <span className="font-mono text-muted-foreground truncate w-32">{b.ticket_number}</span>
                <span className="font-heading">Fight #{b.fight_number}</span>
                <span className={`font-heading font-bold ${b.side === 'meron' ? 'text-red-400' : b.side === 'wala' ? 'text-blue-400' : 'text-green-400'}`}>{b.side?.toUpperCase()}</span>
                <span>₱{(b.amount||0).toLocaleString()}</span>
                <span className={`font-heading ${b.status === 'won' ? 'text-green-400' : b.status === 'lost' ? 'text-red-400' : b.status === 'paid' ? 'text-muted-foreground' : 'text-yellow-400'}`}>{b.status?.toUpperCase()}</span>
                {b.payout > 0 && <span className="text-primary">₱{b.payout.toLocaleString()}</span>}
                <span className="text-muted-foreground">{b.created_date ? format(new Date(b.created_date), 'MM/dd HH:mm') : ''}</span>
              </div>
            ))}
            {selectedStats.opBets.length === 0 && <p className="text-center text-muted-foreground py-4 text-sm">No bets</p>}
          </div>
        </Card>
      )}
    </div>
  );
}
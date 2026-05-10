import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Trash2, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { logAction } from '@/lib/auditLog';

export default function BulkVoidPanel({ operator }) {
  const [selectedFightId, setSelectedFightId] = useState('');
  const [selectedSide, setSelectedSide] = useState('all');
  const [voiding, setVoiding] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const queryClient = useQueryClient();

  const { data: fights = [] } = useQuery({
    queryKey: ['fights'],
    queryFn: () => base44.entities.Fight.list('-created_date', 50),
  });

  const { data: bets = [] } = useQuery({
    queryKey: ['bets'],
    queryFn: () => base44.entities.Bet.list('-created_date', 500),
  });

  const activeFights = fights.filter(f => ['open', 'last_call', 'closed', 'fight'].includes(f.status));
  const selectedFight = fights.find(f => f.id === selectedFightId);

  const filteredBets = bets.filter(b => {
    if (b.fight_id !== selectedFightId) return false;
    if (selectedSide !== 'all' && b.side !== selectedSide) return false;
    return b.status === 'active';
  });

  const totalVoidAmount = filteredBets.reduce((s, b) => s + (b.amount || 0), 0);

  const doVoid = async () => {
    if (!selectedFightId || filteredBets.length === 0 || voiding) return;
    setVoiding(true);
    for (const bet of filteredBets) {
      await base44.entities.Bet.update(bet.id, { status: 'cancelled', payout: bet.amount });
    }
    // Update fight totals
    if (selectedFight) {
      const updates = {};
      if (selectedSide === 'all' || selectedSide === 'meron') updates.total_meron_bets = 0;
      if (selectedSide === 'all' || selectedSide === 'wala') updates.total_wala_bets = 0;
      if (selectedSide === 'all' || selectedSide === 'draw') updates.total_draw_bets = 0;
      await base44.entities.Fight.update(selectedFightId, updates);
    }
    await logAction({
      action: 'BULK_VOID', operator,
      description: `Voided ${filteredBets.length} bets (${selectedSide}) on Fight #${selectedFight?.fight_number} — ₱${totalVoidAmount.toLocaleString()}`,
      fightNumber: selectedFight?.fight_number, amount: totalVoidAmount, severity: 'critical',
    });
    queryClient.invalidateQueries({ queryKey: ['bets'] });
    queryClient.invalidateQueries({ queryKey: ['fights'] });
    toast.success(`Voided ${filteredBets.length} bets — ₱${totalVoidAmount.toLocaleString()} refunded`);
    setVoiding(false);
    setConfirm(false);
    setSelectedFightId('');
    setSelectedSide('all');
  };

  return (
    <Card className="p-6 bg-card border-border space-y-4">
      <h2 className="font-heading text-lg font-bold tracking-wider text-destructive flex items-center gap-2">
        <Trash2 className="w-5 h-5" /> BULK VOID BETS
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <p className="font-heading text-xs tracking-wider text-muted-foreground mb-1">SELECT FIGHT</p>
          <select
            value={selectedFightId}
            onChange={e => { setSelectedFightId(e.target.value); setConfirm(false); }}
            className="w-full h-10 bg-background border border-border rounded-lg px-3 text-sm font-heading"
          >
            <option value="">-- Select Fight --</option>
            {activeFights.map(f => (
              <option key={f.id} value={f.id}>#{f.fight_number} — {f.meron_name} vs {f.wala_name} ({f.status})</option>
            ))}
          </select>
        </div>
        <div>
          <p className="font-heading text-xs tracking-wider text-muted-foreground mb-1">VOID SIDE</p>
          <div className="flex gap-2">
            {['all', 'meron', 'wala', 'draw'].map(s => (
              <button
                key={s}
                onClick={() => { setSelectedSide(s); setConfirm(false); }}
                className={`flex-1 h-10 rounded-lg font-heading text-xs tracking-wider border transition-all ${
                  selectedSide === s
                    ? s === 'meron' ? 'bg-red-600 border-red-600 text-white'
                    : s === 'wala' ? 'bg-blue-600 border-blue-600 text-white'
                    : s === 'draw' ? 'bg-green-600 border-green-600 text-white'
                    : 'bg-destructive border-destructive text-white'
                    : 'border-border text-muted-foreground hover:border-primary/40'
                }`}
              >
                {s.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {selectedFightId && (
        <div className="p-4 bg-secondary/20 rounded-lg">
          <div className="flex items-center justify-between text-sm">
            <span className="font-heading text-muted-foreground">Active bets to void:</span>
            <span className="font-heading font-bold text-destructive">{filteredBets.length} bets</span>
          </div>
          <div className="flex items-center justify-between text-sm mt-1">
            <span className="font-heading text-muted-foreground">Total refund amount:</span>
            <span className="font-heading font-bold text-yellow-400">₱{totalVoidAmount.toLocaleString()}</span>
          </div>
        </div>
      )}

      {filteredBets.length > 0 && !confirm && (
        <Button
          className="w-full font-heading tracking-wider text-destructive border-destructive hover:bg-destructive/10"
          variant="outline"
          onClick={() => setConfirm(true)}
        >
          <AlertTriangle className="w-4 h-4 mr-2" />
          VOID {filteredBets.length} BETS (₱{totalVoidAmount.toLocaleString()})
        </Button>
      )}

      {confirm && (
        <div className="p-4 bg-destructive/10 border border-destructive/30 rounded-lg space-y-3">
          <div className="flex items-center gap-2 text-destructive font-heading text-sm">
            <AlertTriangle className="w-4 h-4" />
            THIS ACTION CANNOT BE UNDONE. All voided bets will be marked as cancelled with refund.
          </div>
          <div className="flex gap-3">
            <Button className="flex-1 bg-destructive hover:bg-destructive/90 font-heading tracking-wider text-white" onClick={doVoid} disabled={voiding}>
              {voiding ? 'VOIDING...' : 'CONFIRM VOID'}
            </Button>
            <Button variant="outline" className="flex-1 font-heading tracking-wider" onClick={() => setConfirm(false)}>CANCEL</Button>
          </div>
        </div>
      )}

      {selectedFightId && filteredBets.length === 0 && (
        <p className="text-center text-muted-foreground text-sm font-heading">No active bets to void for this selection</p>
      )}
    </Card>
  );
}
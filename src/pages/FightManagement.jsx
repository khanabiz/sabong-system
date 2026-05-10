import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Plus, Swords, Trophy, XCircle, Lock, Play } from 'lucide-react';
import FightStatusBadge from '../components/dashboard/FightStatusBadge';
import CreateFightDialog from '../components/fights/CreateFightDialog';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { useSystemConfig } from '@/lib/useSystemConfig';
import { AnimatePresence, motion } from 'framer-motion';

// Declare winner modal (shown only when fight is in 'closed' status)
function DeclareWinnerModal({ fight, onConfirm, onClose, declaring }) {
  if (!fight) return null;
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.85)' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="bg-card border-2 border-border rounded-2xl p-8 w-full max-w-lg shadow-2xl"
        initial={{ scale: 0.8, y: 40 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.8, y: 40 }}
        transition={{ type: 'spring', stiffness: 300 }}
        onClick={e => e.stopPropagation()}
      >
        <div className="text-center mb-6">
          <p className="font-heading text-muted-foreground text-sm tracking-widest">FIGHT #{fight.fight_number}</p>
          <div className="flex items-center justify-center gap-4 mt-2">
            <span className="font-heading text-2xl font-bold text-red-400">{fight.meron_name}</span>
            <span className="text-muted-foreground font-heading text-lg">VS</span>
            <span className="font-heading text-2xl font-bold text-blue-400">{fight.wala_name}</span>
          </div>
          <div className="flex justify-center gap-4 mt-2 text-sm">
            <span className="text-red-400/70">M: ₱{(fight.total_meron_bets||0).toLocaleString()}</span>
            <span className="text-blue-400/70">W: ₱{(fight.total_wala_bets||0).toLocaleString()}</span>
          </div>
        </div>
        <p className="font-heading text-center text-xl tracking-wider text-foreground mb-6">DECLARE WINNER</p>
        <div className="grid grid-cols-3 gap-4 mb-4">
          <button disabled={declaring} onClick={() => onConfirm('meron')} className="h-24 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 active:scale-95 transition-all flex flex-col items-center justify-center gap-1 text-white font-heading">
            <span className="text-3xl font-bold">M</span>
            <span className="text-sm tracking-widest">MERON</span>
          </button>
          <button disabled={declaring} onClick={() => onConfirm('wala')} className="h-24 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 active:scale-95 transition-all flex flex-col items-center justify-center gap-1 text-white font-heading">
            <span className="text-3xl font-bold">W</span>
            <span className="text-sm tracking-widest">WALA</span>
          </button>
          <button disabled={declaring} onClick={() => onConfirm('draw')} className="h-24 rounded-xl bg-green-600 hover:bg-green-700 disabled:opacity-50 active:scale-95 transition-all flex flex-col items-center justify-center gap-1 text-white font-heading">
            <span className="text-3xl font-bold">D</span>
            <span className="text-sm tracking-widest">DRAW</span>
          </button>
        </div>
        <button disabled={declaring} onClick={() => onConfirm('cancelled')} className="w-full h-14 rounded-xl border-2 border-destructive text-destructive hover:bg-destructive/10 active:scale-95 transition-all font-heading tracking-wider flex items-center justify-center gap-2 disabled:opacity-50">
          <XCircle className="w-5 h-5" /> CANCEL FIGHT (REFUND ALL)
        </button>
        <button onClick={onClose} className="w-full mt-4 h-12 rounded-xl border border-border text-muted-foreground hover:bg-secondary/40 font-heading tracking-wider text-sm transition-all">
          GO BACK
        </button>
      </motion.div>
    </motion.div>
  );
}

export default function FightManagement() {
  const [createOpen, setCreateOpen] = useState(false);
  const [declareFight, setDeclareFight] = useState(null);
  const [declaring, setDeclaring] = useState(false);
  const queryClient = useQueryClient();
  const { getConfig } = useSystemConfig();

  const { data: fights = [] } = useQuery({
    queryKey: ['fights'],
    queryFn: () => base44.entities.Fight.list('-created_date', 100),
    refetchInterval: 3000,
  });

  const todayFights = fights.filter(f => f.event_date === format(new Date(), 'yyyy-MM-dd'));
  const nextFightNumber = todayFights.length > 0 ? Math.max(...todayFights.map(f => f.fight_number)) + 1 : 1;

  // Direct status transitions without popup
  const openBetting = async (fight) => {
    await base44.entities.Fight.update(fight.id, { status: 'open' });
    queryClient.invalidateQueries({ queryKey: ['fights'] });
    toast.success(`Fight #${fight.fight_number} — Betting OPEN`);
  };

  const closeBetting = async (fight) => {
    await base44.entities.Fight.update(fight.id, { status: 'closed' });
    queryClient.invalidateQueries({ queryKey: ['fights'] });
    toast.success(`Fight #${fight.fight_number} — Bets CLOSED`);
  };

  const handleDeclare = async (winner) => {
    if (!declareFight || declaring) return;
    const fight = declareFight;
    setDeclaring(true);

    const commissionRate = Number(getConfig('commission_rate', '10'));
    const bayongIncrement = Number(getConfig('bayong_increment', '100'));
    const bayongConsec = Number(getConfig('bayong_consecutive_wins', '10'));

    const totalMeron = fight.total_meron_bets || 0;
    const totalWala = fight.total_wala_bets || 0;
    const totalDraw = fight.total_draw_bets || 0;
    const totalPool = totalMeron + totalWala + totalDraw;
    const houseCut = winner !== 'cancelled' ? totalPool * (commissionRate / 100) : 0;
    const payoutPool = totalPool - houseCut;

    const prevMeronStreak = fight.meron_streak || 0;
    const prevWalaStreak = fight.wala_streak || 0;
    const newMeronStreak = winner === 'meron' ? prevMeronStreak + 1 : 0;
    const newWalaStreak = winner === 'wala' ? prevWalaStreak + 1 : 0;

    const currentBayong = (fight.bayong_jackpot || 0) + bayongIncrement;
    const bayongConsecEnabled = getConfig('bayong_consecutive_enabled', 'true') !== 'false';
    const bayongTimeEnabled = getConfig('bayong_time_trigger_enabled', 'false') === 'true';
    const bayongTimeMinutes = Number(getConfig('bayong_time_trigger_minutes', '10'));

    const fightStartTime = fight.updated_date ? new Date(fight.updated_date) : null;
    const fightDurationMinutes = fightStartTime ? (Date.now() - fightStartTime.getTime()) / 60000 : Infinity;
    const timeTrigger = bayongTimeEnabled && winner !== 'draw' && winner !== 'cancelled' && fightDurationMinutes <= bayongTimeMinutes;
    const consecTrigger = bayongConsecEnabled && (newMeronStreak >= bayongConsec || newWalaStreak >= bayongConsec) && winner !== 'draw' && winner !== 'cancelled';
    const bayongTriggered = timeTrigger || consecTrigger;

    const bets = await base44.entities.Bet.filter({ fight_id: fight.id });
    let totalPayout = 0;
    const updatedBets = [];

    const winningPool = winner === 'meron' ? totalMeron : winner === 'wala' ? totalWala : 0;
    const drawOddsFixed = Number(getConfig('odds_draw', '8'));

    for (const bet of bets) {
      let payout = 0;
      let newStatus = 'lost';
      if (winner === 'cancelled') {
        newStatus = 'cancelled'; payout = bet.amount;
      } else if (winner === 'draw' && bet.side === 'draw') {
        payout = Math.round(bet.amount * drawOddsFixed); newStatus = 'won';
      } else if (winner === 'draw' && bet.side !== 'draw') {
        newStatus = 'draw'; payout = bet.amount;
      } else if (bet.side === winner) {
        payout = winningPool > 0 ? Math.round((bet.amount / winningPool) * payoutPool) : bet.amount;
        if (bayongTriggered && payout > 0) {
          const winnerBets = bets.filter(b => b.side === winner);
          const totalWinnerAmount = winnerBets.reduce((s, b) => s + (b.amount || 0), 0);
          payout += totalWinnerAmount > 0 ? Math.round((bet.amount / totalWinnerAmount) * currentBayong) : 0;
        }
        newStatus = 'won';
      }
      totalPayout += payout;
      updatedBets.push({ id: bet.id, status: newStatus, payout });
    }

    for (const b of updatedBets) {
      await base44.entities.Bet.update(b.id, { status: b.status, payout: b.payout });
    }

    await base44.entities.Fight.update(fight.id, {
      status: 'finished', winner,
      meron_streak: newMeronStreak, wala_streak: newWalaStreak,
      bayong_jackpot: bayongTriggered ? bayongIncrement : currentBayong,
      bayong_triggered: bayongTriggered, archived: true,
    });

    const betsSnapshot = JSON.stringify(updatedBets.map((b, i) => ({ ...bets[i], ...b })));
    await base44.entities.FightArchive.create({
      fight_id: fight.id, fight_number: fight.fight_number, event_date: fight.event_date,
      meron_name: fight.meron_name, wala_name: fight.wala_name,
      meron_weight: fight.meron_weight, wala_weight: fight.wala_weight,
      winner, total_meron_bets: totalMeron, total_wala_bets: totalWala, total_draw_bets: totalDraw,
      total_pool: totalPool, total_payout: totalPayout, house_cut: houseCut,
      commission_rate: commissionRate, bayong_jackpot: currentBayong, bayong_triggered: bayongTriggered,
      meron_streak: newMeronStreak, wala_streak: newWalaStreak, bet_count: bets.length,
      odds_meron: fight.odds_meron || 1, odds_wala: fight.odds_wala || 1, odds_draw: fight.odds_draw || 8,
      tickets_snapshot: betsSnapshot,
    });

    if (bayongTriggered) toast.success(`🎉 BAYONG JACKPOT! ₱${currentBayong.toLocaleString()} distributed!`);

    queryClient.invalidateQueries({ queryKey: ['fights'] });
    queryClient.invalidateQueries({ queryKey: ['bets'] });
    queryClient.invalidateQueries({ queryKey: ['bets-all'] });
    queryClient.invalidateQueries({ queryKey: ['archives'] });
    setDeclaring(false);
    setDeclareFight(null);
    toast.success(`Fight #${fight.fight_number} settled. Winner: ${winner.toUpperCase()}`);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-wide">FIGHT MANAGEMENT</h1>
          <p className="text-sm text-muted-foreground font-body mt-1">{format(new Date(), 'MMMM d, yyyy')} — {todayFights.length} fights</p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="font-heading tracking-wider">
          <Plus className="w-4 h-4 mr-2" /> NEW FIGHT
        </Button>
      </div>

      <div className="space-y-4">
        {todayFights.map(fight => {
          const isUpcoming = fight.status === 'upcoming';
          const isOpen = fight.status === 'open' || fight.status === 'last_call';
          const isClosed = fight.status === 'closed' || fight.status === 'fight';
          const isFinished = fight.status === 'finished' || fight.status === 'cancelled';

          return (
            <Card key={fight.id} className="p-5 bg-card border-border">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                    <span className="font-heading text-xl font-bold text-primary">{fight.fight_number}</span>
                  </div>
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="text-red-400 font-heading font-bold">{fight.meron_name}</span>
                      <span className="text-muted-foreground text-xs">VS</span>
                      <span className="text-blue-400 font-heading font-bold">{fight.wala_name}</span>
                    </div>
                    <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                      <span className="text-red-400/70">M: ₱{(fight.total_meron_bets || 0).toLocaleString()}</span>
                      <span className="text-blue-400/70">W: ₱{(fight.total_wala_bets || 0).toLocaleString()}</span>
                      <span className="text-green-400/70">D: ₱{(fight.total_draw_bets || 0).toLocaleString()}</span>
                      {(fight.meron_streak > 0 || fight.wala_streak > 0) && (
                        <span className="text-yellow-400">🔴×{fight.meron_streak} 🔵×{fight.wala_streak}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  <FightStatusBadge status={fight.status} />
                  {fight.winner && (
                    <span className={`font-heading font-bold text-sm ${fight.winner === 'meron' ? 'text-red-400' : fight.winner === 'wala' ? 'text-blue-400' : 'text-green-400'}`}>
                      ✓ {fight.winner.toUpperCase()}
                    </span>
                  )}
                  {fight.bayong_triggered && <span className="text-yellow-400 text-xs font-heading">🎰 BAYONG!</span>}

                  {/* OPEN BETTING — direct, no popup */}
                  {isUpcoming && (
                    <Button size="sm" onClick={() => openBetting(fight)}
                      className="font-heading tracking-wider text-sm text-white h-10 px-5 bg-green-600 hover:bg-green-700">
                      <Play className="w-3.5 h-3.5 mr-1.5" /> OPEN BETTING
                    </Button>
                  )}

                  {/* CLOSE BETS — direct, no popup */}
                  {isOpen && (
                    <Button size="sm" onClick={() => closeBetting(fight)}
                      className="font-heading tracking-wider text-sm text-white h-10 px-5 bg-orange-600 hover:bg-orange-700">
                      <Lock className="w-3.5 h-3.5 mr-1.5" /> CLOSE BETS
                    </Button>
                  )}

                  {/* DECLARE WINNER — shows modal */}
                  {isClosed && (
                    <Button size="sm" onClick={() => setDeclareFight(fight)} disabled={declaring}
                      className="font-heading tracking-wider text-sm text-white h-10 px-5 bg-primary hover:bg-primary/90 text-primary-foreground">
                      <Trophy className="w-3.5 h-3.5 mr-1.5" /> DECLARE WINNER
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
        {todayFights.length === 0 && (
          <div className="text-center py-16 text-muted-foreground">
            <Swords className="w-12 h-12 mx-auto mb-4 opacity-30" />
            <p className="font-heading text-lg">NO FIGHTS TODAY</p>
          </div>
        )}
      </div>

      <CreateFightDialog open={createOpen} onOpenChange={setCreateOpen} nextFightNumber={nextFightNumber} />

      <AnimatePresence>
        {declareFight && (
          <DeclareWinnerModal
            fight={declareFight}
            declaring={declaring}
            onConfirm={handleDeclare}
            onClose={() => !declaring && setDeclareFight(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
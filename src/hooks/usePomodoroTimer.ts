import { useEffect, useMemo, useRef, useState } from 'react';

import { buildSequence, type Preset, type SequenceItem } from '../models/preset';

/**
 * ステップ境界・全完了の通知(音/触覚などの副作用フック用)。計時ロジックからは独立で、
 * 渡されなくてもタイマーは動く。各コールバックは該当イベント発生時に1回だけ呼ばれる。
 */
export type TimerEvents = {
  onWorkEnd?: () => void; // 作業ステップが終わって次へ遷移した
  onBreakEnd?: () => void; // 休憩ステップが終わって次へ遷移した
  onFinished?: () => void; // 全ステップを消化し終えた
};

/** タイマー画面が必要とする状態と操作。プレゼンテーションから計時ロジックを分離する。 */
export type PomodoroTimer = {
  current: SequenceItem; // 進行中のステップ(type / durationSeconds / round)
  isWork: boolean;
  remaining: number; // 現ステップの残り秒数
  progress: number; // 現ステップの残り割合 0..1(リング表示用。完了時は 0)
  isRunning: boolean;
  finished: boolean; // 全ステップ消化済み
  hasStarted: boolean; // 一度でも開始したか(待機中表示の判定用)
  toggleStartPause: () => void;
  reset: () => void;
};

/**
 * プリセットを実行順へ展開し、作業/休憩サイクルを 1 秒刻みで進めるタイマーエンジン。
 * 計時は案A(setInterval による 1 秒減算。滑らかアニメ・ドリフト補正なし)を維持する。
 * preset の参照が変わったら(選択変更・編集)自動的に初期化する。
 */
export function usePomodoroTimer(preset: Preset, events?: TimerEvents): PomodoroTimer {
  const sequence = useMemo(() => buildSequence(preset), [preset]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [remaining, setRemaining] = useState(sequence[0].durationSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);

  // 最新の events を参照し続ける(遷移 effect の依存に events を入れず、stale 化も避ける)
  const eventsRef = useRef(events);
  eventsRef.current = events;

  // 選択プリセットが変わった/編集された(= preset の参照が変わった)らタイマーを初期化
  useEffect(() => {
    setIsRunning(false);
    setFinished(false);
    setHasStarted(false);
    setCurrentIndex(0);
    setRemaining(sequence[0].durationSeconds);
  }, [preset, sequence]);

  // 1秒ごとに残り時間を減らす(0で止め、遷移は別 effect が担当)
  useEffect(() => {
    if (!isRunning) {
      return;
    }
    const id = setInterval(() => {
      setRemaining((prev) => Math.max(prev - 1, 0));
    }, 1000);
    return () => clearInterval(id);
  }, [isRunning]);

  // 残りが0になったら次ステップへ自動遷移(無ければ完了)
  useEffect(() => {
    if (!isRunning || remaining > 0) {
      return;
    }
    const endedType = sequence[currentIndex]?.type;
    const nextIndex = currentIndex + 1;
    if (nextIndex < sequence.length) {
      setCurrentIndex(nextIndex);
      setRemaining(sequence[nextIndex].durationSeconds);
      // 終わったステップの種別で鳴らし分ける(遷移先ではなく直前のステップで判定)
      if (endedType === 'WORK') {
        eventsRef.current?.onWorkEnd?.();
      } else {
        eventsRef.current?.onBreakEnd?.();
      }
    } else {
      setIsRunning(false);
      setFinished(true);
      eventsRef.current?.onFinished?.();
    }
  }, [remaining, isRunning, currentIndex, sequence]);

  const toggleStartPause = () => {
    if (finished) {
      return;
    }
    if (!isRunning) {
      setHasStarted(true);
    }
    setIsRunning((prev) => !prev);
  };

  const reset = () => {
    setIsRunning(false);
    setFinished(false);
    setHasStarted(false);
    setCurrentIndex(0);
    setRemaining(sequence[0].durationSeconds);
  };

  const current = sequence[currentIndex] ?? sequence[0]; // 念のための防御的フォールバック
  const isWork = current.type === 'WORK';
  // 残り割合(リングの満ち欠け)。完了時は空、0秒ステップ等の 0 除算はガード。
  const progress =
    finished || current.durationSeconds <= 0 ? 0 : remaining / current.durationSeconds;

  return {
    current,
    isWork,
    remaining,
    progress,
    isRunning,
    finished,
    hasStarted,
    toggleStartPause,
    reset,
  };
}

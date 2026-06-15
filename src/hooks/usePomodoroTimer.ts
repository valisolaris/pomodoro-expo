import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { buildSequence, type Preset, type SequenceItem } from '../models/preset';

/**
 * ステップ境界・全完了の通知(音/触覚などの副作用フック用)。計時ロジックからは独立で、
 * 渡されなくてもタイマーは動く。各コールバックは該当イベント発生時に1回だけ呼ばれる。
 */
export type TimerEvents = {
  onCountdown?: () => void; // 作業終了5秒前からの毎秒カウントダウン
  onWorkEnd?: () => void; // 作業ステップが終わって次へ遷移した
  onBreakEnd?: () => void; // 休憩ステップが終わって次へ遷移した
  onFinished?: () => void; // 全ステップを消化し終えた
};

/** タイマー画面が必要とする状態と操作。プレゼンテーションから計時ロジックを分離する。 */
export type PomodoroTimer = {
  current: SequenceItem; // 進行中のステップ(type / durationSeconds / round)
  isWork: boolean;
  remaining: number; // 現ステップの残り秒数(切り上げ)
  progress: number; // 現ステップの残り割合 0..1(リング表示用。完了時は 0)
  isRunning: boolean;
  finished: boolean; // 全ステップ消化済み
  hasStarted: boolean; // 一度でも開始したか(待機中表示の判定用)
  toggleStartPause: () => void;
  reset: () => void;
};

/** 計時の間隔。表示秒(切り上げ)が変わったときだけ再描画するので、再レンダリングは約1回/秒に収まる。 */
const TICK_INTERVAL_MS = 250;

/** 作業終了の何秒前からカウントダウン音を鳴らすか。 */
const COUNTDOWN_FROM_SECONDS = 5;

/**
 * 前回 tick からこの間隔(= tick 間隔の約4倍)以上空いた tick は「catch-up」とみなす。
 * フォアグラウンドでは tick は約 TICK_INTERVAL_MS 間隔なので、1秒超の空きは
 * バックグラウンドでの JS 停止や長いストール = 実時間が大きく飛んだことを示す。その tick で
 * 跨いだ境界の音・完了音・カウントダウンは「過ぎ去ったもの」として鳴らさない(復帰時の
 * アラーム連発を防ぐ)。1秒ステップ(検証上許容)を1〜2秒のストールが丸ごと飛び越す場合も
 * catch-up 扱いになる。AppState の発火順に依存しないので堅牢。
 */
const CATCHUP_GAP_MS = TICK_INTERVAL_MS * 4;

/** 残りミリ秒を表示秒へ(切り上げ。0:00 で 0、端数は繰り上げて Android の toDisplaySeconds と一致)。 */
function toDisplaySeconds(ms: number): number {
  return Math.max(0, Math.ceil(ms / 1000));
}

/**
 * プリセットを実行順へ展開し、作業/休憩サイクルを進めるタイマーエンジン。
 * 計時は endAt(絶対時刻)基準で毎 tick `残り = endAt - now` を再計算する案C。
 * これにより setInterval のドリフトを排し、バックグラウンドで JS タイマーが止まっても
 * 復帰時に経過分をまとめて消化(catch-up)して実時間に追従する。
 * preset の参照が変わったら(選択変更・編集)自動的に初期化する。
 */
export function usePomodoroTimer(preset: Preset, events?: TimerEvents): PomodoroTimer {
  const sequence = useMemo(() => buildSequence(preset), [preset]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [remaining, setRemaining] = useState(sequence[0].durationSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);

  // 最新値を tick / AppState ハンドラから参照するための ref(stale closure 回避・依存を増やさない)
  const eventsRef = useRef(events);
  eventsRef.current = events;
  const sequenceRef = useRef(sequence);
  sequenceRef.current = sequence;

  // ── 計時エンジンの内部状態(再描画を起こさない可変値) ──
  const indexRef = useRef(0); // 進行中ステップの位置(currentIndex のミラー)
  const endAtRef = useRef(0); // ステップ終了の絶対時刻(ms)。実行中のみ有効
  const remainingMsRef = useRef(sequence[0].durationSeconds * 1000); // 停止/一時停止中の残りms(再開の基準)
  const lastCountdownSecRef = useRef(-1); // 直近で鳴らしたカウントダウン秒(同秒重複防止)
  const lastTickAtRef = useRef(0); // 前回 tick の時刻(catch-up 判定用)
  const runningRef = useRef(false); // 実行中フラグ(完了後/停止中の余分な tick を弾く・AppState ハンドラ用)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTicking = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  /**
   * 1 tick の処理。endAt と現在時刻から残りを再計算し、0 以下なら次ステップへ進める。
   * 1回の呼び出しで複数ステップを消化しうる(バックグラウンド復帰時の catch-up)。
   * 前回 tick から CATCHUP_GAP_MS 以上空いていれば、その tick で跨いだ境界の音は鳴らさない。
   */
  const processTick = useCallback(() => {
    if (!runningRef.current) {
      return;
    }
    const seq = sequenceRef.current;
    // 壁時計(Date.now)で計測する。バックグラウンドで JS が止まっても進むため、復帰時に経過分を
    // catch-up できる(C の主目的)。performance.now 等の monotonic 時計は iOS の背面で進まず
    // catch-up が壊れる恐れがあるため使わない。手動の時刻変更/NTP 補正でずれる稀なケースは許容。
    const now = Date.now();
    const isCatchUp = now - lastTickAtRef.current > CATCHUP_GAP_MS;
    lastTickAtRef.current = now;

    while (true) {
      const remainingMs = endAtRef.current - now;

      if (remainingMs > 0) {
        // 現ステップ進行中: 残りを公開し、作業ステップ末尾ならカウントダウン音
        remainingMsRef.current = remainingMs;
        const sec = toDisplaySeconds(remainingMs);
        setRemaining((prev) => (prev === sec ? prev : sec));

        const item = seq[indexRef.current];
        const inCountdown =
          !isCatchUp &&
          item?.type === 'WORK' &&
          item.durationSeconds > COUNTDOWN_FROM_SECONDS &&
          sec >= 1 &&
          sec <= COUNTDOWN_FROM_SECONDS;
        if (inCountdown) {
          if (sec !== lastCountdownSecRef.current) {
            lastCountdownSecRef.current = sec;
            eventsRef.current?.onCountdown?.();
          }
        } else {
          lastCountdownSecRef.current = -1;
        }
        return;
      }

      // 残り0以下: ステップ終了 → 次へ。終わったステップの種別で鳴らし分ける
      const endedType = seq[indexRef.current]?.type;
      const nextIndex = indexRef.current + 1;

      if (nextIndex >= seq.length) {
        // 全消化 → 完了
        runningRef.current = false;
        stopTicking();
        remainingMsRef.current = 0;
        setIsRunning(false);
        setFinished(true);
        setRemaining(0);
        if (!isCatchUp) {
          eventsRef.current?.onFinished?.();
        }
        return;
      }

      // 次ステップの終了時刻は「前ステップの終了時刻」起点(経過分を正しく消化する)
      endAtRef.current += seq[nextIndex].durationSeconds * 1000;
      indexRef.current = nextIndex;
      setCurrentIndex(nextIndex);
      lastCountdownSecRef.current = -1;

      // 着地ステップ(残り>0)へ来たら境界音。catch-up で跨いだ過去の境界は鳴らさない
      if (endAtRef.current - now > 0 && !isCatchUp) {
        if (endedType === 'WORK') {
          eventsRef.current?.onWorkEnd?.();
        } else {
          eventsRef.current?.onBreakEnd?.();
        }
      }
      // ループ継続: 新ステップの残りを公開(さらに過ぎていれば続けて消化)
    }
  }, [stopTicking]);

  // 選択プリセットが変わった/編集された(= preset の参照が変わった)らタイマーを初期化
  useEffect(() => {
    stopTicking();
    runningRef.current = false;
    indexRef.current = 0;
    endAtRef.current = 0;
    remainingMsRef.current = sequence[0].durationSeconds * 1000;
    lastCountdownSecRef.current = -1;
    setIsRunning(false);
    setFinished(false);
    setHasStarted(false);
    setCurrentIndex(0);
    setRemaining(sequence[0].durationSeconds);
  }, [sequence, stopTicking]);

  // 実行中だけ tick を回す。開始直後に即1回処理して表示・カウントダウンの反応を早める
  useEffect(() => {
    if (!isRunning) {
      return;
    }
    lastTickAtRef.current = Date.now();
    processTick();
    intervalRef.current = setInterval(processTick, TICK_INTERVAL_MS);
    return stopTicking;
  }, [isRunning, processTick, stopTicking]);

  // フォアグラウンド復帰時に即 tick して表示を実時間へ即時リフレッシュ(catch-up は processTick が判定)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && runningRef.current) {
        processTick();
      }
    });
    return () => sub.remove();
  }, [processTick]);

  const toggleStartPause = () => {
    if (finished) {
      return;
    }
    if (isRunning) {
      // 一時停止: endAt から残りを確定し、表示も停止時点へ揃える
      const remainingMs = Math.max(0, endAtRef.current - Date.now());
      remainingMsRef.current = remainingMs;
      runningRef.current = false;
      setIsRunning(false);
      setRemaining(toDisplaySeconds(remainingMs));
    } else {
      // 開始/再開: いまの残りから終了時刻を引き直す。
      // lastCountdownSecRef はここでリセットしない(同じ秒で一時停止→即再開しても再発火させない。
      // リセットはステップ変更時と reset/preset 差し替え時のみ行う)。
      setHasStarted(true);
      endAtRef.current = Date.now() + remainingMsRef.current;
      lastTickAtRef.current = Date.now();
      runningRef.current = true;
      setIsRunning(true);
    }
  };

  const reset = () => {
    stopTicking();
    runningRef.current = false;
    indexRef.current = 0;
    endAtRef.current = 0;
    remainingMsRef.current = sequence[0].durationSeconds * 1000;
    lastCountdownSecRef.current = -1;
    setIsRunning(false);
    setFinished(false);
    setHasStarted(false);
    setCurrentIndex(0);
    setRemaining(sequence[0].durationSeconds);
  };

  const current = sequence[currentIndex] ?? sequence[0]; // 念のための防御的フォールバック
  const isWork = current.type === 'WORK';
  // 残り割合(リングの満ち欠け)。表示秒ベースで 1 秒刻み。完了時は空、0秒ステップ等の 0 除算はガード。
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

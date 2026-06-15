import { useEffect, useMemo } from 'react';
import { setAudioModeAsync, useAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';

import type { TimerEvents } from './usePomodoroTimer';

// 効果音は gen-sounds.js が生成した WAV(Android 版 TimerSoundPlayer.kt と同一トーン)。
const workEndSource = require('../../assets/sounds/work_end.wav');
const breakEndSource = require('../../assets/sounds/break_end.wav');
const finishedSource = require('../../assets/sounds/finished.wav');

/** 効果音を頭から鳴らす。expo-audio は再生後に末尾で止まるため、毎回 seekTo(0) してから play する。 */
function playFromStart(player: AudioPlayer) {
  try {
    player.seekTo(0);
    player.play();
  } catch {
    // 再生失敗(未ロード等)はタイマー進行を妨げないよう握りつぶす
  }
}

/**
 * タイマーのステップ遷移/完了に合わせて効果音と触覚を鳴らす副作用フック。
 * 返り値の {@link TimerEvents} を usePomodoroTimer に渡して使う。
 */
export function useTimerFeedback(): TimerEvents {
  const workEnd = useAudioPlayer(workEndSource);
  const breakEnd = useAudioPlayer(breakEndSource);
  const finished = useAudioPlayer(finishedSource);

  // マナーモードでもアラーム的に鳴らす(Android 版 USAGE_ALARM 相当)
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  return useMemo<TimerEvents>(
    () => ({
      onWorkEnd: () => {
        playFromStart(workEnd);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      },
      onBreakEnd: () => {
        playFromStart(breakEnd);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      },
      onFinished: () => {
        playFromStart(finished);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      },
    }),
    [workEnd, breakEnd, finished],
  );
}

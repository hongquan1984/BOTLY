import React, {useEffect, useMemo, useState} from 'react';
import {DeviceEventEmitter} from 'react-native';
import {SkyStory} from '../../../../SkyStory/SkyStory';
import {getApiBaseUrl, getStoredSession} from '@/services/api';
import {AUDIO_STATE_EVENT, getAudioSettingsSync, loadAudioSettings, suspendGameBgm} from '@/services/gameAudio';
import {audioEngine} from '@/modules/world25d/audioEngine';

import type {Chapter, Story} from '../../../../SkyStory/repository';

const lumi = require('../../../assets/game/ui/lumi_fox_clean.png');
async function suspendStoryAudio() {
  await loadAudioSettings();
  const releaseAmbient = audioEngine.suspendAmbient();
  try {
    const releaseBgm = await suspendGameBgm();
    return () => { releaseAmbient(); releaseBgm(); };
  } catch (error) { releaseAmbient(); throw error; }
}

export function SkyStoryHost({
  locale,
  close,
  openKnowledge,
  onBeforeOpenChapter,
  insufficientCoinsMessage,
  chapterCostBadge,
}: {
  locale: string;
  close: () => void;
  openKnowledge: () => void;
  onBeforeOpenChapter?: (chapter: Chapter, story: Story) => Promise<boolean> | boolean;
  insufficientCoinsMessage?: string;
  chapterCostBadge?: string;
}) {
  const [muted, setMuted] = useState(getAudioSettingsSync().muted);
  const [owner] = useState(() => getStoredSession().then(session => session?.user.id));
  useEffect(() => {
    let live = true;
    void loadAudioSettings().then(settings => { if (live) setMuted(settings.muted); });
    const subscription = DeviceEventEmitter.addListener(AUDIO_STATE_EVENT, (settings: {muted:boolean}) => setMuted(settings.muted));
    return () => { live = false; subscription.remove(); };
  }, []);
  const send = useMemo(() => async <T,>(path: string, options?: RequestInit) => {
    const initial = await owner;
    const session = await getStoredSession();
    const isLocalPreview =
      typeof window !== 'undefined' &&
      (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost');
    if (!isLocalPreview && (!initial || session?.user.id !== initial)) {
      throw new Error('SkyStory session unavailable');
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const base = isLocalPreview ? '' : getApiBaseUrl().replace(/\/$/, '');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (session?.access_token) headers.Authorization = 'Bearer ' + session.access_token;
      const requestPath = isLocalPreview && path.startsWith('/api/healthclues/skystory/')
        ? path + (path.includes('?') ? '&' : '?') + '_preview=' + Date.now()
        : path;
      const response = await fetch(base + requestPath, {
        ...options,
        signal: controller.signal,
        cache: isLocalPreview ? 'no-store' : undefined,
        headers,
      });
      if (!response.ok) throw Object.assign(new Error('SkyStory request failed'), { status: response.status });
      return await response.json() as T;
    } finally { clearTimeout(timeout); }
  }, [owner]);
  return (
    <SkyStory
      previewArtwork
      locale={locale}
      send={send}
      lumi={lumi}
      muted={muted}
      suspendBgm={suspendStoryAudio}
      close={close}
      openKnowledge={openKnowledge}
      onBeforeOpenChapter={onBeforeOpenChapter}
      insufficientCoinsMessage={insufficientCoinsMessage}
      chapterCostBadge={chapterCostBadge}
    />
  );
}

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { createProgressWriter, createVideoProgress } from '../lib/videoProgress.js';

let apiPromise;

function loadYouTube() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (apiPromise) return apiPromise;

    apiPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        const previous = window.onYouTubeIframeAPIReady;
        const timeout = setTimeout(fail, 15000);
        function fail() {
            clearTimeout(timeout);
            script.remove();
            window.onYouTubeIframeAPIReady = previous;
            apiPromise = undefined;
            reject(new Error('Could not load the YouTube player.'));
        }
        window.onYouTubeIframeAPIReady = () => {
            clearTimeout(timeout);
            window.onYouTubeIframeAPIReady = previous;
            resolve(window.YT);
            previous?.();
        };
        script.src = 'https://www.youtube.com/iframe_api';
        script.onerror = fail;
        document.head.appendChild(script);
    });
    return apiPromise;
}

export default function DailyVideoPlayer({ assignment, userId, progress, maxSeconds, confirmStart, onProgress }) {
    const container = useRef(null);
    const writerRef = useRef(null);
    const [playerError, setPlayerError] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [saveError, setSaveError] = useState('');
    const [skipped, setSkipped] = useState(false);
    const { id, title, status, youtube_video_id: videoId, duration_sec: assignedDuration } = assignment;
    const readBudget = useEffectEvent(() => maxSeconds);
    const checkStart = useEffectEvent(() => confirmStart());
    const readProgress = useEffectEvent(() => progress);
    const notify = useEffectEvent(row => onProgress(row));

    useEffect(() => {
        const parent = container.current;
        const track = createVideoProgress(assignedDuration);
        let cancelled = false;
        let player;
        let timer;
        let lastSent = -1;
        let playing = false;
        let ready = false;
        let finishQueued = false;
        let retryTimer;

        const writer = createProgressWriter(
            async checkpoint => {
                if (checkpoint.seconds === 0 && (!await checkStart() || cancelled)) {
                    if (!cancelled) player.pauseVideo();
                    throw new Error('Daily limit reached');
                }
                const { data, error } = await supabase.rpc('save_daily_video_progress', {
                    p_assignment_id: id,
                    p_watched_seconds: checkpoint.seconds,
                    p_duration_seconds: checkpoint.total,
                    p_ended: checkpoint.finished,
                }).single();
                if (error) throw error;
                if (data?.user_id !== userId || data.assignment_id !== id ||
                    (checkpoint.finished && !data.completed)) {
                    throw new Error('Unexpected progress record');
                }
                return data;
            },
            row => {
                setSaveError('');
                notify(row);
            },
            error => {
                // A pause checkpoint can reach the database just before ENDED.
                // Retry the final write once after the server's speed check catches up.
                if (finishQueued && error.message === 'Playback advanced too quickly' && !retryTimer) {
                    retryTimer = setTimeout(() => writer.retry(), 1000);
                    return;
                }
                console.error('Could not save daily video progress:', error.message);
                setSaveError(error.message === 'Player duration differs from assigned duration'
                    ? 'The assigned duration does not match the video. Ask your curator to check it.'
                    : 'Your progress could not be saved.');
            },
        );
        writerRef.current = writer;

        function sample(ended = false, force = false) {
            if (!ready || cancelled || finishQueued || status === 'completed') return;
            const saved = readProgress();
            if (saved?.completed) return;
            const position = player.getCurrentTime();
            const checkpoint = track({
                position,
                duration: player.getDuration(),
                rate: player.getPlaybackRate(),
                playing: playing && !document.hidden,
                ended,
                now: performance.now(),
                saved: saved?.watched_seconds,
            });
            if (!checkpoint) return;
            const budget = readBudget();
            const timeUp = checkpoint.seconds >= budget;
            if (timeUp && budget < checkpoint.total) {
                checkpoint.seconds = budget;
                checkpoint.finished = false;
                force = true;
            }
            if (ended) setSkipped(!checkpoint.finished);
            if (lastSent < 0) {
                if (!playing && !ended) return;
                lastSent = saved?.watched_seconds || 0;
                if (!saved) writer.save({ ...checkpoint, seconds: 0, finished: false });
            }
            if (checkpoint.finished || checkpoint.seconds - lastSent >= 5 ||
                (force && checkpoint.seconds > lastSent)) {
                lastSent = checkpoint.seconds;
                if (checkpoint.finished) {
                    finishQueued = true;
                    clearInterval(timer);
                    setSkipped(false);
                }
                writer.save(checkpoint);
                // Let the last frames play naturally unless time runs out.
                if (playing && (timeUp || (checkpoint.finished && position <= 1 && checkpoint.total > 1))) {
                    player.pauseVideo();
                }
            }
        }

        function onVisibilityChange() {
            sample(false, true);
        }

        function onStateChange(event) {
            if (cancelled || !ready || finishQueued) return;
            const state = window.YT.PlayerState;
            playing = event.data === state.PLAYING;
            if (playing) setSkipped(false);
            clearInterval(timer);
            sample(event.data === state.ENDED, !playing);
            if (playing && !finishQueued) {
                timer = setInterval(() => sample(player.getPlayerState() === state.ENDED), 500);
            }
        }

        loadYouTube().then(YT => {
            if (cancelled) return;
            const iframe = document.createElement('iframe');
            iframe.title = title;
            iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
            iframe.allowFullscreen = true;
            const params = new URLSearchParams({
                enablejsapi: '1', playsinline: '1', loop: '0', origin: window.location.origin,
            });
            iframe.src = 'https://www.youtube-nocookie.com/embed/' +
                encodeURIComponent(videoId) + '?' + params;
            parent.replaceChildren(iframe);
            player = new YT.Player(iframe, {
                host: 'https://www.youtube-nocookie.com',
                events: {
                    onReady(event) {
                        if (cancelled) return;
                        ready = true;
                        onStateChange({ data: event.target.getPlayerState() });
                    },
                    onStateChange,
                    onError() {
                        if (!cancelled) setPlayerError(true);
                    },
                },
            });
        }).catch(() => {
            if (!cancelled) setPlayerError(true);
        });

        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => {
            cancelled = true;
            document.removeEventListener('visibilitychange', onVisibilityChange);
            clearInterval(timer);
            clearTimeout(retryTimer);
            writer.stop();
            writerRef.current = null;
            player?.destroy();
            parent.replaceChildren();
        };
    }, [id, videoId, title, status, assignedDuration, userId, attempt]);

    return (
        <>
            <div className="fc-youtube-frame" ref={container} hidden={playerError} />
            {playerError && (
                <p role="alert" className="fc-login-error">
                    YouTube could not play this video here.{' '}
                    <button className="fc-text-button" onClick={() => {
                        setPlayerError(false);
                        setAttempt(value => value + 1);
                    }}>Reload player</button>
                </p>
            )}
            {saveError && !progress?.completed && (
                <p role="alert" className="fc-login-error">
                    {saveError}{' '}
                    <button className="fc-text-button" onClick={() => writerRef.current?.retry()}>
                        Retry saving
                    </button>
                </p>
            )}
            {skipped && !progress?.completed && (
                <p role="status">Replay from {progress?.watched_seconds || 0}s without skipping ahead to finish.</p>
            )}
        </>
    );
}

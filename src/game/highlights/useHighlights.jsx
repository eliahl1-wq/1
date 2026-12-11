import { useEffect, useRef, useState } from 'react';
import { CLIP_LENGTHS, highlightSupported, startHighlight } from './capture.js';
import { trackMixpanelEvent } from '../../utils/mixpanel.js';
import './highlights.css';

export default function useHighlights({ canvasRef, mode, canRecord, canPreviewResult, mobile }) {
    const [format, setFormat] = useState('portrait');
    const [seconds, setSeconds] = useState(10);
    const [recording, setRecording] = useState(false);
    const [clip, setClip] = useState(null);
    const [note, setNote] = useState('');
    const [expanded, setExpanded] = useState(false);
    const session = useRef(null);
    const clipUrl = useRef(null);
    const dialog = useRef(null);
    const preview = useRef(null);
    const supported = highlightSupported() && typeof globalThis.HTMLDialogElement?.prototype.showModal === 'function';

    useEffect(() => {
        if (!canRecord) session.current?.stop();
    }, [canRecord]);

    useEffect(() => {
        const stopInBackground = () => {
            if (document.hidden) session.current?.stop('Recording stopped when you left the game tab.');
        };
        const onPageHide = () => session.current?.stop();
        document.addEventListener('visibilitychange', stopInBackground);
        window.addEventListener('pagehide', onPageHide);
        return () => {
            document.removeEventListener('visibilitychange', stopInBackground);
            window.removeEventListener('pagehide', onPageHide);
            session.current?.dispose();
            session.current = null;
            if (clipUrl.current) URL.revokeObjectURL(clipUrl.current);
            clipUrl.current = null;
        };
    }, []);

    const record = () => {
        if (!supported || !canRecord || session.current || document.hidden) return;
        setNote('');
        try {
            session.current = startHighlight({
                source: canvasRef.current, portrait: format === 'portrait', seconds, mobile, mode,
                onComplete: ({ clip: video, note: message }) => {
                    session.current = null;
                    setRecording(false);
                    setNote(message);
                    if (!video) return;
                    const url = URL.createObjectURL(video);
                    if (clipUrl.current) URL.revokeObjectURL(clipUrl.current);
                    clipUrl.current = url;
                    setClip({ url, extension: video.type.includes('mp4') ? 'mp4' : 'webm' });
                    trackMixpanelEvent('highlight_completed', {
                        mode: ({ Agar: 'agar', Slither: 'slither', 'Slither Arena': 'competitive-slither', Surviv: 'surviv', 'Surviv BR': 'br-surviv' })[mode],
                        format,
                    });
                },
            });
            setRecording(true);
            setExpanded(false);
        } catch {
            setNote('This browser could not start a clip. Gameplay is unaffected.');
        }
    };

    const showPreview = () => {
        if (clip && dialog.current && !dialog.current.open) dialog.current.showModal();
    };
    const stopGameInput = event => event.stopPropagation();
    return {
        controls: (<>
            {(canRecord || recording || clip || note) && !canPreviewResult && <div className="game-highlights" onKeyDown={stopGameInput} onKeyUp={stopGameInput} onPointerDown={stopGameInput}>
                {recording
                    ? <button type="button" className="game-highlights__button" onClick={() => session.current?.stop()}>
                        <span className="game-highlights__dot" aria-hidden="true" /> Stop & save
                    </button>
                    : <button type="button" className="game-highlights__button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>Clips</button>}
                {expanded && !recording && <div className="game-highlights__menu">
                    <strong>Gameplay clips</strong>
                    {supported ? <>
                        <p>Records from now, without sound. Clips exclude names, chat and balances. Some labels are hidden during recording.</p>
                        <div className="game-highlights__fields">
                            <label>Format
                                <select aria-label="Format" value={format} onChange={event => setFormat(event.target.value)}>
                                    <option value="portrait">Vertical 9:16</option>
                                    <option value="landscape">Landscape 16:9</option>
                                </select>
                            </label>
                            <label>Length
                                <select aria-label="Length" value={seconds} onChange={event => setSeconds(Number(event.target.value))}>
                                    {CLIP_LENGTHS.map(length => <option key={length} value={length}>{length}s</option>)}
                                </select>
                            </label>
                        </div>
                        <button type="button" onClick={record} disabled={!canRecord}>Start recording</button>
                    </> : <p>This browser does not support gameplay recording. You can still play normally.</p>}
                    {clip && <button type="button" onClick={showPreview}>Preview last clip</button>}
                    {note && <p role="status">{note}</p>}
                </div>}
                {!expanded && !recording && clip && <button type="button" className="game-highlights__button" onClick={showPreview}>Preview</button>}
                {!expanded && !recording && note && <small className="game-highlights__notice" role="status">{note}</small>}
            </div>}
            <dialog ref={dialog} className="highlight-preview" aria-label="Gameplay clip preview"
                onClose={() => preview.current?.pause()} onKeyDown={stopGameInput} onKeyUp={stopGameInput} onPointerDown={stopGameInput}>
                <header><strong>Gameplay highlight</strong><button type="button" onClick={() => dialog.current.close()} aria-label="Close preview">×</button></header>
                {clip && <>
                    <video ref={preview} src={clip.url} controls muted playsInline preload="metadata" />
                    <a href={clip.url} download={`arenifi-${mode.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-highlight.${clip.extension}`}>Download video</a>
                </>}
                <p>Only on this device. Download it before leaving the game.</p>
            </dialog>
        </>),
        resultAction: clip
            ? <button type="button" className="game-highlights__result" onClick={showPreview}>Save highlight</button>
            : null,
    };
}

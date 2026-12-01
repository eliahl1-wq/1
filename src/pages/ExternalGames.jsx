import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import PregamePlayButton from '../components/PregamePlayButton';
import PregameStakePicker from '../components/PregameStakePicker';
import { clashPregamePath } from '../constants/modeCatalog';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../utils/apiBase';
import '../styles/externalGames.css';

const labels = { ready: 'Ready check', baseline: 'Preparing match', battle: 'Battle window', completed: 'Verified', disputed: 'Needs review', cancelled: 'Cancelled', expired: 'Expired' };
const seconds = (date, now) => Math.max(0, Math.ceil((new Date(date).getTime() - now) / 1000));
const minutes = duration => `${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, '0')}`;
const time = value => value ? new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';
const activeMatch = match => ['ready', 'baseline', 'battle'].includes(match?.state);
const roomPath = roomId => clashPregamePath({ roomId });
const clashStakes = [2, 5, 10];
const playCardClass = 'game-card main-card pregame-play-card clash-play-content';
const extraCardClass = 'game-card main-card clash-play-content clash-extra-card';

function CopyButton({ value, children }) {
    const [status, setStatus] = useState('');
    return <span className="external-copy"><button type="button" className="btn btn-ghost" onClick={async () => {
        try { await navigator.clipboard.writeText(value); setStatus('Copied'); }
        catch { setStatus('Copy manually'); }
    }}>{children}</button><small aria-live="polite">{status}</small>{status === 'Copy manually' && <input readOnly className="input" aria-label="Copy manually" value={value} onFocus={e => e.target.select()} />}</span>;
}

function Player({ profile, status }) {
    return <div className="external-player">
        <span className="external-avatar" aria-hidden="true">{profile.name.slice(0, 1).toUpperCase()}</span>
        <div><strong>{profile.name}</strong><small>{profile.tag} · {profile.trophies.toLocaleString()} trophies</small>{profile.clan && <small>{profile.clan}</small>}</div>
        {status && <span className="external-chip">{status}</span>}
    </div>;
}

function LinkAccountForm({ call, onLinked, disabled, currentProfile }) {
    const [tag, setTag] = useState(currentProfile?.tag || ''), [profile, setProfile] = useState(currentProfile || null);
    const [playerId, setPlayerId] = useState(currentProfile?.playerId || '');
    const [busy, setBusy] = useState(false), [error, setError] = useState('');
    async function submit(event) {
        event.preventDefault();
        if (busy || disabled) return;
        setBusy(true); setError('');
        try {
            if (!profile) setProfile(await call('/profile', 'POST', { tag }));
            else {
                await call('/link', 'POST', { tag: profile.tag, playerId: playerId.trim() });
                await onLinked();
            }
        } catch (err) { setError(err.message); }
        finally { setBusy(false); }
    }
    return <form className="clash-link-form" onSubmit={submit}>
            {!profile ? <label>Clash Royale player tag<input className="input" required value={tag} maxLength={16}
                onChange={e => setTag(e.target.value)} placeholder="#PLAYER" autoComplete="off" autoCapitalize="characters" spellCheck={false} disabled={disabled || busy} /></label>
                : <>{!currentProfile && <Player profile={profile} />}
                    <label>Supercell Player ID<input className="input" required maxLength={64} value={playerId} placeholder="e.g. BraveBarbarian"
                        autoComplete="off" autoCorrect="off" spellCheck={false} onChange={event => setPlayerId(event.target.value)} disabled={disabled || busy} /></label>
                    <p>Use the ID shown next to your Clash profile icon, not your #tag. Only your matched opponent sees it during a match.</p></>}
            {error && <p className="external-error" role="alert">{error}</p>}
            <div className="external-actions">
                {profile && !currentProfile && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { setProfile(null); setPlayerId(''); setError(''); }}>Change tag</button>}
                <button type="submit" className="btn btn-primary" disabled={disabled || busy || !(profile ? playerId.trim() : tag.trim())}>
                    {busy ? 'Saving…' : currentProfile ? 'Save Player ID' : profile ? 'Connect account' : 'Look up profile'}
                </button>
            </div>
        </form>;
}

function Room({ match, self, now, busy, act }) {
    const host = match.hostId === self;
    const accepted = match.ready.includes(self);
    const verifies = match.state === 'battle' && now >= +new Date(match.battleUntil);
    const startsIn = match.opensAt ? seconds(match.opensAt, now) : 0;
    const opponent = match.players.find(player => player.id !== self);
    return <section className="clash-play-section external-room" aria-live="polite">
        <header className="external-section-header"><div><span className="external-kicker">Triple Draft · 1v1 · Free Demo</span><h2>{verifies ? 'Verifying match result…' : labels[match.state]}</h2></div>
            {['ready', 'battle'].includes(match.state) && <span className="external-clock">{verifies ? 'Checking logs' : minutes(seconds(match.deadline, now))}</span>}</header>
        <div className="external-versus">{match.players.map(player => <Player key={player.id} profile={player} status={match.state === 'ready' ? match.ready.includes(player.id) ? 'Ready' : 'Waiting' : player.id === match.hostId ? 'Host' : 'Challenger'} />)}</div>
        <div className="external-actions"><CopyButton value={`${window.location.origin}${roomPath(match.id)}`}>Copy match room link</CopyButton><small>Only the two matched players can open this room.</small></div>
        {match.state === 'ready' && <><p>{accepted ? 'Accepted. Waiting for your opponent.' : 'Both players must accept to open the match.'}</p>
            <div className="external-actions"><button className="btn btn-ghost" disabled={busy} onClick={() => act(`/matches/${match.id}/ready`, 'POST', { accept: false })}>Decline</button>
                <button className="btn btn-primary" disabled={accepted || busy || !seconds(match.deadline, now)} onClick={() => act(`/matches/${match.id}/ready`, 'POST', { accept: true })}>Accept match</button></div></>}
        {match.state === 'baseline' && <p>Reading both official battle logs. Do not start a battle yet.</p>}
        {match.state === 'battle' && (verifies ? <p>Arenifi is comparing official battle logs from both accounts. The result is independent of whether this page stays open.</p>
            : startsIn > 0 ? <p>Wait {startsIn} seconds before starting.</p>
            : <>{opponent?.playerId ? <>
                <p>Already friends? Skip adding each other. Otherwise, copy the Player ID below and enter it in Clash Royale under Supercell ID → Friends → Add Friend.</p>
                <div className="clash-opponent-id"><span>Opponent’s Player ID</span><strong>{opponent.playerId}</strong>
                    <CopyButton key={opponent.playerId} value={opponent.playerId}>Copy opponent ID</CopyButton>
                </div>
            </> : opponent && <p>This older room has no saved Player ID. If you aren’t friends yet, use the in-game friend invite.</p>}
                <p>{host ? 'Then open Social in Clash Royale and invite your opponent to a Triple Draft Friendly Battle.' : 'Then accept your opponent’s Triple Draft Friendly Battle in Clash Royale.'}</p>
                <p className="external-tip">Play exactly one native Triple Draft battle before {time(match.battleUntil)}. The room link brings you back here; it does not launch the battle in Clash Royale.</p></>)}
    </section>;
}

function MatchResult({ match, self }) {
    const opponent = match.players.find(player => player.id !== self);
    const score = match.result?.scores;
    return <li className="external-result">
        <span><strong>{match.result ? match.result.winnerId == null ? 'Draw' : match.result.winnerId === self ? 'Victory' : 'Defeat' : labels[match.state]}</strong><small>vs {opponent?.name || 'Unknown'} · Triple Draft</small></span>
        <span>{score ? `${score[self]}–${score[opponent?.id]}` : null}<small><Link to={roomPath(match.id)}>{new Date(match.createdAt).toLocaleDateString()} · Details</Link></small></span>
    </li>;
}

function AdminReview({ call }) {
    const [filter, setFilter] = useState('');
    const [userId, setUserId] = useState('');
    const [data, setData] = useState(null), [error, setError] = useState(''), [samples, setSamples] = useState(null), [busy, setBusy] = useState(false);
    async function run(action = 'load') {
        setError(''); setBusy(true);
        try {
            if (action === 'sample') setSamples(await call('/admin/own-battles'));
            else {
                if (action === 'toggle') await call('/admin/pause', 'POST', { paused: !data.paused });
                setData(await call(`/admin?${new URLSearchParams({ state: filter, userId: userId.trim() })}`));
            }
        } catch (error) { setError(error.message); } finally { setBusy(false); }
    }
    return <details className="clash-play-section external-review"><summary>Internal operations</summary>
        <form className="external-tools" onSubmit={e => { e.preventDefault(); run(); }}><label>Match state<select className="input" value={filter} onChange={e => setFilter(e.target.value)}><option value="">All states</option>{Object.entries(labels).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></label>
            <label>Arenifi account ID<input className="input" value={userId} onChange={e => setUserId(e.target.value)} pattern="[a-fA-F0-9]{24}" placeholder="Optional" /></label>
            <button className="btn btn-ghost" disabled={busy}>Load review</button></form>
        {error && <p role="alert" className="external-error">{error}</p>}
        {data && <><p>Provider: {data.provider.status} · {data.provider.at ? time(data.provider.at) : 'not checked'} · Matchmaking: {data.paused ? 'paused' : 'open subject to configuration'}. Real stakes are disabled.</p>
            <div className="external-actions"><button className="btn btn-ghost" disabled={busy} onClick={() => run('sample')}>Inspect own battle modes</button><button className="btn btn-ghost" disabled={busy} onClick={() => run('toggle')}>{data.paused ? 'Resume matchmaking' : 'Pause matchmaking'}</button></div>
            {samples && <details open><summary>Own official battle metadata</summary><pre>{JSON.stringify(samples, null, 2)}</pre></details>}
            {Object.entries({ Matches: data.matches, 'Queue entries': data.queued, 'Account links': data.links, 'Administrative audit': data.audit }).map(([label, rows]) => <details key={label}><summary>{label} ({rows.length}, latest 40)</summary>
                {rows.map((row, index) => <details key={row._id || index}><summary>{row.profile?.name || row.players?.map(p => p.name).join(' vs ') || row.event || row._id} {row.state && `· ${labels[row.state] || row.state}`}</summary><pre>{JSON.stringify(row, null, 2)}</pre></details>)}</details>)}
        </>}
    </details>;
}

function TesterAccess({ call }) {
    const [name, setName] = useState(''), [error, setError] = useState(''), [message, setMessage] = useState('');
    const [approved, setApproved] = useState(null), [busy, setBusy] = useState(false);
    async function update(values) {
        setError(''); setMessage(''); setBusy(true);
        try {
            if (values) {
                const result = await call('/admin/access', 'POST', values);
                setMessage(`${result.username}: ${result.active ? 'access granted' : 'access removed'}.`);
                if (result.active) setName('');
            }
            setApproved(await call('/admin/access'));
        } catch (err) { setError(err.message); } finally { setBusy(false); }
    }
    return <section className="clash-play-section"><span className="external-kicker">Admin only</span><h2>Approve a second player</h2>
        <p>Approve their existing Arenifi account so they can find Clash Royale in the game library and join without admin rights.</p>
        <form className="external-tools" onSubmit={event => { event.preventDefault(); update({ username: name, active: true }); }}>
            <label>Arenifi username<input className="input" required maxLength={80} autoComplete="off" value={name} onChange={e => setName(e.target.value)} /></label>
            <button type="submit" className="btn btn-primary" disabled={busy || !name.trim()}>Approve tester</button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => update()}>View approved testers</button>
        </form>
        {error && <p className="external-error" role="alert">{error}</p>}{message && <p role="status">{message}</p>}
        {approved && <ul className="external-history">{approved.map(row => <li className="external-result" key={row._id}><strong>{row.username}</strong>
            <button className="btn btn-ghost" onClick={() => update({ userId: row._id, active: false })} disabled={busy}>Revoke</button></li>)}</ul>}
        <CopyButton value={`${window.location.origin}${clashPregamePath()}`}>Copy tester lobby link</CopyButton>
    </section>;
}

export default function ClashPlayContent({ roomId, onLeave, renderEntryFee, accountSlot, adminSlot }) {
    const { token } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const lobbyPath = clashPregamePath({ pathname: location.pathname, search: location.search });
    const [data, setData] = useState(null), [closed, setClosed] = useState(false), [error, setError] = useState(''), [linking, setLinking] = useState(false);
    const [busy, setBusy] = useState(false), [now, setNow] = useState(Date.now());
    const [freeDemo, setFreeDemo] = useState(true);
    const sequence = useRef(0), reading = useRef(null), mutation = useRef(false), clockOffset = useRef(0), tracking = useRef(false);
    const inaccessibleRoom = useRef(false);
    async function call(path, method = 'GET', body) {
        const response = await fetch(`${API_URL}/api/external-games${path}`, { method, cache: 'no-store', signal: AbortSignal.timeout(15_000),
            headers: { Authorization: `Bearer ${token}`, ...(body != null ? { 'Content-Type': 'application/json' } : {}) },
            ...(body != null ? { body: JSON.stringify(body) } : {}) });
        const info = await response.json().catch(() => null);
        if (!response.ok) throw Object.assign(new Error(`${info?.message || 'Private matchmaking is unavailable.'}${info?.code?.startsWith('PROVIDER_') ? ` (${info.code})` : ''}`), { status: response.status });
        return info;
    }
    async function refresh() {
        const id = ++sequence.current;
        reading.current = id;
        try {
            const next = await call(roomId ? `/state?room=${encodeURIComponent(roomId)}` : '/state');
            if (sequence.current === id) {
                const serverTime = +new Date(next.serverNow);
                if (next.serverNow && Number.isFinite(serverTime)) clockOffset.current = serverTime - Date.now();
                setNow(Date.now() + clockOffset.current);
                tracking.current = !!next.queue || activeMatch(next.match);
                setData(next); setError('');
                if (!roomId && activeMatch(next.match)) navigate(clashPregamePath({
                    pathname: location.pathname, search: location.search, roomId: next.match.id,
                }), { replace: true });
            }
        } catch (error) {
            if (sequence.current !== id) return;
            if ([401, 403, 404].includes(error.status)) {
                setData(null);
                if (roomId && error.status === 404) { inaccessibleRoom.current = true; setError('This match room is not available to your account.'); }
                else { inaccessibleRoom.current = true; setClosed(true); }
            }
            else setError(error.message);
        } finally { if (reading.current === id) reading.current = null; }
    }
    useEffect(() => {
        inaccessibleRoom.current = false;
        setData(null); setError(''); setLinking(false); setClosed(false);
        refresh();
        const poll = () => { if ((!document.hidden || tracking.current) && !reading.current && !mutation.current && !inaccessibleRoom.current) refresh(); };
        const polling = setInterval(poll, 2500);
        document.addEventListener('visibilitychange', poll);
        const timer = setInterval(() => { if (tracking.current) setNow(Date.now() + clockOffset.current); }, 1000);
        return () => { sequence.current++; clearInterval(polling); clearInterval(timer); document.removeEventListener('visibilitychange', poll); };
    }, [token, roomId]);
    async function act(path, method, body) {
        if (mutation.current) return;
        mutation.current = true;
        sequence.current++;
        setBusy(true); setError('');
        try { await call(path, method, body); await refresh(); }
        catch (error) { setError(error.message); }
        finally { mutation.current = false; setBusy(false); }
    }
    if (closed) return <section className={playCardClass}>
        <p role="alert">Clash Royale is not available for this account.</p>
        <button type="button" className="btn btn-ghost" onClick={onLeave}>Browse games</button>
    </section>;
    if (!data) return <section className={playCardClass}>
        <p role={error ? 'alert' : 'status'}>{error || 'Checking access…'}</p>
        {roomId && <Link className="btn btn-ghost" to={lobbyPath}>Back to matchmaking</Link>}
    </section>;
    const profile = data.profile;
    const linkDisabled = busy || !!data.queue || activeMatch(data.match) || !data.configured;
    const setup = !data.canQueue && (data.paused ? 'New matches are paused. Existing battles can still be verified.'
        : !data.admin ? 'Matchmaking is not available yet. Check back when the test is open.'
            : !data.configured ? 'Setup required: add a Clash Royale Developer API key to the backend.'
                : 'Setup required: confirm a native Triple Draft Friendly Battle in the official logs.');
    const inMatch = activeMatch(data.match);
    const canPlay = freeDemo && !busy && !!profile?.playerId && data.canQueue && !inMatch && !data.queue;
    return <>
        <section className={playCardClass} aria-label="Clash Royale matchmaking">
            {!roomId && <>
                <header className="clash-play-header"><div><span className="label">Clash Royale</span><h2>Triple Draft</h2></div></header>
                <PregameStakePicker
                    demo={{ checked: freeDemo, disabled: busy || !!data.queue || inMatch, onChange: setFreeDemo }}
                    tiers={clashStakes.map(stake => <button key={stake} type="button" className="lobby-tier-btn"
                        disabled aria-describedby="clash-stake-note">{renderEntryFee(stake)}</button>)}>
                    <p id="clash-stake-note" className="lobby-stake-note">Paid entry is not available. Free Demo only.</p>
                </PregameStakePicker>
                {!inMatch && !data.queue && <PregamePlayButton variant={canPlay ? 'ready' : 'disabled'}
                    disabled={!canPlay} onClick={() => act('/queue', 'POST', { entry: 'free' })}>
                    {freeDemo ? 'Play Demo' : 'Select Free Demo'}
                </PregamePlayButton>}
                {data.queue && <div className="external-search"><span className="external-search-dot" aria-hidden="true" />
                    <span role="status">Searching · {minutes(Math.max(0, Math.floor((now - +new Date(data.queue.joinedAt)) / 1000)))}</span>
                    <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => act('/queue', 'DELETE')}>Cancel</button>
                </div>}
                {!profile && <p className="clash-play-caption">Connect your Clash account to play.</p>}
                {profile && !profile.playerId && <p className="clash-play-caption">Add your Supercell Player ID to play.</p>}
                {setup && <p className="external-tip">{setup}</p>}
                <details className="hiw-wrap clash-game-details">
                    <summary className="hiw-toggle">Game details <span aria-hidden="true">⌄</span></summary>
                    <div className="hiw-dropdown hiw-dropdown--open"><div className="hiw-content">
                        <div className="stat-row"><span>Format</span><span>Friendly 1v1</span></div>
                        <div className="stat-row"><span>Entry fee</span><span>Free</span></div>
                        <p>Find an opponent here, then play Triple Draft in the official Clash Royale app.</p>
                    </div></div>
                </details>
            </>}
            {error && <p role="alert" className="external-error">{error}</p>}
            {inMatch && <Room match={data.match} self={data.self} now={now} busy={busy} act={act} />}
            {roomId && data.match && !inMatch && <section><h2>Match result</h2>
                <ul className="external-history"><MatchResult match={data.match} self={data.self} /></ul>
                <Link className="btn btn-ghost" to={lobbyPath}>Back to matchmaking</Link></section>}
        </section>
        {accountSlot && createPortal(
            <section className={extraCardClass} aria-label="Clash Royale account">
                <h2>{profile ? 'Your account' : 'Connect Clash Royale'}</h2>
                {profile && <Player profile={profile} status="Linked" />}
                {!profile && <p>Connect your player tag to queue for a friendly 1v1.</p>}
                {(!profile?.playerId || linking) && <LinkAccountForm key={profile?.tag || 'new'} currentProfile={profile} call={call}
                    disabled={linkDisabled} onLinked={async () => { await refresh(); setLinking(false); }} />}
                {profile?.playerId && !linking && <div className="external-actions">
                    <small>Player ID: {profile.playerId}</small>
                    <button type="button" className="btn btn-ghost" disabled={linkDisabled} onClick={() => setLinking(true)}>Edit Player ID</button>
                    <button type="button" className="btn btn-ghost" disabled={busy || !!data.queue || activeMatch(data.match)} onClick={() => act('/unlink', 'POST')}>Disconnect</button>
                </div>}
                {profile && linking && <button type="button" className="btn btn-ghost clash-link-cancel" onClick={() => setLinking(false)}>Cancel linking</button>}
                <p className="clash-play-caption">Private test · Not endorsed by Supercell</p>
            </section>, accountSlot)}
        {adminSlot && data.admin && !roomId && createPortal(
            <details className={`${extraCardClass} external-review`}>
                <summary>Test administration</summary><TesterAccess call={call} /><AdminReview call={call} />
            </details>, adminSlot)}
    </>;
}

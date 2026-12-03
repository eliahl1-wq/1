import React, { useEffect, useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import PregamePlayButton from '../components/PregamePlayButton';
import PregameStakePicker, { PregameStakeButton } from '../components/PregameStakePicker';
import { ClashIcon, ClashProgress, ClashResultScreen, ClashSearchCard } from '../components/ClashMatchExperience';
import { MatchScene, MatchSignal } from '../components/MatchPresentation';
import { CLASH_CLASSIC_MODE, CLASH_MODE, clashMatchPath, clashPregamePath, getClashCatalogEntry } from '../constants/modeCatalog';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../utils/apiBase';
import { formatClashPayout } from '../utils/clashResult';
import '../styles/externalGames.css';

const labels = { ready: 'Ready check', baseline: 'Preparing match', armed: 'Confirm start', battle: 'Battle window', completed: 'Verified', disputed: 'Needs review', cancelled: 'Cancelled', expired: 'Expired' };
const seconds = (date, now) => Math.max(0, Math.ceil((new Date(date).getTime() - now) / 1000));
const minutes = duration => `${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, '0')}`;
const time = value => value ? new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';
const activeMatch = match => ['ready', 'baseline', 'armed', 'battle'].includes(match?.state);
const catalogMode = mode => mode === 'classic-1v1' ? CLASH_CLASSIC_MODE : CLASH_MODE;
const modeTitle = mode => getClashCatalogEntry(catalogMode(mode)).subtitle;
const roomPath = match => clashMatchPath(match.id);
const hasJoined = (match, self) => !match.joined || match.joined.includes(self);
const clashStakes = [2, 5, 10];
const playCardClass = 'game-card main-card pregame-play-card clash-play-content';
const extraCardClass = 'game-card main-card clash-play-content clash-extra-card';
const solAmount = lamports => `${formatClashPayout(lamports)} SOL`;

function PaidQuote({ quote, title = 'SOL match' }) {
    return <div className="clash-paid-quote">
        <div className="clash-card-title"><ClashIcon name="coins" /><strong>{title}</strong></div>
        <dl><div><dt>Your stake</dt><dd>{solAmount(quote.stakeLamports)}</dd></div>
            <div><dt>Platform fee from pot</dt><dd>{solAmount(quote.feeLamports)}</dd></div>
            <div><dt>Winner profit{quote.networkFeesFromPayout ? ' before network fees' : ''}</dt><dd>{solAmount(quote.payoutLamports - quote.stakeLamports)}</dd></div>
            <div className="clash-paid-net"><dt>{quote.networkFeesFromPayout ? 'Payout before network fee' : 'Total payout, including stake'}</dt><dd>{solAmount(quote.payoutLamports)}</dd></div></dl>
    </div>;
}

function CopyButton({ value, children }) {
    const [status, setStatus] = useState('');
    return <span className="external-copy"><button type="button" className="btn btn-ghost" onClick={async () => {
        try { await navigator.clipboard.writeText(value); setStatus('Copied'); }
        catch { setStatus('Copy manually'); }
    }}>{children}</button><small aria-live="polite">{status}</small>{status === 'Copy manually' && <input readOnly className="input" aria-label="Copy manually" value={value} onFocus={e => e.target.select()} />}</span>;
}

function Player({ profile, status, caption }) {
    return <div className="external-player">
        <span className="external-avatar" aria-hidden="true">{profile.name.slice(0, 1).toUpperCase()}</span>
        <div>{caption && <small className="clash-player-caption">{caption}</small>}<strong>{profile.name}</strong><small>{profile.tag} · {profile.trophies.toLocaleString()} trophies</small>{profile.clan && <small>{profile.clan}</small>}</div>
        {status && <span className="external-chip" data-positive={['Ready', 'Confirmed', 'Linked'].includes(status) || undefined}>{status}</span>}
    </div>;
}

function LinkAccountForm({ call, onLinked, disabled }) {
    const [tag, setTag] = useState(''), [profile, setProfile] = useState(null);
    const [busy, setBusy] = useState(false), [error, setError] = useState('');
    async function submit(event) {
        event.preventDefault();
        if (busy || disabled) return;
        setBusy(true); setError('');
        try {
            if (!profile) setProfile(await call('/profile', 'POST', { tag }));
            else {
                await call('/link', 'POST', { tag: profile.tag });
                await onLinked();
            }
        } catch (err) { setError(err.message); }
        finally { setBusy(false); }
    }
    return <form className="clash-link-form mp-block mp-no-track" onSubmit={submit}>
            {!profile ? <label>Clash Royale player tag<input className="input" required value={tag} maxLength={16}
                onChange={e => setTag(e.target.value)} placeholder="#PLAYER" autoComplete="off" autoCapitalize="characters" spellCheck={false} disabled={disabled || busy} /></label>
                : <><Player profile={profile} /><p>Confirm this player tag for Free Demo.</p></>}
            {error && <p className="external-error" role="alert">{error}</p>}
            <div className="external-actions">
                {profile && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { setProfile(null); setError(''); }}>Change tag</button>}
                <button type="submit" className="btn btn-primary" disabled={disabled || busy || (!profile && !tag.trim())}>
                    {busy ? 'Checking…' : profile ? 'Connect account' : 'Look up profile'}
                </button>
            </div>
        </form>;
}

function FriendInvitePanel({ invites, self, now, busy, onShare }) {
    const [url, setUrl] = useState('');
    const own = invites.find(invite => invite.by === self);
    const opponent = invites.find(invite => invite.by !== self);
    const qr = useMemo(() => {
        if (!opponent?.url) return null;
        const code = qrcode(0, 'M');
        code.addData(opponent.url);
        code.make();
        return code.createDataURL(5, 20);
    }, [opponent?.url]);
    const timeLeft = invite => {
        const left = seconds(invite.expiresAt, now);
        return left >= 3600 ? `${Math.floor(left / 3600)}h ${minutes(left % 3600)}` : minutes(left);
    };
    return <section className="clash-match-card clash-room-invites" aria-label="Clash friend invites">
        <h3 className="clash-card-title"><ClashIcon name="link" />Add each other in Clash</h3>
        <p>Already friends? Skip this step. Otherwise, one player opens Clash Royale → Social → Add Friends → Share Link, then pastes a fresh link here.</p>
        <form className="clash-room-form" onSubmit={async event => { event.preventDefault(); if (!busy && url.trim() && await onShare(url.trim())) setUrl(''); }}>
            <label htmlFor="clash-friend-url">Your Clash friend link</label>
            <input id="clash-friend-url" type="url" inputMode="url" className="input" maxLength={512} required autoComplete="off"
                placeholder="https://link.clashroyale.com/…" value={url} onChange={event => setUrl(event.target.value)} disabled={busy} />
            <button type="submit" className="btn btn-ghost" disabled={busy || !url.trim()}>{own ? 'Replace friend link' : 'Share friend link'}</button>
        </form>
        {own && <p>Your link: {seconds(own.expiresAt, now) ? `about ${timeLeft(own)} left` : 'expired'}</p>}
        {opponent && (seconds(opponent.expiresAt, now) ? (
            <div className="clash-invite-actions">
                {qr && <img className="clash-invite-qr" width={152} height={152} alt="Scan to add your opponent in Clash Royale" src={qr} />}
                <div>
                    <a className="btn btn-primary" href={opponent.url} target="_blank" rel="noopener noreferrer">Add opponent in Clash</a>
                    <CopyButton key={opponent.url} value={opponent.url}>Copy friend link</CopyButton>
                    <p>Estimated expiry: {timeLeft(opponent)}</p>
                </div>
            </div>
        ) : <p>Opponent’s invite expired. Ask for a new one in chat.</p>)}
        <p className="clash-play-caption">Link expiry is estimated from sharing. Links are only shared in this room.</p>
    </section>;
}

function MatchChat({ messages, self, busy, onSend }) {
    const [text, setText] = useState('');
    const log = useRef(null);
    const follow = useRef(true);
    const newest = messages.at(-1);
    const count = newest?.id;
    const sentByMe = newest?.by === self;
    useEffect(() => {
        if (log.current && (follow.current || sentByMe)) log.current.scrollTop = log.current.scrollHeight;
    }, [count, sentByMe]);
    return <section className="clash-match-card clash-room-chat" aria-label="Match chat">
        <header className="external-section-header"><h3 className="clash-card-title"><ClashIcon name="chat" />Match chat</h3><span className="external-chip">Private</span></header>
        <div className="clash-chat-log" role="log" aria-label="Messages" ref={log} onScroll={event => {
            const node = event.currentTarget;
            follow.current = node.scrollHeight - node.clientHeight - node.scrollTop < 36;
        }}>
            {messages.length === 0 && <div className="clash-chat-empty"><ClashIcon name="chat" size={24} /><p>No messages yet.</p><small>Use this space to coordinate your match.</small></div>}
            {messages.map(message => <div key={message.id} className={`clash-chat-message${message.by === self ? ' is-own' : ''}`}>
                <small>{message.by === self ? 'You' : 'Opponent'}{message.at && <time dateTime={message.at}>{time(message.at)}</time>}</small><span>{message.text}</span>
            </div>)}
        </div>
        <form className="clash-room-form" onSubmit={async event => { event.preventDefault(); if (!busy && text.trim() && await onSend(text.trim())) setText(''); }}>
            <label htmlFor="clash-chat-text">Message your opponent</label>
            <input id="clash-chat-text" className="input" autoComplete="off" maxLength={300} value={text}
                onChange={event => setText(event.target.value)} placeholder="Write a message…" disabled={busy} />
            <button className="btn btn-ghost" disabled={busy || !text.trim()}>Send</button>
        </form>
    </section>;
}

function Room({ match, self, now, busy, act }) {
    const format = modeTitle(match.mode);
    const host = match.hostId === self;
    const accepted = match.ready.includes(self);
    const bothJoined = !match.joined || match.joined.length === 2;
    const verifies = match.state === 'battle' && (match.resultSeen || match.resultPending || now >= +new Date(match.battleUntil));
    const startConfirmed = match.startVotes?.includes(self);
    const startsIn = match.opensAt ? seconds(match.opensAt, now) : 0;
    const room = match.room;
    const abortVotes = room?.abortVotes || [];
    const voted = abortVotes.includes(self);
    const roomAction = (action, body) => act(`/matches/${match.id}/${action}`, 'POST', body);
    const roomOpen = seconds(match.deadline, now) > 0;
    const paid = match.paid;
    const myFunding = paid?.funding[self];
    const funded = !paid || match.players.every(player => paid.funding[player.id] === 'confirmed');
    return <div className="clash-match-grid external-room mp-block mp-no-track">
        <section className="clash-match-card clash-match-status" aria-label="Match status" data-phase={verifies ? 'verifying' : match.state}>
        <header className="external-section-header"><div><span className="external-kicker">{format} · {paid ? 'SOL match' : 'Free Demo'}</span><h2>{verifies ? 'Verifying match result…' : labels[match.state]}</h2></div>
            {['ready', 'armed', 'battle'].includes(match.state) && <span className="external-clock"><ClashIcon name={verifies ? 'shield' : 'clock'} size={15} />{verifies ? 'Checking logs' : minutes(seconds(match.deadline, now))}</span>}</header>
        <div className="external-versus">
            {match.players.map(player => <Player key={player.id} profile={player} caption={player.id === self ? 'You' : 'Opponent'} status={match.state === 'ready' ? match.ready.includes(player.id) ? 'Ready' : 'Waiting' : match.state === 'armed' ? match.startVotes?.includes(player.id) ? 'Confirmed' : 'Waiting' : player.id === match.hostId ? 'Host' : 'Challenger'} />)}
        </div>
        <div className="external-actions"><CopyButton value={`${window.location.origin}${roomPath(match)}`}>Copy match room link</CopyButton><small>Only the two matched players can open this room.</small></div>
        {paid && <PaidQuote quote={paid} />}
        {paid && match.state === 'ready' && <div className="clash-paid-funding" aria-label="Stake funding">
            <div className="clash-paid-steps">{match.players.map(player => {
                const state = paid.autoFund && bothJoined && paid.funding[player.id] === 'unfunded' ? 'pending' : paid.funding[player.id];
                return <span key={player.id} data-funding={state}><ClashIcon name={state === 'confirmed' ? 'check' : 'clock'} size={15} />
                    {player.id === self ? 'You' : 'Opponent'}: {({ confirmed: 'Funded', pending: 'Confirming', review: 'Needs review', failed: 'Failed' })[state] || 'Not funded'}
                </span>;
            })}</div>
            {!funded && <p role="status">{!bothJoined ? 'Waiting for both players to accept.' : 'The match can start only after both stakes are confirmed on Solana.'}</p>}
            {!paid.autoFund && myFunding === 'unfunded' && <button className="btn btn-primary" disabled={busy || !bothJoined || seconds(match.deadline, now) < 60 || !!abortVotes.length}
                onClick={() => roomAction('fund', { stakeLamports: paid.stakeLamports })}>Fund {solAmount(paid.stakeLamports)} from balance</button>}
        </div>}
        {match.state === 'ready' && <><p>{!bothJoined ? 'Waiting for your opponent to accept the match.' : accepted ? 'Ready. Waiting for your opponent.' : 'Once you can invite each other in Clash, mark yourself ready.'}</p>
            <button className="btn btn-primary" disabled={!bothJoined || !funded || accepted || busy || !roomOpen || !!abortVotes.length} onClick={() => roomAction('ready', { accept: true })}>Ready to play</button></>}
        {match.state === 'baseline' && <p>Reading both official battle logs. Do not start a battle yet.</p>}
        {match.state === 'armed' && <>
            <p>{startConfirmed ? 'Waiting for your opponent to confirm. Do not start in Clash yet.' : 'Both players are ready. Confirm when you are about to play, then wait for the start signal.'}</p>
            <button type="button" className="btn btn-primary" disabled={startConfirmed || busy || !roomOpen || !!abortVotes.length}
                onClick={() => roomAction('start')}>Confirm start</button>
        </>}
        {match.state === 'battle' && (verifies ? <div role="status" className="external-tip">
            <strong>{match.resultPending ? 'Both battle logs agree. Final check in progress.' : match.resultSeen ? 'Match found in a battle log.' : 'Waiting for Clash Royale’s battle logs.'}</strong>
            <p>{match.resultSeen && !match.resultPending ? 'Waiting for a matching result in both logs. ' : ''}Do not play a rematch. The result will update automatically.</p>
        </div>
            : startsIn > 0 ? <p>Wait {startsIn} seconds before starting.</p>
            : <><p>{host ? `Invite your opponent to a ${format} Friendly Battle from Social in Clash Royale.` : `Accept your opponent’s ${format} Friendly Battle in Clash Royale.`}</p>
                <div className="external-tip clash-start-signal"><ClashIcon name="sword" size={21} /><div><strong>Start in Clash now.</strong> Play exactly one {format} battle before {time(match.battleUntil)}. When you finish, wait here for the logs even if nothing appears immediately. Do not replay.</div></div></>)}
        </section>
        {match.state === 'ready' && room && roomOpen && <FriendInvitePanel invites={room.friendInvites} self={self} now={now} busy={busy} onShare={url => roomAction('friend-invite', { url })} />}
        {room && roomOpen && <MatchChat messages={room.chat} self={self} busy={busy} onSend={text => roomAction('chat', { text })} />}
        {room?.canAbort && roomOpen && <section className="clash-match-card clash-room-abort" aria-label="Abort options">
        <h3 className="clash-card-title"><ClashIcon name="flag" />Match controls</h3>
            <p role="status">{voted ? 'Abort requested. Waiting for your opponent.' : abortVotes.length ? 'Your opponent requested an abort. Both must agree.' : 'Both players must agree to abort before the battle window starts.'}</p>
            <button className={`btn ${voted ? 'btn-ghost' : 'clash-abort-button'}`} disabled={busy}
                onClick={() => roomAction('abort', { requested: !voted })}>
                {voted ? 'Withdraw abort request' : abortVotes.length ? 'Confirm abort' : 'Abort game'}
            </button>
        </section>}
    </div>;
}

function MatchResult({ match, self, showLink = true }) {
    const opponent = match.players.find(player => player.id !== self);
    const score = match.result?.scores;
    return <li className="external-result">
        <span><strong>{match.result ? match.result.winnerId == null ? 'Draw' : match.result.winnerId === self ? 'Victory' : 'Defeat' : labels[match.state]}</strong><small>vs {opponent?.name || 'Unknown'} · {modeTitle(match.mode)}</small></span>
        <span>{score ? `${score[self]}–${score[opponent?.id]}` : null}{showLink && <small><Link to={roomPath(match)}>{new Date(match.createdAt).toLocaleDateString()} · Details</Link></small>}</span>
    </li>;
}

function MatchEntrance({ match, self, now, busy, onJoin }) {
    const opponent = match.players.find(player => player.id !== self);
    return <section className="clash-match-entrance" aria-label="Match found">
        <div className="external-section-header"><span className="clash-found-icon"><ClashIcon name="sword" size={23} /></span><span className="external-clock"><ClashIcon name="clock" size={15} />{minutes(seconds(match.deadline, now))}</span></div>
        <div><span className="external-kicker">{modeTitle(match.mode)} · {match.paid ? (match.paid.stakeUsd ? `$${match.paid.stakeUsd} · ` : '') + solAmount(match.paid.stakeLamports) : 'Free Demo'}</span><h2>Match found</h2></div>
        {opponent && <Player profile={opponent} caption="Opponent" />}
        <p>Accept to open the private match room. The battle starts only after both players mark ready there.</p>
        <PregamePlayButton variant="ready" disabled={busy || !seconds(match.deadline, now)} onClick={onJoin}>
            {busy ? 'Accepting…' : match.paid?.autoFund ? `Accept match · ${solAmount(match.paid.stakeLamports)}` : 'Accept match'}
        </PregamePlayButton>
    </section>;
}

export function ClashMatchPage() {
    const { roomId } = useParams();
    useEffect(() => {
        document.title = 'Clash Match Room | Arenifi';
        window.scrollTo(0, 0);
    }, [roomId]);
    return <ClashPlayContent key={roomId} roomId={roomId} />;
}

function ClassicSoloCheck({ call, linked }) {
    const [baseline, setBaseline] = useState(null);
    const [sample, setSample] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    async function read(start) {
        setBusy(true); setError('');
        try {
            const rows = await call('/admin/own-battles');
            if (start) {
                setBaseline(new Set(rows.map(row => row.battleTime)));
                setSample(null);
            } else {
                setSample(rows.filter(row => row.sizes?.[0] === 1 && row.sizes?.[1] === 1 && !baseline.has(row.battleTime)));
            }
        } catch (error) { setError(error.message); }
        finally { setBusy(false); }
    }
    return <details className="clash-play-section external-review">
        <summary>Solo test · Admin only</summary>
        <p>Check that Arenifi can read a new 1v1 from your own battle log without using the Arenifi queue. This does not verify a Friendly Battle or award a result.</p>
        {!linked && <p>Connect your Clash profile before starting the solo test.</p>}
        {baseline && <p>Now play a 1v1 using the normal Battle button in Clash Royale. When it ends, come back and check the log.</p>}
        <div className="external-actions">
            <button type="button" className="btn btn-ghost" disabled={busy || !linked} onClick={() => read(true)}>{baseline ? 'Start over' : 'Start solo test'}</button>
            {baseline && <button type="button" className="btn btn-primary" disabled={busy || !linked} onClick={() => read(false)}>Check battle log</button>}
        </div>
        {error && <p className="external-error" role="alert">{error}</p>}
        {sample && (sample.length
            ? <><p role="status">Found {sample.length} new 1v1 log {sample.length === 1 ? 'entry' : 'entries'}.</p><pre>{JSON.stringify(sample, null, 2)}</pre></>
            : <p role="status">No new 1v1 in the log yet. Check again after your battle appears in Clash Royale.</p>)}
    </details>;
}

function AdminReview({ call }) {
    const [filter, setFilter] = useState('');
    const [paidOnly, setPaidOnly] = useState(false);
    const [userId, setUserId] = useState('');
    const [data, setData] = useState(null), [error, setError] = useState(''), [samples, setSamples] = useState(null), [busy, setBusy] = useState(false);
    const [reviewNote, setReviewNote] = useState('');
    async function run(action = 'load', matchId) {
        setError(''); setBusy(true);
        try {
            if (action === 'sample') setSamples(await call('/admin/own-battles'));
            else {
                if (action === 'toggle') await call('/admin/pause', 'POST', { paused: !data.paused });
                if (action === 'payout' || action === 'refund') {
                    await call(`/admin/matches/${matchId}/settlement`, 'POST', { decision: action, note: reviewNote });
                    setReviewNote('');
                }
                setData(await call(`/admin?${new URLSearchParams({ state: filter, userId: userId.trim(), ...(paidOnly && { paid: 'open' }) })}`));
            }
        } catch (error) { setError(error.message); } finally { setBusy(false); }
    }
    return <details className="clash-play-section external-review"><summary>Internal operations</summary>
        <form className="external-tools" onSubmit={e => { e.preventDefault(); run(); }}><label>Match state<select className="input" value={filter} onChange={e => setFilter(e.target.value)}><option value="">All states</option>{Object.entries(labels).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></label>
            <label>Arenifi account ID<input className="input" value={userId} onChange={e => setUserId(e.target.value)} pattern="[a-fA-F0-9]{24}" placeholder="Optional" /></label>
            <label><input type="checkbox" checked={paidOnly} onChange={e => setPaidOnly(e.target.checked)} /> Open SOL matches only</label>
            <button className="btn btn-ghost" disabled={busy}>Load review</button></form>
        {error && <p role="alert" className="external-error">{error}</p>}
        {data && <><p>Provider: {data.provider.status} · {data.provider.at ? time(data.provider.at) : 'not checked'} · Matchmaking: {data.paused ? 'paused' : 'open subject to configuration'}. {data.realStakes ? 'SOL matches configured; results reviewed by an admin.' : data.realStakesRequested ? 'SOL requested, but the wallet or stake configuration is incomplete.' : 'Real stakes are disabled.'}</p>
            <div className="external-actions"><button className="btn btn-ghost" disabled={busy} onClick={() => run('sample')}>Inspect own battle modes</button><button className="btn btn-ghost" disabled={busy} onClick={() => run('toggle')}>{data.paused ? 'Resume matchmaking' : 'Pause matchmaking'}</button></div>
            {samples && <details open><summary>Own official battle metadata</summary><pre>{JSON.stringify(samples, null, 2)}</pre></details>}
            {Object.entries({ Matches: data.matches, 'Queue entries': data.queued, 'Account links': data.links, 'Administrative audit': data.audit }).map(([label, rows]) => <details key={label}><summary>{label} ({rows.length}, latest 40)</summary>
                {rows.map((row, index) => <details key={row._id || index}><summary>{row.profile?.name || row.players?.map(p => p.name).join(' vs ') || row.event || row._id} {row.state && `· ${labels[row.state] || row.state}`}</summary>
                    {label === 'Matches' && row.paid?.status === 'awaiting_review' && <div className="external-tools">
                        <label>Review note<input className="input" value={reviewNote} onChange={event => setReviewNote(event.target.value)} maxLength={300} /></label>
                        <button className="btn btn-ghost" disabled={busy || reviewNote.trim().length < 8} onClick={() => run('payout', row._id)}>Approve verified result</button>
                        <button className="btn btn-ghost" disabled={busy || reviewNote.trim().length < 8} onClick={() => run('refund', row._id)}>Refund both players</button>
                    </div>}
                    <pre>{JSON.stringify(row, null, 2)}</pre></details>)}</details>)}
        </>}
    </details>;
}

function TesterAccess({ call, mode }) {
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
        <CopyButton value={`${window.location.origin}${clashPregamePath({ mode })}`}>Copy tester lobby link</CopyButton>
    </section>;
}

export default function ClashPlayContent({ mode = CLASH_MODE, roomId, onLeave, renderEntryFee, accountSlot, adminSlot }) {
    const { token } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const classic = mode === CLASH_CLASSIC_MODE;
    const format = getClashCatalogEntry(mode).subtitle;
    const [data, setData] = useState(null), [closed, setClosed] = useState(false), [error, setError] = useState('');
    const [busy, setBusy] = useState(false), [now, setNow] = useState(Date.now());
    const [freeDemo, setFreeDemo] = useState(true);
    const [stake, setStake] = useState(null);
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
            const params = new URLSearchParams();
            if (roomId) params.set('room', roomId);
            if (classic) params.set('mode', 'classic-1v1');
            const next = await call(params.size ? `/state?${params}` : '/state');
            if (sequence.current === id) {
                const serverTime = +new Date(next.serverNow);
                if (next.serverNow && Number.isFinite(serverTime)) clockOffset.current = serverTime - Date.now();
                setNow(Date.now() + clockOffset.current);
                tracking.current = !!next.queue || activeMatch(next.match);
                setData(next); setError('');
                if (!roomId && !location.state?.stayInClashLobby && activeMatch(next.match) && hasJoined(next.match, next.self)) {
                    navigate(roomPath(next.match), { replace: true });
                }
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
        setData(null); setError(''); setClosed(false);
        refresh();
        const poll = () => { if ((!document.hidden || tracking.current) && !reading.current && !mutation.current && !inaccessibleRoom.current) refresh(); };
        const polling = setInterval(poll, 2500);
        document.addEventListener('visibilitychange', poll);
        const timer = setInterval(() => { if (tracking.current) setNow(Date.now() + clockOffset.current); }, 1000);
        return () => { sequence.current++; clearInterval(polling); clearInterval(timer); document.removeEventListener('visibilitychange', poll); };
    }, [token, roomId, mode]);
    async function act(path, method, body) {
        if (mutation.current) return false;
        mutation.current = true;
        sequence.current++;
        setBusy(true); setError('');
        try { await call(path, method, body); await refresh(); return true; }
        catch (error) { setError(error.message); return false; }
        finally { mutation.current = false; setBusy(false); }
    }
    async function enterMatch(match) {
        if (await act(`/matches/${match.id}/join`, 'POST', match.paid?.autoFund ? { stakeLamports: match.paid.stakeLamports } : undefined) && !roomId && location.state?.stayInClashLobby) {
            navigate(roomPath(match));
        }
    }
    if (roomId) {
        const match = data?.match;
        const back = clashPregamePath({ mode: catalogMode(match?.mode) });
        const terminal = match && !activeMatch(match);
        const reviewing = match?.state === 'battle' && (match.resultSeen || match.resultPending || now >= +new Date(match.battleUntil));
        return <main className={`clash-match-shell clash-play-content${terminal ? ' clash-match-shell--result' : ''}`}>
            <header className="clash-match-header">
                <Link className="clash-match-back" to={back} state={{ stayInClashLobby: true }}>← Back to lobby</Link>
                <span className="external-kicker">Clash Royale{match ? ` · ${modeTitle(match.mode)}` : ''}</span>
                <h1>{terminal ? 'Match result' : 'Match room'}</h1>
            </header>
            {match && !terminal && hasJoined(match, data.self) && <ClashProgress state={match.state} reviewing={reviewing} />}
            {error && <p className="external-error" role="alert">{error}</p>}
            {!match && !error && (closed ? <section className="clash-match-card">
                <p role="alert">Clash Royale is not available for this account.</p>
            </section> : <MatchScene eyebrow="Clash Royale" title="Opening match room…" icon="link" motion="pulse">
                <div role="status" className="match-scene__detail">Checking access to your private match.</div>
            </MatchScene>)}
            {match && (!terminal
                ? (hasJoined(match, data.self)
                    ? <Room match={match} self={data.self} now={now} busy={busy} act={act} />
                    : <section className="clash-match-card"><MatchEntrance match={match} self={data.self} now={now} busy={busy} onJoin={() => enterMatch(match)} /></section>)
                : <ClashResultScreen match={match} self={data.self} format={modeTitle(match.mode)} back={back} />)}
        </main>;
    }
    if (closed) return <section className={playCardClass}>
        <p role="alert">Clash Royale is not available for this account.</p>
        <button type="button" className="btn btn-ghost" onClick={onLeave}>Browse games</button>
    </section>;
    if (!data) return <section className={playCardClass}>
        {error ? <p role="alert">{error}</p> : <div className="clash-play-heading" role="status">
            <MatchSignal icon="link" compact motion="pulse" />
            <p>Checking match access…</p>
        </div>}
    </section>;
    const profile = data.profile;
    const linkDisabled = busy || !!data.queue || activeMatch(data.match) || !data.configured;
    const setup = !data.canQueue && (data.paused ? 'New matches are paused. Existing battles can still be verified.'
        : !data.admin ? 'Matchmaking is not available yet. Check back when the test is open.'
            : !data.configured ? 'Setup required: add a Clash Royale Developer API key to the backend.'
                : `Setup required: confirm a ${format} Friendly Battle in the official logs.`);
    const inMatch = activeMatch(data.match);
    const paidTiers = data.paidTiers?.filter(tier => Number.isSafeInteger(tier.stakeUsd)) || [];
    const quote = paidTiers.find(tier => tier.stakeUsd === stake && tier.stakeLamports);
    const canPlay = (freeDemo || !!quote) && !busy && !!profile && data.canQueue && !inMatch && !data.queue;
    return <>
        <section className={playCardClass} aria-label="Clash Royale matchmaking">
            {!inMatch && <>
                <header className="clash-play-header">
                    <div className="clash-play-heading"><span className="clash-lobby-icon"><ClashIcon name="crown" size={23} /></span><div><span className="label">Clash Royale</span><h2>{format}</h2></div></div>
                    <span className="external-chip">Friendly 1v1</span>
                </header>
                <PregameStakePicker
                    demo={{ checked: freeDemo, disabled: busy || !!data.queue || inMatch, onChange: enabled => { setFreeDemo(enabled); setStake(null); } }}
                    tiers={paidTiers.length ? paidTiers.map(tier => <PregameStakeButton key={tier.stakeUsd}
                        active={!freeDemo && stake === tier.stakeUsd} disabled={busy || !!data.queue || !tier.stakeLamports}
                        onClick={() => { setStake(tier.stakeUsd); setFreeDemo(false); }}>{tier.stakeLamports
                            ? renderEntryFee(tier.stakeUsd, { solAmount: tier.stakeLamports / 1_000_000_000 }) : `$${tier.stakeUsd}`}</PregameStakeButton>)
                        : clashStakes.map(amount => <PregameStakeButton key={amount}
                            disabled aria-describedby="clash-stake-note">{renderEntryFee(amount)}</PregameStakeButton>)}>
                    {!paidTiers.some(tier => tier.stakeLamports) && <p id="clash-stake-note" className="lobby-stake-note">{paidTiers.length ? 'Live SOL price is temporarily unavailable.' : 'Paid entry is not available. Free Demo only.'}</p>}
                </PregameStakePicker>
                {!inMatch && !data.queue && <PregamePlayButton variant={canPlay ? 'ready' : 'disabled'}
                    disabled={!canPlay} onClick={() => act('/queue', 'POST', { entry: freeDemo ? 'free' : 'sol', ...(!freeDemo && { stakeUsd: stake }), ...(classic && { mode: 'classic-1v1' }) })}>
                    {freeDemo ? 'Play Demo' : quote ? 'Play' : data.realStakes ? 'Select an entry' : 'Select Free Demo'}
                </PregamePlayButton>}
                {data.queue && <ClashSearchCard format={modeTitle(data.queue.mode)} elapsed={minutes(Math.max(0, Math.floor((now - +new Date(data.queue.joinedAt)) / 1000)))}
                    busy={busy} onCancel={() => act('/queue', 'DELETE')} />}
                {!profile && <p className="clash-play-caption">Connect your Clash account to play.</p>}
                {setup && <p className="external-tip">{setup}</p>}
                {classic && data.admin && !data.queue && !inMatch && <ClassicSoloCheck call={call} linked={!!profile} />}
                <details className="hiw-wrap clash-game-details">
                    <summary className="hiw-toggle">Game details <span aria-hidden="true">⌄</span></summary>
                    <div className="hiw-dropdown hiw-dropdown--open"><div className="hiw-content">
                        <div className="stat-row"><span>Format</span><span>Friendly 1v1</span></div>
                        <div className="stat-row"><span>Entry fee</span><span>{!freeDemo && quote ? renderEntryFee(quote.stakeUsd, { solAmount: quote.stakeLamports / 1_000_000_000 }) : 'Free'}</span></div>
                        {!freeDemo && quote && <>
                            <div className="stat-row"><span>Platform fee from pot</span><span>{solAmount(quote.feeLamports)}</span></div>
                            <div className="stat-row"><span>Winner profit before network fees</span><span>{solAmount(quote.payoutLamports - quote.stakeLamports)}</span></div>
                            <div className="stat-row"><span>Payout before network fee</span><span>{solAmount(quote.payoutLamports)}</span></div>
                        </>}
                        <p>Find an opponent here, then play {format} in the official Clash Royale app.</p>
                    </div></div>
                </details>
            </>}
            {error && <p role="alert" className="external-error">{error}</p>}
            {inMatch && (hasJoined(data.match, data.self)
                ? <Link className="btn btn-primary" to={roomPath(data.match)}>Open match room</Link>
                : <MatchEntrance match={data.match} self={data.self} now={now} busy={busy} onJoin={() => enterMatch(data.match)} />)}
        </section>
        {accountSlot && createPortal(
            <section className={`${extraCardClass} clash-account-card`} aria-label="Clash Royale account">
                <div className="clash-account-heading"><span className="clash-lobby-icon"><ClashIcon name={profile ? 'shield' : 'link'} size={18} /></span><div><span className="external-kicker">Player profile</span><h2>{profile ? 'Your account' : 'Connect Clash Royale'}</h2></div></div>
                {profile && <Player profile={profile} status="Linked" />}
                {!profile && <p>Connect your player tag to queue for a friendly 1v1.</p>}
                {!profile && <LinkAccountForm call={call} disabled={linkDisabled} onLinked={refresh} />}
                {profile && <div className="external-actions">
                    <button type="button" className="btn btn-ghost" disabled={busy || !!data.queue || activeMatch(data.match)} onClick={() => act('/unlink', 'POST')}>Disconnect</button>
                </div>}
                <p className="clash-play-caption">{data.publicDemo ? 'Free Demo · No prizes' : 'Private test'} · Not endorsed by Supercell</p>
            </section>, accountSlot)}
        {adminSlot && data.admin && createPortal(
            <details className={`${extraCardClass} external-review`}>
                <summary>{data.publicDemo ? 'Match administration' : 'Test administration'}</summary>
                {!data.publicDemo && <TesterAccess call={call} mode={mode} />}<AdminReview call={call} />
            </details>, adminSlot)}
    </>;
}

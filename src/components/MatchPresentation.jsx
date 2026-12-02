import '../styles/matchPresentation.css';

const icons = {
    crown: 'M3 8l5 4 4-7 4 7 5-4-2 10H5L3 8Zm3 13h12',
    sword: 'M20 4l-1 6-9 9-5-5 9-9 6-1ZM4 17l3 3m-4 1 4-4',
    flag: 'M5 21V4m0 1c5-5 9 4 14 0v11c-5 4-9-5-14 0',
    check: 'm5 12 4 4L19 6',
    clock: 'M12 8v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
    chat: 'M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.5-3A7.5 7.5 0 1 1 20 11.5Z',
    link: 'M10 14l4-4m-6 7-1 1a3 3 0 0 1-4-4l4-4m9-3 1-1a3 3 0 0 1 4 4l-4 4',
    shield: 'M12 22S5 19 5 13V5l7-3 7 3v8c0 6-7 9-7 9Zm-3-10 2 2 4-4',
    coins: 'M3 8c0 2 4 3 9 3s9-1 9-3-4-3-9-3-9 1-9 3Zm0 0v4c0 2 4 3 9 3s9-1 9-3V8M3 12v4c0 2 4 3 9 3s9-1 9-3v-4',
    radar: 'M12 12 18 6m3 6a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-5 0a4 4 0 1 1-4-4',
    alert: 'M12 8v4m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
    layers: 'm12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5',
    arrow: 'M4 12h15m-6-6 6 6-6 6',
};

export function MatchIcon({ name, size = 18, className }) {
    return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={icons[name]} />
    </svg>;
}

const sparks = [[-77, -49], [-47, -58], [-91, -15], [-67, 25], [-34, 24], [33, 29], [72, 22], [83, -24], [63, -61], [29, -59], [-14, -66]];

export function MatchSignal({ icon, compact = false, motion, className = '' }) {
    return <span className={`match-signal${compact ? ' match-signal--compact' : ''} ${className}`} data-motion={motion} aria-hidden="true">
        {motion === 'celebrate' && sparks.map(([x, y], i) => <i key={i} style={{ '--spark-x': `${x}px`, '--spark-y': `${y}px`, '--spark-delay': `${i * 22}ms` }} />)}
        <span className="match-signal__core"><MatchIcon name={icon} size={compact ? 21 : 31} /></span>
    </span>;
}

export function MatchProgressRail({ steps, current, className = '', label = 'Match progress' }) {
    return <ol className={`match-rail ${className}`} aria-label={label} style={{ '--match-step-count': steps.length }}>
        {steps.map(([name, icon], index) => <li key={name}
            data-step={index === current ? 'current' : index < current ? 'done' : 'next'}
            aria-current={index === current ? 'step' : undefined}>
            <span className="match-rail__icon"><MatchIcon size={16} name={index < current ? 'check' : icon} /></span>
            <span>{name}</span>
        </li>)}
    </ol>;
}

export function MatchScene({ eyebrow, title, description, tone, icon, motion, className = '', children, footer }) {
    return <section className={`match-scene ${className}`} data-tone={tone} aria-label={eyebrow}>
        <header className="match-scene__hero">
            <div className="match-scene__copy">
                <span className="match-scene__eyebrow">{eyebrow}</span>
                <h2>{title}</h2>
                {description && <p>{description}</p>}
            </div>
            <MatchSignal icon={icon} motion={motion} />
        </header>
        {children && <div className="match-scene__body">{children}</div>}
        {footer && <footer className="match-scene__footer">{footer}</footer>}
    </section>;
}

import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Background from '../components/Background';
import AppTopbar from '../components/AppTopbar';
import AppFooter from '../components/AppFooter';
import '../styles/ui.css';
import { setPageSeo, SEO } from '../utils/seo';

import { STEPS, MODES } from '../utils/helpContent.js';
import { isAnalyticsAllowed, isAnalyticsBlocked, isMixpanelConfigured, setAnalyticsConsent } from '../utils/mixpanel.js';

export default function HowItWorks() {
    const navigate = useNavigate();
    const { hash } = useLocation();
    const [analyticsOn, setAnalyticsOn] = useState(isAnalyticsAllowed);
    const analyticsBlocked = isAnalyticsBlocked();

    useEffect(() => {
        setPageSeo(SEO.howItWorks);
    }, []);
    useEffect(() => {
        if (hash === '#analytics-privacy') document.getElementById('analytics-privacy')?.scrollIntoView();
    }, [hash]);

    return (
        <div className="page-shell page-shell--with-topbar page-shell--scroll">
            <Background />
            <AppTopbar />

            <div className="page-content info-page">
                <div className="info-hero">
                    <p className="label">Guide</p>
                    <h1 className="info-hero-title">How Arenifi works</h1>
                    <p className="info-hero-sub">
                        Try a free demo without signing up or depositing. The five steps below are only for optional SOL-staked play.
                    </p>
                </div>

                <section className="info-section info-cta-block">
                    <h2 className="info-section-title">Start with Free Demo</h2>
                    <p className="info-hero-sub">Pick Agar, Slither or Surviv and select Free Demo. Your demo balance is simulated and cannot be withdrawn. When something worth sharing is about to happen, open Clips in the arena to record it locally.</p>
                    <button type="button" className="btn btn-primary" onClick={() => navigate('/gamemodes')}>Choose a game</button>
                </section>

                <h2 className="info-section-title">Optional SOL-staked play</h2>
                <div className="info-steps">
                    {STEPS.map((step) => (
                        <div key={step.num} className="info-step-card">
                            <div className="info-step-icon" aria-hidden="true">{step.icon}</div>
                            <div className="info-step-body">
                                <span className="info-step-num">{step.num}</span>
                                <h3 className="info-step-title">{step.title}</h3>
                                <p className="info-step-desc">{step.desc}</p>
                            </div>
                        </div>
                    ))}
                </div>

                <section className="info-section">
                    <h2 className="info-section-title">Game modes</h2>
                    <div className="info-modes-grid">
                        {MODES.map((mode) => (
                            <div key={mode.name} className="info-mode-card">
                                <h3>{mode.name}</h3>
                                <p>{mode.desc}</p>
                                <span className="info-mode-stake mono">{mode.stakes} entry</span>
                            </div>
                        ))}
                    </div>
                </section>

                <section className="info-section info-cta-block">
                    <h2 className="info-section-title">Ready to play?</h2>
                    <p className="info-hero-sub" style={{ marginBottom: '20px' }}>
                        Choose a game mode and review the current entry option before you play.
                    </p>
                    <div className="info-cta-row">
                        <button type="button" className="btn btn-primary" onClick={() => navigate('/register')}>
                            Create account
                        </button>
                        <button type="button" className="btn btn-ghost" onClick={() => navigate('/')}>
                            Go to lobby
                        </button>
                    </div>
                </section>

                <section id="analytics-privacy" className="info-section">
                    <h2 className="info-section-title">Analytics privacy</h2>
                    <p className="info-hero-sub">Optional analytics count broad actions such as joining a game or saving a clip. They are off by default and do not send video, account names, wallet details or stake amounts. Changing this setting does not affect your ability to play or record a clip.</p>
                    <label>
                        <input type="checkbox" checked={analyticsOn && !analyticsBlocked} disabled={analyticsBlocked || !isMixpanelConfigured()} onChange={event => setAnalyticsOn(setAnalyticsConsent(event.target.checked))} />
                        Allow optional analytics
                    </label>
                    {analyticsBlocked && <p>Your browser privacy signal keeps optional analytics off.</p>}
                </section>
            </div>

            <AppFooter />
        </div>
    );
}

import React, { useEffect, useState } from 'react';
import Background from '../components/Background';
import AppTopbar from '../components/AppTopbar';
import AppFooter from '../components/AppFooter';
import '../styles/ui.css';
import { setPageSeo, SEO, SITE_URL } from '../utils/seo';

import { FAQ_ITEMS } from '../utils/helpContent.js';

export default function Faq() {
    const [openIndex, setOpenIndex] = useState(0);

    useEffect(() => {
        setPageSeo({
            ...SEO.faq,
            structuredData: {
                '@context': 'https://schema.org',
                '@graph': [
                    {
                        '@type': 'FAQPage',
                        mainEntity: FAQ_ITEMS.map(item => ({
                            '@type': 'Question',
                            name: item.q,
                            acceptedAnswer: {
                                '@type': 'Answer',
                                text: item.a,
                            },
                        })),
                    },
                    {
                        '@type': 'BreadcrumbList',
                        itemListElement: [
                            { '@type': 'ListItem', position: 1, name: 'Arenifi', item: `${SITE_URL}/` },
                            { '@type': 'ListItem', position: 2, name: 'FAQ', item: `${SITE_URL}/faq` },
                        ],
                    },
                ],
            },
        });
    }, []);

    return (
        <div className="page-shell page-shell--with-topbar page-shell--scroll">
            <Background />
            <AppTopbar />

            <div className="page-content info-page" style={{ maxWidth: '720px' }}>
                <div className="info-hero">
                    <p className="label">Help</p>
                    <h1 className="info-hero-title">FAQ</h1>
                    <p className="info-hero-sub">
                        Everything you need to know about playing, depositing, and cashing out.
                    </p>
                </div>

                <div className="faq-list">
                    {FAQ_ITEMS.map((item, i) => {
                        const isOpen = openIndex === i;
                        return (
                            <div key={item.q} className={`faq-item${isOpen ? ' faq-item--open' : ''}`}>
                                <button
                                    type="button"
                                    className="faq-question"
                                    onClick={() => setOpenIndex(isOpen ? -1 : i)}
                                    aria-expanded={isOpen}
                                >
                                    <span>{item.q}</span>
                                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"
                                        style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0)', transition: '0.2s', flexShrink: 0 }}>
                                        <path d="M6 9l6 6 6-6" />
                                    </svg>
                                </button>
                                <div className="faq-answer">
                                    <p>{item.a}</p>
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div className="info-cta-block" style={{ marginTop: '32px' }}>
                    <p className="info-hero-sub">
                        Still have questions?{' '}
                        <a href="mailto:support@arenifi.fun" className="text-accent" style={{ textDecoration: 'none', fontWeight: 600 }}>
                            Contact support
                        </a>
                    </p>
                </div>
            </div>

            <AppFooter showStatus={false} />
        </div>
    );
}

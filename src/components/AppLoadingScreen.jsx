import React from 'react';
import BrandLogo from './BrandLogo';
import { MatchSignal } from './MatchPresentation';

export default function AppLoadingScreen() {
    return (
        <div className="app-loading" role="status" aria-label="Loading">
            <div className="app-loading-brand">
                <BrandLogo className="brand-lockup--loading" labelled />
            </div>
            <MatchSignal icon="layers" compact motion="pulse" />
        </div>
    );
}

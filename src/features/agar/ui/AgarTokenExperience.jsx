import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AGAR, hasAgarMint, isAgarLaunchReady, normalizeArenifiTokenName, normalizeArenifiTokenSymbol } from '../config/agarConfig';
import { useAgarMarketData } from '../market/useAgarMarketData';
import { useAgarBalance } from '../wallet/useAgarBalance';
import AgarTokenModal from './AgarTokenModal';
import { AgarTokenContext } from './AgarTokenContext';
import { useAuth } from '../../../context/AuthContext';
import { API_URL } from '../../../utils/apiBase';
import './agar.css';

const HIDDEN_ROUTES = new Set(['/game', '/slither-game', '/surviv-game']);

export default function AgarTokenExperience({ children, config = AGAR }) {
    const location = useLocation();
    const [modalOpen, setModalOpen] = useState(false);
    const [initialAction, setInitialAction] = useState('');
    const [publicConfig, setPublicConfig] = useState(null);
    const { user, token, refreshUser } = useAuth();

    useEffect(() => {
        let active = true;
        setPublicConfig(null);
        const load = async () => {
            try {
                let response = token ? await fetch(`${API_URL}/api/agar/config`, {
                    cache: 'no-store',
                    headers: { Authorization: `Bearer ${token}` },
                }) : null;
                // Public fallback is authoritative only when AGAR_ADMIN_ONLY is
                // disabled on the backend. Admin preview still requires auth.
                if (!response?.ok) response = await fetch(`${API_URL}/api/agar/public-config`, { cache: 'no-store' });
                if (!response.ok) return;
                const payload = await response.json();
                if (active) setPublicConfig(payload);
            } catch {
                // The safe fallback keeps every AGAR feature in Coming Soon mode.
            }
        };
        load();
        const interval = window.setInterval(load, 30_000);
        return () => {
            active = false;
            window.clearInterval(interval);
        };
    }, [token]);

    const runtimeConfig = useMemo(() => ({
        ...config,
        enabled: publicConfig?.accessGranted === true && publicConfig?.enabled === true,
        mint: publicConfig?.accessGranted === true ? (publicConfig?.mint || '') : '',
        decimals: publicConfig?.decimals ?? config.decimals,
        name: normalizeArenifiTokenName(publicConfig?.name ?? config.name),
        symbol: normalizeArenifiTokenSymbol(publicConfig?.symbol ?? config.symbol),
    }), [config, publicConfig]);
    const launchReady = isAgarLaunchReady(runtimeConfig);
    // Local fixture mode can read public token prices using VITE_AGAR_MINT.
    // Account balances and trading still use the local server's launch config.
    const marketPreview = import.meta.env.DEV && !launchReady && hasAgarMint(config);
    const marketMint = marketPreview ? config.mint : runtimeConfig.mint;
    const marketConfig = useMemo(() => ({
        ...config,
        enabled: launchReady || marketPreview,
        mint: marketMint,
    }), [config, launchReady, marketMint, marketPreview]);
    const market = useAgarMarketData(marketConfig);
    const wallet = useAgarBalance(runtimeConfig, user?.depositAddress || '', token);
    const refreshAccountBalance = useCallback(
        () => refreshUser({ forceBalance: true }),
        [refreshUser],
    );

    const openAgarModal = useCallback(({ action = '' } = {}) => {
        setInitialAction(action);
        setModalOpen(true);
    }, []);
    const closeModal = useCallback(() => {
        setModalOpen(false);
        setInitialAction('');
    }, []);

    const contextValue = useMemo(() => ({
        openAgarModal,
        closeAgarModal: closeModal,
        snapshot: market.snapshot,
        marketLoading: market.loading,
        launchReady,
        marketPreview,
        walletBalance: wallet.balance,
        balanceLoading: wallet.loading,
        refreshAgarBalance: wallet.refresh,
        config: runtimeConfig,
        publicConfig,
    }), [
        closeModal,
        launchReady,
        marketPreview,
        market.loading,
        market.snapshot,
        openAgarModal,
        publicConfig,
        runtimeConfig,
        wallet.balance,
        wallet.loading,
        wallet.refresh,
    ]);

    const modalHidden = HIDDEN_ROUTES.has(location.pathname);

    return (
        <AgarTokenContext.Provider value={contextValue}>
            {children}
            {!modalHidden && (
                <AgarTokenModal
                    open={modalOpen}
                    onClose={closeModal}
                    initialAction={initialAction}
                    snapshot={market.snapshot}
                    marketLoading={market.loading}
                    marketError={market.error}
                    marketMint={marketMint}
                    marketPreview={marketPreview}
                    walletBalance={wallet.balance}
                    balanceLoading={wallet.loading}
                    balanceError={wallet.error}
                    accountAddress={user?.depositAddress || ''}
                    accountSolBalance={Number(user?.balanceSol ?? user?.balance ?? 0) || 0}
                    accountSolPrice={Number(user?.solPrice) || 0}
                    authToken={token}
                    refreshAgarBalance={wallet.refresh}
                    refreshAccountBalance={refreshAccountBalance}
                    config={runtimeConfig}
                />
            )}
        </AgarTokenContext.Provider>
    );
}

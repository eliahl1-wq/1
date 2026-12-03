import { useEffect, useRef } from 'react';
import '../styles/appearanceDialog.css';

const GAME_OPTIONS = [
    { id: 'slither', label: 'Slither' },
    { id: 'agar', label: 'Agar' },
    { id: 'surviv', label: 'Surviv' },
];

export default function AppearanceDialog({ game, onGameChange, onDismiss, children }) {
    const dialogRef = useRef(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        dialog.showModal();
        return () => dialog.close();
    }, []);

    return (
        <dialog
            ref={dialogRef}
            className="appearance-dialog"
            aria-labelledby="appearance-title"
            onCancel={event => {
                event.preventDefault();
                onDismiss();
            }}
            onClick={event => {
                if (event.target === event.currentTarget) onDismiss();
            }}
        >
            <header className="appearance-header">
                <h2 id="appearance-title">Customize Appearance</h2>
                <button type="button" className="appearance-icon-button" aria-label="Close appearance editor" onClick={onDismiss}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                        <path d="m6 6 12 12M18 6 6 18" />
                    </svg>
                </button>
                <div className="appearance-games" role="group" aria-label="Game">
                    {GAME_OPTIONS.map(option => (
                        <button key={option.id} type="button" aria-pressed={game === option.id} onClick={() => onGameChange(option.id)}>
                            {option.label}
                        </button>
                    ))}
                </div>
            </header>
            <div className="appearance-body">{children}</div>
            <footer className="appearance-footer">
                <button type="button" className="btn btn-primary appearance-done" onClick={onDismiss}>Done</button>
            </footer>
        </dialog>
    );
}

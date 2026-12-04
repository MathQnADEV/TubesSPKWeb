import { Link } from '@inertiajs/react';
import { Calculator, ClipboardPen, Home, Map, Menu, X } from 'lucide-react';
import { useState } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import { home } from '@/routes';
import {
    calculation,
    dashboard as priorityDashboard,
    data,
} from '@/routes/spk';

export type SiteNavKey = 'home' | 'dashboard' | 'calculation' | 'data';

const LINKS: {
    key: SiteNavKey;
    label: string;
    href: () => string;
    icon: typeof Home;
}[] = [
    { key: 'home', label: 'Beranda', href: () => home.url(), icon: Home },
    {
        key: 'dashboard',
        label: 'Peta Prioritas',
        href: () => priorityDashboard.url(),
        icon: Map,
    },
    {
        key: 'calculation',
        label: 'Perhitungan',
        href: () => calculation.url(),
        icon: Calculator,
    },
    {
        key: 'data',
        label: 'Input Data',
        href: () => data.url(),
        icon: ClipboardPen,
    },
];

/**
 * Navigasi utama aplikasi: logo + tautan ke halaman-halaman SPK.
 */
export function SiteNav({ active }: { active: SiteNavKey }) {
    const [open, setOpen] = useState(false);

    return (
        <nav className="sticky top-0 z-40 border-b border-white/10 bg-[#090f1d]/80 backdrop-blur-xl">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
                <Link
                    href={home.url()}
                    className="flex min-w-0 items-center gap-2.5"
                >
                    <AppLogoIcon className="h-9 w-9 shrink-0" />
                    <span className="min-w-0 leading-tight">
                        <span className="block truncate text-sm font-extrabold text-white">
                            SPK Mitigasi Banjir
                        </span>
                        <span className="block truncate text-[11px] text-slate-400">
                            Sulawesi Selatan • AHP-TOPSIS
                        </span>
                    </span>
                </Link>

                <div className="hidden items-center gap-1 md:flex">
                    {LINKS.map(({ key, label, href, icon: Icon }) => (
                        <Link
                            key={key}
                            href={href()}
                            className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                                active === key
                                    ? 'bg-[#facc15] text-[#090f1d]'
                                    : 'text-slate-200 hover:bg-white/[0.08]'
                            }`}
                        >
                            <Icon className="h-3.5 w-3.5" />
                            {label}
                        </Link>
                    ))}
                </div>

                <button
                    type="button"
                    onClick={() => setOpen((value) => !value)}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-slate-100 md:hidden"
                    aria-label={open ? 'Tutup menu' : 'Buka menu'}
                    aria-expanded={open}
                >
                    {open ? (
                        <X className="h-4 w-4" />
                    ) : (
                        <Menu className="h-4 w-4" />
                    )}
                </button>
            </div>

            {open && (
                <div className="border-t border-white/10 px-4 py-2 md:hidden">
                    {LINKS.map(({ key, label, href, icon: Icon }) => (
                        <Link
                            key={key}
                            href={href()}
                            onClick={() => setOpen(false)}
                            className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                                active === key
                                    ? 'bg-[#facc15] text-[#090f1d]'
                                    : 'text-slate-200'
                            }`}
                        >
                            <Icon className="h-4 w-4" />
                            {label}
                        </Link>
                    ))}
                </div>
            )}
        </nav>
    );
}

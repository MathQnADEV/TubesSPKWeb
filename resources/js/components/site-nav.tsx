import { Link } from '@inertiajs/react';
import {
    ArrowRight,
    Calculator,
    ClipboardPen,
    Home,
    Map,
    Menu,
    X,
} from 'lucide-react';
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
 * Navigasi utama aplikasi. Varian "dark" untuk halaman aplikasi,
 * varian "light" untuk halaman pembuka.
 */
export function SiteNav({
    active,
    variant = 'dark',
}: {
    active: SiteNavKey;
    variant?: 'dark' | 'light';
}) {
    const [open, setOpen] = useState(false);
    const light = variant === 'light';
    const onLanding = active === 'home';
    const links =
        light && onLanding
            ? LINKS.filter((link) => link.key !== 'home')
            : LINKS;

    return (
        <nav
            className={`sticky top-0 z-40 border-b backdrop-blur-xl ${
                light
                    ? 'border-slate-200/80 bg-white/85'
                    : 'border-white/10 bg-[#090f1d]/80'
            }`}
        >
            <div
                className={`mx-auto flex items-center justify-between gap-3 px-4 sm:px-6 ${
                    light ? 'max-w-7xl py-3.5' : 'max-w-6xl py-2.5'
                }`}
            >
                <Link
                    href={home.url()}
                    className="flex min-w-0 items-center gap-2.5"
                >
                    <AppLogoIcon className="h-9 w-9 shrink-0" />
                    <span className="min-w-0 leading-tight">
                        <span
                            className={`block truncate text-sm font-extrabold ${
                                light ? 'text-slate-900' : 'text-white'
                            }`}
                        >
                            SPK Mitigasi Banjir
                        </span>
                        <span
                            className={`block truncate text-[11px] ${
                                light ? 'text-slate-500' : 'text-slate-400'
                            }`}
                        >
                            Sulawesi Selatan • AHP-TOPSIS
                        </span>
                    </span>
                </Link>

                <div
                    className={`hidden items-center md:flex ${
                        light ? 'gap-7' : 'gap-1'
                    }`}
                >
                    {links.map(({ key, label, href, icon: Icon }) =>
                        light ? (
                            <Link
                                key={key}
                                href={href()}
                                className={`text-sm transition ${
                                    active === key
                                        ? 'font-semibold text-blue-700'
                                        : 'font-medium text-slate-600 hover:text-slate-900'
                                }`}
                                aria-current={
                                    active === key ? 'page' : undefined
                                }
                            >
                                {label}
                            </Link>
                        ) : (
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
                        ),
                    )}
                </div>

                <div className="flex items-center gap-2">
                    {light && onLanding && (
                        <Link
                            href={priorityDashboard.url()}
                            className="hidden items-center gap-1.5 rounded-full bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_6px_20px_-6px_rgba(37,99,235,0.7)] transition hover:bg-blue-700 sm:flex"
                        >
                            Buka peta prioritas
                            <ArrowRight className="h-4 w-4" />
                        </Link>
                    )}
                    <button
                        type="button"
                        onClick={() => setOpen((value) => !value)}
                        className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border md:hidden ${
                            light
                                ? 'border-slate-200 bg-white text-slate-700'
                                : 'border-white/10 bg-white/[0.06] text-slate-100'
                        }`}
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
            </div>

            {open && (
                <div
                    className={`border-t px-4 py-2 md:hidden ${
                        light ? 'border-slate-200' : 'border-white/10'
                    }`}
                >
                    {LINKS.map(({ key, label, href, icon: Icon }) => (
                        <Link
                            key={key}
                            href={href()}
                            onClick={() => setOpen(false)}
                            className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                                active === key
                                    ? light
                                        ? 'bg-blue-50 text-blue-700'
                                        : 'bg-[#facc15] text-[#090f1d]'
                                    : light
                                      ? 'text-slate-700'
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

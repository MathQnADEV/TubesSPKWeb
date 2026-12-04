import { Head, Link } from '@inertiajs/react';
import {
    ArrowRight,
    Calculator,
    CheckCircle2,
    ClipboardPen,
    Database,
    ExternalLink,
    Layers,
    ListOrdered,
    Map,
    Scale,
    Target,
} from 'lucide-react';
import type { ReactNode } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import { SiteNav } from '@/components/site-nav';
import {
    CATEGORY_STYLES,
    CRITERION_SOURCES,
    DATA_SOURCES,
    fixed,
    formatNumber,
    shortRegionName,
} from '@/lib/spk';
import {
    calculation,
    dashboard as priorityDashboard,
    data,
} from '@/routes/spk';
import type { LandingProps } from '@/types/spk';

const STEPS: { title: string; body: string; icon: typeof Database }[] = [
    {
        title: 'Pengumpulan data terbuka',
        body: 'Kejadian banjir dari DIBI BNPB, curah hujan harian dari NASA POWER, dan jumlah penduduk dari BPS.',
        icon: Database,
    },
    {
        title: 'Prapemrosesan & agregasi',
        body: 'Setiap kejadian dikelompokkan per kabupaten/kota per tahun, lalu diringkas menjadi lima nilai kriteria.',
        icon: Layers,
    },
    {
        title: 'Pembobotan AHP',
        body: 'Bobot kriteria dihitung dari matriks perbandingan berpasangan skala Saaty dan diuji konsistensinya (CR ≤ 0,1).',
        icon: Scale,
    },
    {
        title: 'Pemeringkatan TOPSIS',
        body: 'Setiap wilayah diukur jaraknya ke solusi ideal positif dan negatif, menghasilkan nilai preferensi Vi.',
        icon: Target,
    },
    {
        title: 'Prioritas mitigasi',
        body: 'Wilayah diurutkan dari Vi terbesar dan dikelompokkan menjadi prioritas Tinggi, Sedang, atau Rendah.',
        icon: ListOrdered,
    },
];

function SectionHeading({
    eyebrow,
    title,
    children,
}: {
    eyebrow: string;
    title: string;
    children?: ReactNode;
}) {
    return (
        <div className="mb-6 max-w-2xl">
            <span className="text-[11px] font-bold tracking-wider text-[#facc15] uppercase">
                {eyebrow}
            </span>
            <h2 className="mt-1 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                {title}
            </h2>
            {children && (
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    {children}
                </p>
            )}
        </div>
    );
}

export default function SpkLanding({ stats, analysis }: LandingProps) {
    const period =
        stats.first_year && stats.last_year
            ? `${stats.first_year}–${stats.last_year}`
            : '-';
    const weightOf = (code: string) =>
        analysis.weights.find((weight) => weight.code === code)?.weight ?? 0;
    const topNames = analysis.top.map((item) => shortRegionName(item.name));

    return (
        <>
            <Head title="Beranda">
                <link
                    rel="stylesheet"
                    href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
                />
            </Head>

            <div className="spk-root relative min-h-screen overflow-x-hidden">
                <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
                    <div className="absolute -top-32 -left-24 h-96 w-96 rounded-full bg-sky-500/20 blur-[110px]" />
                    <div className="absolute top-1/4 right-[-80px] h-80 w-80 rounded-full bg-indigo-500/20 blur-[100px]" />
                    <div className="absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-[#facc15]/10 blur-[110px]" />
                </div>

                <SiteNav active="home" />

                <main className="relative z-10">
                    {/* HERO */}
                    <section className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 pt-12 pb-14 sm:px-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:pt-20 lg:pb-20">
                        <div>
                            <span className="inline-flex items-center gap-2 rounded-full border border-[#facc15]/30 bg-[#facc15]/10 px-3 py-1 text-[11px] font-bold text-[#facc15]">
                                Sistem Pendukung Keputusan • AHP-TOPSIS
                            </span>
                            <h1 className="mt-4 text-3xl leading-tight font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
                                Wilayah mana yang perlu ditangani lebih dulu
                                saat{' '}
                                <span className="text-sky-300">banjir</span> di
                                Sulawesi Selatan?
                            </h1>
                            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                                Anggaran dan tenaga mitigasi pemerintah daerah
                                terbatas, sehingga penanganan perlu diurutkan.
                                Sistem ini menghitung urutan prioritas{' '}
                                {analysis.alternatives} kabupaten/kota yang
                                mengalami banjir pada {analysis.year}, memakai
                                data terbuka DIBI BNPB, NASA POWER, dan BPS
                                dengan metode hybrid AHP-TOPSIS.
                            </p>
                            <div className="mt-6 flex flex-wrap gap-3">
                                <Link
                                    href={priorityDashboard.url()}
                                    className="flex items-center gap-2 rounded-2xl bg-[#facc15] px-5 py-3 text-sm font-bold text-[#090f1d] shadow-lg shadow-[#facc15]/20 transition hover:bg-yellow-300"
                                >
                                    <Map className="h-4 w-4" />
                                    Buka peta prioritas
                                    <ArrowRight className="h-4 w-4" />
                                </Link>
                                <Link
                                    href={calculation.url()}
                                    className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] px-5 py-3 text-sm font-semibold text-slate-100 transition hover:bg-white/[0.12]"
                                >
                                    <Calculator className="h-4 w-4 text-[#facc15]" />
                                    Lihat perhitungan
                                </Link>
                            </div>
                        </div>

                        <div className="ios-glass-card relative p-5 sm:p-6">
                            <div className="flex items-center gap-4">
                                <AppLogoIcon className="h-20 w-20 shrink-0 drop-shadow-[0_6px_20px_rgba(56,189,248,0.35)] sm:h-24 sm:w-24" />
                                <div>
                                    <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                                        Hasil {analysis.year}
                                    </div>
                                    <div className="text-lg font-extrabold text-white">
                                        3 wilayah prioritas teratas
                                    </div>
                                </div>
                            </div>
                            <ol className="mt-5 space-y-2.5">
                                {analysis.top.map((item) => {
                                    const style =
                                        CATEGORY_STYLES[item.category];

                                    return (
                                        <li
                                            key={item.name}
                                            className="ios-metric-tile flex items-center gap-3 p-3"
                                        >
                                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white/[0.08] text-xs font-extrabold text-white">
                                                {item.rank}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <div className="truncate text-sm font-bold text-white">
                                                    {item.name}
                                                </div>
                                                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
                                                    <div
                                                        className="h-full rounded-full"
                                                        style={{
                                                            width: `${Math.round(item.preference * 100)}%`,
                                                            backgroundColor:
                                                                style.hex,
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className="text-sm font-extrabold text-white tabular-nums">
                                                    {fixed(item.preference)}
                                                </div>
                                                <span
                                                    className={`rounded-full border px-2 py-0.5 text-[9px] font-bold ${style.badge}`}
                                                >
                                                    {item.category}
                                                </span>
                                            </div>
                                        </li>
                                    );
                                })}
                            </ol>
                            {analysis.validation && (
                                <p className="mt-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-100">
                                    <CheckCircle2 className="mr-1 inline h-3.5 w-3.5 align-[-2px] text-emerald-300" />
                                    {topNames.join(', ')} menyumbang{' '}
                                    <strong>
                                        {analysis.validation.top_events} dari{' '}
                                        {analysis.validation.events}
                                    </strong>{' '}
                                    kejadian banjir yang tercatat pada{' '}
                                    {analysis.validation.year}.
                                </p>
                            )}
                        </div>
                    </section>

                    {/* ANGKA RINGKAS */}
                    <section className="mx-auto max-w-6xl px-4 sm:px-6">
                        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                            {[
                                {
                                    value: formatNumber(stats.events),
                                    label: `kejadian banjir tercatat (${period})`,
                                },
                                {
                                    value: formatNumber(stats.regions),
                                    label: 'kabupaten/kota pernah terdampak',
                                },
                                {
                                    value: formatNumber(stats.flooded_houses),
                                    label: 'rumah terendam',
                                },
                                {
                                    value: `CR ${fixed(analysis.cr)}`,
                                    label: analysis.consistent
                                        ? 'bobot AHP konsisten (≤ 0,1)'
                                        : 'bobot AHP belum konsisten',
                                },
                            ].map((item) => (
                                <div
                                    key={item.label}
                                    className="ios-glass-card p-4"
                                >
                                    <div className="text-xl font-extrabold text-white tabular-nums sm:text-2xl">
                                        {item.value}
                                    </div>
                                    <div className="mt-1 text-[11px] leading-snug text-slate-400">
                                        {item.label}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* METODE */}
                    <section
                        id="metode"
                        className="mx-auto max-w-6xl px-4 pt-16 sm:px-6"
                    >
                        <SectionHeading
                            eyebrow="Cara kerja"
                            title="Dari data mentah sampai urutan prioritas"
                        >
                            AHP menentukan seberapa penting tiap kriteria,
                            sedangkan TOPSIS memakai bobot itu untuk memeringkat
                            wilayah. Seluruh tahap bisa ditelusuri di halaman
                            Perhitungan.
                        </SectionHeading>
                        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                            {STEPS.map((step, index) => {
                                const Icon = step.icon;

                                return (
                                    <li
                                        key={step.title}
                                        className="ios-glass-card p-4"
                                    >
                                        <div className="flex items-center gap-2">
                                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#facc15] text-[11px] font-extrabold text-[#090f1d]">
                                                {index + 1}
                                            </span>
                                            <Icon className="h-4 w-4 text-sky-300" />
                                        </div>
                                        <h3 className="mt-3 text-sm font-bold text-white">
                                            {step.title}
                                        </h3>
                                        <p className="mt-1 text-xs leading-relaxed text-slate-300">
                                            {step.body}
                                        </p>
                                    </li>
                                );
                            })}
                        </ol>
                    </section>

                    {/* KRITERIA & SUMBER */}
                    <section
                        id="kriteria"
                        className="mx-auto max-w-6xl px-4 pt-16 sm:px-6"
                    >
                        <SectionHeading
                            eyebrow="Kriteria & sumber data"
                            title="Lima kriteria, semuanya bersifat benefit"
                        >
                            Semakin besar nilainya, semakin tinggi prioritas
                            wilayah tersebut. Bobot di bawah adalah hasil AHP
                            dengan matriks perbandingan bawaan.
                        </SectionHeading>
                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                            <div className="ios-glass-card overflow-hidden p-4 sm:p-5">
                                <ul className="divide-y divide-white/10">
                                    {Object.entries(CRITERION_SOURCES).map(
                                        ([code, source]) => (
                                            <li
                                                key={code}
                                                className="flex items-center gap-3 py-3"
                                            >
                                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#facc15]/30 bg-[#facc15]/10 text-xs font-extrabold text-[#facc15]">
                                                    {code}
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-sm font-semibold text-white">
                                                        {source.label}
                                                    </div>
                                                    <div className="text-[11px] text-slate-400">
                                                        {source.source} •{' '}
                                                        {source.aggregation.toLowerCase()}
                                                    </div>
                                                </div>
                                                <div className="w-20 text-right sm:w-28">
                                                    <div className="text-sm font-extrabold text-white tabular-nums">
                                                        {fixed(weightOf(code))}
                                                    </div>
                                                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
                                                        <div
                                                            className="h-full rounded-full bg-sky-400"
                                                            style={{
                                                                width: `${Math.round(weightOf(code) * 100)}%`,
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            </li>
                                        ),
                                    )}
                                </ul>
                            </div>
                            <div className="space-y-3">
                                {DATA_SOURCES.map((source) => (
                                    <a
                                        key={source.name}
                                        href={source.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="ios-glass-card ios-glass-card-hover block p-4"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="text-sm font-bold text-white">
                                                {source.name}
                                                <span className="ml-2 text-[11px] font-semibold text-[#facc15]">
                                                    {source.criteria.join(', ')}
                                                </span>
                                            </div>
                                            <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                                        </div>
                                        <div className="text-[11px] text-slate-400">
                                            {source.fullName}
                                        </div>
                                        <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                                            {source.description}
                                        </p>
                                    </a>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* AJAKAN */}
                    <section className="mx-auto max-w-6xl px-4 pt-16 pb-16 sm:px-6">
                        <div className="ios-glass-card grid grid-cols-1 gap-4 p-5 sm:p-6 md:grid-cols-3">
                            {[
                                {
                                    href: priorityDashboard.url(),
                                    icon: Map,
                                    title: 'Peta prioritas',
                                    body: 'Peringkat dan kategori tiap wilayah di peta Sulawesi Selatan, per tahun.',
                                },
                                {
                                    href: calculation.url(),
                                    icon: Calculator,
                                    title: 'Perhitungan AHP-TOPSIS',
                                    body: 'Semua tahap dari matriks keputusan sampai nilai preferensi, termasuk bobot yang bisa diubah.',
                                },
                                {
                                    href: data.url(),
                                    icon: ClipboardPen,
                                    title: 'Input data',
                                    body: 'Tambah kejadian banjir lewat template CSV atau formulir, dengan kriteria yang sudah terkunci.',
                                },
                            ].map((item) => {
                                const Icon = item.icon;

                                return (
                                    <Link
                                        key={item.title}
                                        href={item.href}
                                        className="group rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-[#facc15]/50 hover:bg-white/[0.07]"
                                    >
                                        <Icon className="h-5 w-5 text-[#facc15]" />
                                        <div className="mt-2 flex items-center gap-1 text-sm font-bold text-white">
                                            {item.title}
                                            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                                        </div>
                                        <p className="mt-1 text-xs leading-relaxed text-slate-300">
                                            {item.body}
                                        </p>
                                    </Link>
                                );
                            })}
                        </div>
                    </section>
                </main>

                <footer className="relative z-10 border-t border-white/10">
                    <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-[11px] text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                        <span>
                            SPK Prioritas Wilayah Mitigasi Banjir • Teknik
                            Komputer, Universitas Negeri Makassar
                        </span>
                        <span>Data: DIBI BNPB, NASA POWER, BPS</span>
                    </div>
                </footer>
            </div>
        </>
    );
}

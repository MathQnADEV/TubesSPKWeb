import { Head, Link } from '@inertiajs/react';
import {
    ArrowRight,
    Calculator,
    ChevronRight,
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
import { HeroPriorityMap } from '@/components/hero-priority-map';
import { SiteNav } from '@/components/site-nav';
import {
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

/** Label sudut bergaya kanvas di sekitar hero (hanya layar lebar). */
function CornerTag({
    children,
    className,
}: {
    children: ReactNode;
    className: string;
}) {
    return (
        <div
            className={`pointer-events-none absolute hidden h-24 w-48 items-center justify-center rounded-lg [background-image:radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:10px_10px] font-mono text-[10px] tracking-[0.2em] text-slate-300 uppercase xl:flex ${className}`}
        >
            <span className="bg-white px-1.5">[ {children} ]</span>
        </div>
    );
}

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
        <div className="mx-auto mb-10 max-w-2xl text-center">
            <span className="font-mono text-[11px] tracking-[0.2em] text-blue-600 uppercase">
                {eyebrow}
            </span>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {title}
            </h2>
            {children && (
                <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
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
            : '';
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

            <div
                className="min-h-screen bg-white text-slate-900"
                style={{
                    fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
                }}
            >
                <SiteNav active="home" variant="light" />

                <main>
                    {/* HERO */}
                    <section className="relative overflow-hidden">
                        <div className="pointer-events-none absolute inset-x-0 top-0 h-[640px] bg-[linear-gradient(to_bottom,#f8fafc,#ffffff)]" />
                        <CornerTag className="top-24 left-[6%]">
                            Data BNPB
                        </CornerTag>
                        <CornerTag className="top-24 right-[6%]">
                            Bobot AHP
                        </CornerTag>
                        <CornerTag className="top-[22rem] left-[6%]">
                            Peringkat TOPSIS
                        </CornerTag>
                        <CornerTag className="top-[22rem] right-[6%]">
                            Peta prioritas
                        </CornerTag>

                        <div className="relative mx-auto max-w-4xl px-4 pt-14 text-center sm:px-6 sm:pt-20">
                            <a
                                href="#metode"
                                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pr-1 pl-3.5 text-xs font-medium text-slate-700 shadow-sm transition hover:border-slate-300"
                            >
                                {formatNumber(stats.events)} kejadian banjir{' '}
                                {period}
                                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-white">
                                    <ChevronRight className="h-3 w-3" />
                                </span>
                            </a>

                            <h1 className="mt-6 text-4xl leading-[1.08] font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
                                Ubah data bencana menjadi{' '}
                                <span className="bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-500 bg-clip-text text-transparent">
                                    peta prioritas mitigasi banjir
                                </span>
                            </h1>

                            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                                Klik wilayah di peta untuk melihat mengapa
                                daerah itu perlu ditangani lebih dulu. Peringkat{' '}
                                {analysis.alternatives} kabupaten/kota di
                                Sulawesi Selatan dihitung dengan AHP-TOPSIS dari
                                data terbuka.
                            </p>

                            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                                <Link
                                    href={priorityDashboard.url()}
                                    className="flex w-full items-center justify-center gap-2 rounded-full bg-blue-600 px-7 py-3.5 text-sm font-semibold text-white shadow-[0_10px_30px_-10px_rgba(37,99,235,0.8)] transition hover:bg-blue-700 sm:w-auto"
                                >
                                    Buka peta prioritas
                                    <ArrowRight className="h-4 w-4" />
                                </Link>
                                <Link
                                    href={calculation.url()}
                                    className="flex w-full items-center justify-center rounded-full border border-slate-200 bg-white px-7 py-3.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 sm:w-auto"
                                >
                                    Lihat perhitungan
                                </Link>
                            </div>

                            <ul className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-slate-600">
                                {[
                                    'Data DIBI BNPB, NASA POWER, BPS',
                                    `Bobot AHP konsisten (CR ${fixed(analysis.cr)})`,
                                    'Peringkat TOPSIS per tahun',
                                ].map((item) => (
                                    <li
                                        key={item}
                                        className="flex items-center gap-2"
                                    >
                                        <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                                        {item}
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className="relative mx-auto mt-14 max-w-6xl px-3 sm:px-6">
                            <HeroPriorityMap
                                year={analysis.year}
                                regions={analysis.regions}
                                weights={analysis.weights}
                                cr={analysis.cr}
                            />
                            {analysis.validation && (
                                <p className="mx-auto mt-6 max-w-2xl text-center text-sm text-slate-600">
                                    Uji kesesuaian: {topNames.join(', ')} (3
                                    prioritas teratas {analysis.year})
                                    menyumbang{' '}
                                    <strong className="text-slate-900">
                                        {analysis.validation.top_events} dari{' '}
                                        {analysis.validation.events}
                                    </strong>{' '}
                                    kejadian banjir yang tercatat pada{' '}
                                    {analysis.validation.year}.
                                </p>
                            )}
                        </div>
                    </section>

                    {/* ANGKA */}
                    <section className="mx-auto mt-20 max-w-6xl px-4 sm:px-6">
                        <dl className="grid grid-cols-2 divide-slate-200 rounded-2xl border border-slate-200 lg:grid-cols-4 lg:divide-x">
                            {[
                                [
                                    formatNumber(stats.events),
                                    `kejadian banjir ${period}`,
                                ],
                                [
                                    formatNumber(stats.regions),
                                    'kabupaten/kota pernah terdampak',
                                ],
                                [
                                    formatNumber(stats.flooded_houses),
                                    'rumah terendam',
                                ],
                                [
                                    String(analysis.alternatives),
                                    `wilayah dinilai tahun ${analysis.year}`,
                                ],
                            ].map(([value, label]) => (
                                <div key={label} className="p-5 sm:p-6">
                                    <dt className="text-xs text-slate-500">
                                        {label}
                                    </dt>
                                    <dd className="mt-1 text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
                                        {value}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </section>

                    {/* METODE */}
                    <section
                        id="metode"
                        className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-24 sm:px-6"
                    >
                        <SectionHeading
                            eyebrow="Cara kerja"
                            title="Dari data mentah sampai urutan prioritas"
                        >
                            AHP menentukan seberapa penting tiap kriteria,
                            TOPSIS memakai bobot itu untuk memeringkat wilayah.
                            Seluruh tahap bisa ditelusuri di halaman
                            Perhitungan.
                        </SectionHeading>
                        <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                            {STEPS.map((step, index) => {
                                const Icon = step.icon;

                                return (
                                    <li
                                        key={step.title}
                                        className="rounded-2xl border border-slate-200 bg-white p-5"
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="font-mono text-xs text-slate-400">
                                                0{index + 1}
                                            </span>
                                            <Icon className="h-5 w-5 text-blue-600" />
                                        </div>
                                        <h3 className="mt-4 text-sm font-semibold text-slate-900">
                                            {step.title}
                                        </h3>
                                        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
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
                        className="mx-auto max-w-6xl px-4 pt-24 sm:px-6"
                    >
                        <SectionHeading
                            eyebrow="Kriteria & sumber data"
                            title="Lima kriteria, semuanya benefit"
                        >
                            Semakin besar nilainya, semakin tinggi prioritas
                            wilayah. Bobot di bawah adalah hasil AHP dengan
                            matriks perbandingan bawaan.
                        </SectionHeading>
                        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                            <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
                                {Object.entries(CRITERION_SOURCES).map(
                                    ([code, source]) => (
                                        <li
                                            key={code}
                                            className="flex items-center gap-4 px-5 py-4"
                                        >
                                            <span className="w-8 font-mono text-sm font-semibold text-blue-600">
                                                {code}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <div className="text-sm font-medium text-slate-900">
                                                    {source.label}
                                                </div>
                                                <div className="text-xs text-slate-500">
                                                    {source.source} •{' '}
                                                    {source.aggregation.toLowerCase()}
                                                </div>
                                            </div>
                                            <div className="w-24 text-right sm:w-32">
                                                <div className="text-sm font-semibold text-slate-900 tabular-nums">
                                                    {fixed(weightOf(code))}
                                                </div>
                                                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                                                    <div
                                                        className="h-full rounded-full bg-blue-500"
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
                            <div className="space-y-3">
                                {DATA_SOURCES.map((source) => (
                                    <a
                                        key={source.name}
                                        href={source.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="block rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-blue-300"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="text-sm font-semibold text-slate-900">
                                                {source.name}
                                                <span className="ml-2 font-mono text-xs font-medium text-blue-600">
                                                    {source.criteria.join(', ')}
                                                </span>
                                            </div>
                                            <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                                        </div>
                                        <div className="text-xs text-slate-500">
                                            {source.fullName}
                                        </div>
                                        <p className="mt-2 text-sm leading-relaxed text-slate-600">
                                            {source.description}
                                        </p>
                                    </a>
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* HALAMAN */}
                    <section className="mx-auto max-w-6xl px-4 pt-24 pb-24 sm:px-6">
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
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
                                        className="group rounded-2xl border border-slate-200 bg-slate-50 p-6 transition hover:border-blue-300 hover:bg-white"
                                    >
                                        <Icon className="h-5 w-5 text-blue-600" />
                                        <div className="mt-3 flex items-center gap-1 text-base font-semibold text-slate-900">
                                            {item.title}
                                            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                                        </div>
                                        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                                            {item.body}
                                        </p>
                                    </Link>
                                );
                            })}
                        </div>
                    </section>
                </main>

                <footer className="border-t border-slate-200">
                    <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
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

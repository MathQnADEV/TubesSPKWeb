import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    ChevronDown,
    ClipboardPen,
    Database,
    Download,
    ExternalLink,
    FileSpreadsheet,
    Lock,
    RotateCcw,
} from 'lucide-react';
import type { ChangeEvent, DragEvent, ReactNode } from 'react';
import { useState } from 'react';
import { toast } from 'sonner';
import { RECALC_HEADERS } from '@/components/calculation-progress';
import { FloodEventPanel } from '@/components/flood-event-panel';
import { SiteNav } from '@/components/site-nav';
import { CRITERION_SOURCES, DATA_SOURCES } from '@/lib/spk';
import {
    dashboard as priorityDashboard,
    data as dataPage,
    importMethod,
    reset,
    template,
} from '@/routes/spk';
import type { SpkDataProps } from '@/types/spk';

/**
 * Kolom template CSV (terkunci, sama dengan header dataset). C1 tidak punya
 * kolom sendiri: dihitung dari banyaknya baris kejadian per kabupaten/kota.
 */
const TEMPLATE_COLUMNS: {
    name: string;
    role: string;
    example: string;
    source: string;
}[] = [
    {
        name: 'Kode Identitas Bencana',
        role: 'Opsional',
        example: '7317...',
        source: 'DIBI BNPB',
    },
    {
        name: 'Tanggal Kejadian',
        role: 'Wajib',
        example: '2026-11-05 atau 11/5/2026',
        source: 'DIBI BNPB',
    },
    {
        name: 'Tahun',
        role: 'Wajib',
        example: '2026 (sama dengan tanggal)',
        source: 'DIBI BNPB',
    },
    { name: 'Kejadian', role: 'Wajib', example: 'BANJIR', source: 'DIBI BNPB' },
    {
        name: 'Kabupaten',
        role: 'Wajib',
        example: 'Kabupaten Luwu',
        source: 'DIBI BNPB',
    },
    {
        name: 'Provinsi',
        role: 'Wajib',
        example: 'Sulawesi Selatan',
        source: 'DIBI BNPB',
    },
    {
        name: 'Lokasi',
        role: 'Opsional',
        example: 'Kec. Belopa',
        source: 'DIBI BNPB',
    },
    {
        name: 'Penyebab',
        role: 'Opsional',
        example: 'Hujan intensitas tinggi',
        source: 'DIBI BNPB',
    },
    {
        name: 'Meninggal, Hilang, Terluka, Rumah Rusak',
        role: 'Opsional',
        example: '0',
        source: 'DIBI BNPB',
    },
    { name: 'Rumah Terendam', role: 'C2', example: '120', source: 'DIBI BNPB' },
    { name: 'Fasum Rusak', role: 'C3', example: '1', source: 'DIBI BNPB' },
    {
        name: 'Curah_Hujan_mm',
        role: 'C4',
        example: '18.5',
        source: 'NASA POWER',
    },
    {
        name: 'Jumlah_Penduduk_2025_Ribu_Jiwa',
        role: 'C5',
        example: 'boleh kosong',
        source: 'BPS (otomatis)',
    },
];

function Card({
    title,
    icon,
    children,
}: {
    title: string;
    icon: ReactNode;
    children: ReactNode;
}) {
    return (
        <section className="ios-glass-card p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
                <span className="text-[#facc15]">{icon}</span>
                {title}
            </h2>
            {children}
        </section>
    );
}

export default function SpkData({ years, year, dataEntry }: SpkDataProps) {
    const [isDragging, setIsDragging] = useState(false);
    const uploadForm = useForm<{ file: File | null }>({ file: null });

    const changeYear = (selected: number) =>
        router.get(dataPage.url(), { tahun: selected } as never, {
            preserveScroll: true,
        });

    const submitFile = (file: File | undefined) => {
        if (!file) {
            return;
        }

        uploadForm.transform(() => ({ file }));
        uploadForm.post(importMethod.url(), {
            forceFormData: true,
            preserveScroll: true,
            headers: RECALC_HEADERS,
            onError: (errors) =>
                toast.error(errors.file ?? 'Gagal mengimpor file.'),
        });
    };

    const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
        submitFile(event.target.files?.[0]);
        event.target.value = '';
    };

    const onDrop = (event: DragEvent<HTMLLabelElement>) => {
        event.preventDefault();
        setIsDragging(false);
        submitFile(event.dataTransfer.files?.[0]);
    };

    const resetData = () => {
        if (
            window.confirm(
                'Kembalikan data ke dataset bawaan? Kejadian yang ditambahkan atau diubah secara manual / lewat CSV akan hilang.',
            )
        ) {
            router.post(
                reset.url(),
                {},
                { preserveScroll: true, headers: RECALC_HEADERS },
            );
        }
    };

    return (
        <>
            <Head title={`Input Data Kejadian Banjir ${year}`}>
                <link
                    rel="stylesheet"
                    href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
                />
            </Head>

            <div className="spk-root relative min-h-screen">
                <SiteNav active="data" />

                <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
                    <div className="absolute -top-24 -left-20 h-80 w-80 rounded-full bg-sky-500/20 blur-[95px]" />
                    <div className="absolute top-1/3 right-[-60px] h-72 w-72 rounded-full bg-indigo-500/20 blur-[90px]" />
                    <div className="absolute bottom-10 left-1/3 h-80 w-80 rounded-full bg-[#facc15]/10 blur-[100px]" />
                </div>

                <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-5 p-4 sm:p-6">
                    <header className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <Link
                                href={priorityDashboard.url({
                                    query: { tahun: year },
                                })}
                                className="ios-floating-glass flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-[#facc15]"
                                title="Kembali ke peta prioritas"
                            >
                                <ArrowLeft className="h-5 w-5" />
                            </Link>
                            <div>
                                <h1 className="flex items-center gap-2 text-base font-extrabold text-white">
                                    <ClipboardPen className="h-4 w-4 text-[#facc15]" />
                                    Input Data Kejadian Banjir
                                </h1>
                                <p className="text-[11px] text-slate-400">
                                    Gabungan DIBI BNPB • NASA POWER • BPS •
                                    tahun {year}
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                            {years.map((option) => (
                                <button
                                    key={option}
                                    type="button"
                                    onClick={() => changeYear(option)}
                                    title={
                                        option <= dataEntry.lockedThroughYear
                                            ? `Data ${option} sudah final (terkunci)`
                                            : undefined
                                    }
                                    className={`flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-xs transition ${
                                        option === year
                                            ? 'bg-[#facc15] font-bold text-[#090f1d]'
                                            : 'border border-white/10 bg-white/[0.06] font-semibold text-slate-200 hover:bg-white/[0.14]'
                                    }`}
                                >
                                    {option <= dataEntry.lockedThroughYear && (
                                        <Lock className="h-2.5 w-2.5 opacity-60" />
                                    )}
                                    {option}
                                </button>
                            ))}
                        </div>
                    </header>

                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.55fr)]">
                        <div className="order-2 flex flex-col gap-5 lg:order-1">
                            <Card
                                title="Unggah CSV untuk digabung"
                                icon={<FileSpreadsheet className="h-4 w-4" />}
                            >
                                <ol className="mb-3 grid grid-cols-2 gap-1.5 text-[10px] text-slate-300 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                                    {[
                                        'Unduh template',
                                        'Isi di Excel',
                                        'Simpan sebagai .csv',
                                        'Unggah di sini',
                                    ].map((step, index) => (
                                        <li
                                            key={step}
                                            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-2 py-1.5"
                                        >
                                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#facc15] text-[9px] font-extrabold text-[#090f1d]">
                                                {index + 1}
                                            </span>
                                            {step}
                                        </li>
                                    ))}
                                </ol>
                                <a
                                    href={template.url()}
                                    download
                                    className="mb-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#facc15]/40 bg-[#facc15]/10 px-3 py-2 text-xs font-bold text-[#facc15] transition hover:bg-[#facc15]/20"
                                >
                                    <Download className="h-3.5 w-3.5" />
                                    Unduh template CSV
                                </a>
                                <label
                                    htmlFor="csvFileInput"
                                    onDragOver={(event) => {
                                        event.preventDefault();
                                        setIsDragging(true);
                                    }}
                                    onDragLeave={() => setIsDragging(false)}
                                    onDrop={onDrop}
                                    className={`group flex cursor-pointer flex-col items-center gap-2.5 rounded-2xl border border-dashed p-5 text-center transition-all duration-300 ${
                                        isDragging
                                            ? 'border-[#facc15] bg-[#131f38]'
                                            : 'border-white/20 bg-white/[0.03] hover:border-[#facc15]/70 hover:bg-white/[0.08]'
                                    }`}
                                >
                                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#facc15]/30 bg-[#facc15]/15 text-[#facc15] transition group-hover:bg-[#facc15]/25">
                                        <FileSpreadsheet className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-semibold text-slate-100">
                                            {uploadForm.processing
                                                ? 'Menggabungkan data...'
                                                : 'Seret file .csv ke sini'}
                                        </p>
                                        <p className="mt-0.5 text-[11px] text-slate-400">
                                            Format sama dengan
                                            banjir_sulawesi_selatan_event.csv
                                        </p>
                                    </div>
                                    <span className="rounded-xl bg-[#facc15] px-3.5 py-2 text-xs font-bold text-[#090f1d] shadow-md transition group-hover:bg-yellow-300">
                                        Pilih File
                                    </span>
                                    <input
                                        id="csvFileInput"
                                        type="file"
                                        accept=".csv,text/csv"
                                        className="hidden"
                                        onChange={onFileChange}
                                    />
                                </label>
                                <ul className="mt-3 space-y-1 text-[11px] leading-relaxed text-slate-300">
                                    <li>
                                        • Hanya baris tahun{' '}
                                        <strong className="text-white">
                                            {dataEntry.editableYears.length > 0
                                                ? dataEntry.editableYears.join(
                                                      ', ',
                                                  )
                                                : '-'}
                                        </strong>{' '}
                                        yang diproses; tahun{' '}
                                        {dataEntry.lockedThroughYear} ke bawah
                                        dilewati.
                                    </li>
                                    <li>
                                        • Kejadian yang sudah ada (kode
                                        identitas, atau tanggal + kabupaten +
                                        lokasi sama) diperbarui, sisanya
                                        ditambahkan.
                                    </li>
                                    <li>
                                        • Kolom penduduk kosong diisi otomatis
                                        dari data BPS 2025.
                                    </li>
                                    <li>
                                        • Header tidak boleh diubah, ditambah,
                                        atau dihapus. File dengan kolom berbeda
                                        ditolak.
                                    </li>
                                </ul>
                                <details className="group mt-3 rounded-2xl border border-white/10 bg-white/[0.03]">
                                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-[11px] font-semibold text-slate-200">
                                        <span className="flex items-center gap-1.5">
                                            <Lock className="h-3.5 w-3.5 text-[#facc15]" />
                                            Kolom template (terkunci, 16 kolom)
                                        </span>
                                        <ChevronDown className="h-3.5 w-3.5 text-slate-400 transition group-open:rotate-180" />
                                    </summary>
                                    <div className="custom-scrollbar overflow-x-auto px-3 pb-3">
                                        <table className="w-full text-left text-[10px]">
                                            <thead className="text-slate-400">
                                                <tr>
                                                    <th className="py-1 pr-2 font-semibold">
                                                        Kolom
                                                    </th>
                                                    <th className="py-1 pr-2 font-semibold">
                                                        Peran
                                                    </th>
                                                    <th className="py-1 font-semibold">
                                                        Contoh • sumber
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="text-slate-200">
                                                {TEMPLATE_COLUMNS.map(
                                                    (column) => (
                                                        <tr
                                                            key={column.name}
                                                            className="border-t border-white/10 align-top"
                                                        >
                                                            <td className="py-1.5 pr-2 font-mono text-[10px] break-words text-white">
                                                                {column.name}
                                                            </td>
                                                            <td className="py-1.5 pr-2">
                                                                <span
                                                                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold whitespace-nowrap ${
                                                                        column.role.startsWith(
                                                                            'C',
                                                                        )
                                                                            ? 'bg-[#facc15]/15 text-[#facc15]'
                                                                            : column.role ===
                                                                                'Wajib'
                                                                              ? 'bg-sky-400/15 text-sky-200'
                                                                              : 'bg-white/[0.06] text-slate-300'
                                                                    }`}
                                                                >
                                                                    {
                                                                        column.role
                                                                    }
                                                                </span>
                                                            </td>
                                                            <td className="py-1.5">
                                                                {column.example}
                                                                <div className="text-slate-500">
                                                                    {
                                                                        column.source
                                                                    }
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ),
                                                )}
                                            </tbody>
                                        </table>
                                        <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
                                            C1 (frekuensi kejadian) tidak punya
                                            kolom sendiri: dihitung dari jumlah
                                            baris kejadian tiap kabupaten/kota.
                                        </p>
                                    </div>
                                </details>
                            </Card>

                            <Card
                                title="Kriteria & sumber data (terkunci)"
                                icon={<Database className="h-4 w-4" />}
                            >
                                <ul className="mb-3 space-y-1.5">
                                    {Object.entries(CRITERION_SOURCES).map(
                                        ([code, source]) => (
                                            <li
                                                key={code}
                                                className="flex items-center gap-2 text-[11px]"
                                            >
                                                <span className="flex h-6 w-8 shrink-0 items-center justify-center rounded-lg bg-[#facc15]/15 text-[10px] font-extrabold text-[#facc15]">
                                                    {code}
                                                </span>
                                                <span className="min-w-0 flex-1 text-slate-200">
                                                    {source.label}
                                                </span>
                                                <span className="shrink-0 text-[10px] text-slate-400">
                                                    {source.source}
                                                </span>
                                            </li>
                                        ),
                                    )}
                                </ul>
                                <div className="space-y-2">
                                    {DATA_SOURCES.map((source) => (
                                        <a
                                            key={source.name}
                                            href={source.url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="block rounded-2xl border border-white/10 bg-white/[0.03] p-3 transition hover:border-[#facc15]/40 hover:bg-white/[0.06]"
                                        >
                                            <div className="flex items-center justify-between gap-2 text-xs font-bold text-white">
                                                <span>
                                                    {source.name}{' '}
                                                    <span className="font-semibold text-[#facc15]">
                                                        (
                                                        {source.criteria.join(
                                                            ', ',
                                                        )}
                                                        )
                                                    </span>
                                                </span>
                                                <ExternalLink className="h-3 w-3 text-slate-400" />
                                            </div>
                                            <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
                                                {source.description}
                                            </p>
                                        </a>
                                    ))}
                                </div>
                                <p className="mt-2 text-[10px] text-slate-400">
                                    Kelima kriteria bersifat benefit dan tidak
                                    bisa ditambah atau diubah.
                                </p>
                            </Card>

                            <Card
                                title="Reset data"
                                icon={<RotateCcw className="h-4 w-4" />}
                            >
                                <p className="mb-3 text-[11px] leading-relaxed text-slate-300">
                                    Kembalikan seluruh data ke dataset bawaan
                                    (banjir_sulawesi_selatan_event.csv). Data
                                    yang diinput manual atau lewat CSV akan
                                    hilang.
                                </p>
                                <button
                                    type="button"
                                    onClick={resetData}
                                    className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/25"
                                >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    Reset ke data bawaan
                                </button>
                            </Card>
                        </div>

                        <section className="ios-glass-card order-1 p-4 sm:p-5 lg:order-2">
                            <FloodEventPanel
                                dataEntry={dataEntry}
                                year={year}
                            />
                        </section>
                    </div>
                </div>
            </div>
        </>
    );
}

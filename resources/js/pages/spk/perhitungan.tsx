import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Calculator } from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { AhpMatrixEditor, previewAhp } from '@/components/ahp-matrix-editor';
import { RECALC_HEADERS } from '@/components/calculation-progress';
import type { CalculationStep } from '@/components/calculation-stepper';
import { CalculationStepper } from '@/components/calculation-stepper';
import { SiteNav } from '@/components/site-nav';
import { CATEGORY_STYLES, fixed, formatNumber } from '@/lib/spk';
import { calculation, dashboard as priorityDashboard } from '@/routes/spk';
import type { Criterion, SpkPageProps } from '@/types/spk';

/** Tabel indeks random (RI) seperti pada materi AHP. */
const RANDOM_INDEX_TABLE: [number, number][] = [
    [2, 0],
    [3, 0.58],
    [4, 0.9],
    [5, 1.12],
    [6, 1.24],
    [7, 1.32],
    [8, 1.41],
    [9, 1.45],
    [10, 1.49],
];

/** Skala perbandingan berpasangan Saaty. */
const SAATY_TABLE: [string, string][] = [
    ['1', 'Kedua kriteria sama penting'],
    ['3', 'Kriteria yang satu sedikit lebih penting'],
    ['5', 'Kriteria yang satu lebih penting'],
    ['7', 'Kriteria yang satu sangat lebih penting'],
    ['9', 'Kriteria yang satu mutlak lebih penting'],
    ['2, 4, 6, 8', 'Nilai tengah di antara dua penilaian yang berdekatan'],
    [
        'Kebalikan',
        'Jika kriteria i dibanding j bernilai x, maka j dibanding i bernilai 1/x',
    ],
];

function Formula({ children }: { children: ReactNode }) {
    return (
        <div className="custom-scrollbar overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[12px] leading-relaxed whitespace-nowrap text-slate-800">
            {children}
        </div>
    );
}

function TableScroll({ children }: { children: ReactNode }) {
    return (
        <div className="custom-scrollbar overflow-x-auto rounded-xl border border-slate-100">
            {children}
        </div>
    );
}

function ResultBox({
    children,
    tone = 'blue',
}: {
    children: ReactNode;
    tone?: 'blue' | 'emerald' | 'rose';
}) {
    const tones = {
        blue: 'border-blue-200 bg-blue-50 text-blue-900',
        emerald: 'border-emerald-200 bg-emerald-50 text-emerald-800',
        rose: 'border-rose-200 bg-rose-50 text-rose-800',
    };

    return (
        <div
            className={`rounded-xl border px-3 py-2 text-xs font-bold ${tones[tone]}`}
        >
            {children}
        </div>
    );
}

function SkipNote({ children }: { children: ReactNode }) {
    return (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-600">
            {children}
        </div>
    );
}

/** Hierarki: tujuan → kriteria (opsional dengan bobot) → alternatif. */
function Hierarchy({
    goal,
    criteria,
    weights,
    alternatives,
}: {
    goal: string;
    criteria: Criterion[];
    weights?: number[];
    alternatives: string[];
}) {
    return (
        <div className="custom-scrollbar overflow-x-auto">
            <div className="flex min-w-[640px] flex-col items-center gap-0 text-center">
                <div className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-extrabold text-white">
                    TUJUAN: {goal}
                </div>
                <div className="h-4 w-px bg-slate-300" />
                <div className="relative grid w-full grid-cols-5 gap-2 border-t border-slate-300 pt-4">
                    {criteria.map((criterion, index) => (
                        <div
                            key={criterion.code}
                            className="relative rounded-xl border border-sky-200 bg-sky-50 px-2 py-2"
                        >
                            <span className="absolute -top-4 left-1/2 h-4 w-px bg-slate-300" />
                            <div className="text-[11px] font-extrabold text-sky-800">
                                {criterion.code}
                            </div>
                            <div className="text-[10px] leading-tight text-slate-700">
                                {criterion.name}
                            </div>
                            {weights && (
                                <div className="mt-1 text-[11px] font-extrabold text-blue-700 tabular-nums">
                                    ({fixed(weights[index])})
                                </div>
                            )}
                        </div>
                    ))}
                </div>
                <div className="h-4 w-px bg-slate-300" />
                <div className="w-full rounded-xl border border-slate-200 bg-white p-2.5">
                    <div className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                        Alternatif ({alternatives.length} kabupaten/kota),
                        dinilai pada setiap kriteria
                    </div>
                    <div className="flex flex-wrap justify-center gap-1">
                        {alternatives.map((name) => (
                            <span
                                key={name}
                                className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700"
                            >
                                {name}
                            </span>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function SpkPerhitungan({
    years,
    result,
    pairwiseLabels,
    saatyScale,
    isDefaultPairwise,
    rejectedPairwise,
}: SpkPageProps) {
    /* Matriks yang ditolak (CR > 0,1) dikembalikan ke editor untuk diperbaiki. */
    const [draftPairwise, setDraftPairwise] = useState<Record<string, string>>(
        rejectedPairwise?.labels ?? pairwiseLabels,
    );

    useEffect(() => {
        setDraftPairwise(rejectedPairwise?.labels ?? pairwiseLabels);
    }, [pairwiseLabels, rejectedPairwise]);

    const { criteria, ahp, topsis, alternatives } = result;
    const draftDirty = Object.keys(draftPairwise).some(
        (key) => draftPairwise[key] !== pairwiseLabels[key],
    );
    const draftCr = previewAhp(draftPairwise, criteria.length, ahp.ri).cr;
    const draftConsistent = draftCr <= 0.1;

    /*
     * Sesuai AHP Tahap 7–8: bobot baru boleh dipakai (lanjut ke tahap
     * berikutnya dan TOPSIS) hanya bila matriksnya konsisten dan sudah
     * diterapkan.
     */
    const gate = !ahp.consistent
        ? {
              stepId: 'ahp-8',
              backToId: 'ahp-3',
              message: (
                  <>
                      CR = {fixed(ahp.cr)} &gt; 0,1 sehingga matriks
                      perbandingan tidak konsisten dan bobot W belum boleh
                      dipakai. TOPSIS tidak dilanjutkan; perbaiki penilaian di
                      AHP Tahap 3 lalu hitung ulang.
                  </>
              ),
          }
        : draftDirty
          ? {
                stepId: 'ahp-3',
                message: draftConsistent ? (
                    <>
                        Matriks sudah diubah (CR = {fixed(draftCr)}, konsisten)
                        tetapi belum diterapkan. Klik{' '}
                        <strong>Terapkan &amp; hitung ulang</strong> agar tahap
                        4 dan seterusnya memakai bobot baru, atau batalkan
                        perubahan.
                    </>
                ) : (
                    <>
                        CR = {fixed(draftCr)} &gt; 0,1: penilaian tidak
                        konsisten, jadi tidak bisa lanjut ke tahap 4. Ubah nilai
                        perbandingan sampai CR ≤ 0,1 (atau batalkan perubahan),
                        lalu terapkan.
                    </>
                ),
            }
          : null;
    const codes = criteria.map((criterion) => criterion.code);
    const pairwiseQuery = isDefaultPairwise ? {} : { pw: pairwiseLabels };
    const ranked = [...alternatives].sort(
        (a, b) => a.rank - b.rank || a.name.localeCompare(b.name),
    );
    const goal = `Menentukan prioritas mitigasi banjir kabupaten/kota Sulawesi Selatan tahun ${result.year}`;
    const alternativeNames = alternatives.map(
        (alternative) => alternative.name,
    );
    const n = ahp.n;

    /* Pindah tahun / terapkan bobot tanpa mengulang tahapan dari awal. */
    const visit = (query: Record<string, unknown>) =>
        router.get(calculation.url(), query as never, {
            preserveScroll: true,
            preserveState: true,
            headers: RECALC_HEADERS,
        });
    const applyPairwise = (pw: Record<string, string> | null) =>
        visit({ tahun: result.year, ...(pw ? { pw } : {}) });
    const changeYear = (year: number) =>
        visit({ tahun: year, ...pairwiseQuery });

    const criteriaHeader = (first: string) => (
        <tr>
            <th>No</th>
            <th>{first}</th>
            {codes.map((code) => (
                <th key={code} className="num">
                    {code}
                </th>
            ))}
        </tr>
    );

    const alternativeRows = (pick: (index: number) => number[], digits = 4) =>
        alternatives.map((alternative, index) => (
            <tr key={alternative.name}>
                <td>A{index + 1}</td>
                <td>{alternative.name}</td>
                {pick(index).map((value, column) => (
                    <td key={column} className="num">
                        {fixed(value, digits)}
                    </td>
                ))}
            </tr>
        ));

    const criteriaMatrix = (
        rows: number[][],
        footer?: { label: string; values: number[] },
        extra?: { label: string; values: number[]; strong?: boolean }[],
    ) => (
        <TableScroll>
            <table className="spk-table">
                <thead>
                    <tr>
                        <th />
                        {codes.map((code) => (
                            <th key={code} className="num">
                                {code}
                            </th>
                        ))}
                        {extra?.map((column) => (
                            <th key={column.label} className="num">
                                {column.label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row, i) => (
                        <tr key={codes[i]}>
                            <th>{codes[i]}</th>
                            {row.map((value, j) => (
                                <td key={j} className="num">
                                    {fixed(value)}
                                </td>
                            ))}
                            {extra?.map((column) => (
                                <td
                                    key={column.label}
                                    className={`num ${column.strong ? 'font-bold text-blue-600' : ''}`}
                                >
                                    {fixed(column.values[i])}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
                {footer && (
                    <tfoot>
                        <tr>
                            <td>{footer.label}</td>
                            {footer.values.map((value, j) => (
                                <td key={j} className="num">
                                    {fixed(value)}
                                </td>
                            ))}
                            {extra?.map((column) => (
                                <td key={column.label} />
                            ))}
                        </tr>
                    </tfoot>
                )}
            </table>
        </TableScroll>
    );

    const weightVector = `W = (${ahp.weights.map((weight) => fixed(weight)).join('; ')})`;
    const weightSum = ahp.weights.reduce((sum, weight) => sum + weight, 0);

    /* Contoh perhitungan memakai alternatif pertama (A1) dan kriteria pertama. */
    const first = alternatives[0];
    const columnValues = (j: number) =>
        alternatives.map((alternative) => alternative.values[j]);
    const weightedColumn = (j: number) =>
        alternatives.map((alternative) => alternative.weighted[j]);
    const extremeName = (j: number, target: number) => {
        const matches = alternatives.filter(
            (alternative) => Math.abs(alternative.weighted[j] - target) < 1e-12,
        );

        if (matches.length === 0) {
            return '-';
        }

        return matches.length === 1
            ? matches[0].name
            : `${matches[0].name} (+${matches.length - 1} lainnya)`;
    };

    const steps: CalculationStep[] = [
        /* ===================== AHP (Pertemuan 9) ===================== */
        {
            id: 'ahp-1',
            method: 'AHP',
            number: 1,
            title: 'Identifikasi Masalah dan Menentukan Solusi yang Diinginkan',
            description:
                'Ada tiga tahap identifikasi: tentukan tujuan, tentukan kriteria, dan tentukan alternatif.',
            content: (
                <div className="grid gap-3 text-xs md:grid-cols-3">
                    <div className="ios-metric-tile p-3">
                        <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                            Tujuan
                        </div>
                        <div className="mt-1 font-semibold text-slate-900">
                            {goal}.
                        </div>
                    </div>
                    <div className="ios-metric-tile p-3">
                        <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                            Kriteria ({criteria.length})
                        </div>
                        <ul className="mt-1 space-y-0.5 text-slate-800">
                            {criteria.map((criterion) => (
                                <li key={criterion.code}>
                                    <strong>{criterion.code}</strong>{' '}
                                    {criterion.name}{' '}
                                    <span className="text-slate-500">
                                        ({criterion.unit})
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div className="ios-metric-tile p-3">
                        <div className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                            Alternatif ({alternatives.length})
                        </div>
                        <div className="mt-1 text-slate-800">
                            Kabupaten/kota yang mengalami kejadian banjir pada
                            tahun {result.year}: {alternativeNames.join(', ')}.
                        </div>
                    </div>
                </div>
            ),
        },
        {
            id: 'ahp-2',
            method: 'AHP',
            number: 2,
            title: 'Menyusun Hierarki dari Permasalahan yang Dihadapi',
            description:
                'Hierarki terdiri atas tujuan di puncak, kriteria di tengah, dan alternatif di bawah.',
            content: (
                <Hierarchy
                    goal="Prioritas mitigasi banjir"
                    criteria={criteria}
                    alternatives={alternativeNames}
                />
            ),
        },
        {
            id: 'ahp-3',
            method: 'AHP',
            number: 3,
            title: 'Penilaian Kriteria melalui Perbandingan Berpasangan',
            description: (
                <>
                    Setiap pasangan kriteria dinilai dengan skala Saaty. Pilih
                    nilai di sel segitiga atas; diagonal (= 1) dan segitiga
                    bawah (kebalikan) terisi otomatis. Urutan bawaan: C1 &gt; C2
                    = C5 &gt; C4 &gt; C3.
                </>
            ),
            content: (
                <div className="space-y-3">
                    <TableScroll>
                        <table className="spk-table">
                            <thead>
                                <tr>
                                    <th>Intensitas</th>
                                    <th>Keterangan</th>
                                </tr>
                            </thead>
                            <tbody>
                                {SAATY_TABLE.map(([value, text]) => (
                                    <tr key={value}>
                                        <td className="font-bold">{value}</td>
                                        <td className="!whitespace-normal">
                                            {text}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </TableScroll>
                    <AhpMatrixEditor
                        criteria={criteria}
                        draft={draftPairwise}
                        applied={pairwiseLabels}
                        saatyScale={saatyScale}
                        randomIndex={ahp.ri}
                        isDefault={isDefaultPairwise}
                        onChange={(key, value) =>
                            setDraftPairwise((current) => ({
                                ...current,
                                [key]: value,
                            }))
                        }
                        onApply={() => applyPairwise(draftPairwise)}
                        onReset={() => applyPairwise(null)}
                    />
                </div>
            ),
        },
        {
            id: 'ahp-4',
            method: 'AHP',
            number: 4,
            title: 'Normalisasi Matriks Perbandingan Berpasangan',
            description: (
                <>
                    a) Jumlahkan setiap kolom matriks A. b) Bagi setiap elemen
                    dengan jumlah kolomnya sehingga diperoleh matriks A′ (jumlah
                    tiap kolom A′ = 1).
                </>
            ),
            content: (
                <div className="space-y-3">
                    <div className="text-[11px] font-bold text-slate-700">
                        Matriks perbandingan berpasangan A
                    </div>
                    {criteriaMatrix(ahp.matrix, {
                        label: 'Jumlah kolom',
                        values: ahp.column_sums,
                    })}
                    <Formula>
                        a′ᵢⱼ = aᵢⱼ / Σᵢ aᵢⱼ → contoh a′₁₁ ={' '}
                        {fixed(ahp.matrix[0][0])} / {fixed(ahp.column_sums[0])}{' '}
                        = {fixed(ahp.normalized[0][0])}
                    </Formula>
                    <div className="text-[11px] font-bold text-slate-700">
                        Matriks ternormalisasi A′
                    </div>
                    {criteriaMatrix(ahp.normalized, {
                        label: 'Jumlah kolom',
                        values: codes.map((_, j) =>
                            ahp.normalized.reduce(
                                (sum, row) => sum + row[j],
                                0,
                            ),
                        ),
                    })}
                </div>
            ),
        },
        {
            id: 'ahp-5',
            method: 'AHP',
            number: 5,
            title: 'Menghitung Nilai Bobot Kriteria (Wj)',
            description:
                'c) Rata-ratakan setiap baris matriks A′: wᵢ = (1/n) Σⱼ a′ᵢⱼ.',
            content: (
                <div className="space-y-3">
                    {criteriaMatrix(ahp.normalized, undefined, [
                        { label: 'Jumlah baris', values: ahp.row_sums },
                        {
                            label: 'Rata-rata (Wj)',
                            values: ahp.weights,
                            strong: true,
                        },
                    ])}
                    <Formula>
                        w₁ = {fixed(ahp.row_sums[0])} / {n} ={' '}
                        {fixed(ahp.weights[0])}
                    </Formula>
                    <ResultBox>{weightVector}</ResultBox>
                </div>
            ),
        },
        {
            id: 'ahp-6',
            method: 'AHP',
            number: 6,
            title: 'Mengukur Konsistensi Index (CI)',
            description: (
                <>
                    Hitung (A)(wᵀ), lalu t = (1/n) Σ (elemen ke-i pada (A)(wᵀ) /
                    elemen ke-i pada wᵀ), dan indeks konsistensi CI = (t − n) /
                    (n − 1).
                </>
            ),
            content: (
                <div className="space-y-3">
                    <TableScroll>
                        <table className="spk-table">
                            <thead>
                                <tr>
                                    <th />
                                    {codes.map((code) => (
                                        <th key={code} className="num">
                                            {code}
                                        </th>
                                    ))}
                                    <th className="num">wᵀ</th>
                                    <th className="num">(A)(wᵀ)</th>
                                    <th className="num">(A)(wᵀ) / wᵀ</th>
                                </tr>
                            </thead>
                            <tbody>
                                {ahp.matrix.map((row, i) => (
                                    <tr key={codes[i]}>
                                        <th>{codes[i]}</th>
                                        {row.map((value, j) => (
                                            <td key={j} className="num">
                                                {fixed(value)}
                                            </td>
                                        ))}
                                        <td className="num">
                                            {fixed(ahp.weights[i])}
                                        </td>
                                        <td className="num font-bold text-rose-700">
                                            {fixed(ahp.weighted_sums[i])}
                                        </td>
                                        <td className="num">
                                            {fixed(ahp.ratios[i])}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </TableScroll>
                    <Formula>
                        t = 1/{n} × (
                        {ahp.weighted_sums
                            .map(
                                (value, i) =>
                                    `${fixed(value)}/${fixed(ahp.weights[i])}`,
                            )
                            .join(' + ')}
                        ) = {fixed(ahp.lambda_max)}
                    </Formula>
                    <Formula>
                        CI = (t − n) / (n − 1) = ({fixed(ahp.lambda_max)} − {n})
                        / {n - 1} = {fixed(ahp.ci)}
                    </Formula>
                </div>
            ),
        },
        {
            id: 'ahp-7',
            method: 'AHP',
            number: 7,
            title: 'Menghitung Konsistensi Rasio (CR)',
            description: (
                <ul className="list-disc space-y-0.5 pl-4">
                    <li>jika CI = 0 maka A konsisten;</li>
                    <li>jika CI / RIₙ ≤ 0,1 maka A cukup konsisten;</li>
                    <li>
                        jika CI / RIₙ &gt; 0,1 maka A sangat tidak konsisten.
                    </li>
                </ul>
            ),
            content: (
                <div className="space-y-3">
                    <div className="text-[11px] text-slate-600">
                        Indeks random RIₙ adalah nilai rata-rata CI yang dipilih
                        secara acak pada A:
                    </div>
                    <TableScroll>
                        <table className="spk-table">
                            <tbody>
                                <tr>
                                    <th>n</th>
                                    {RANDOM_INDEX_TABLE.map(([size]) => (
                                        <td
                                            key={size}
                                            className={`num ${size === n ? 'bg-blue-50 font-bold text-blue-700' : ''}`}
                                        >
                                            {size}
                                        </td>
                                    ))}
                                </tr>
                                <tr>
                                    <th>RIₙ</th>
                                    {RANDOM_INDEX_TABLE.map(([size, value]) => (
                                        <td
                                            key={size}
                                            className={`num ${size === n ? 'bg-blue-50 font-bold text-blue-700' : ''}`}
                                        >
                                            {fixed(value, 2)}
                                        </td>
                                    ))}
                                </tr>
                            </tbody>
                        </table>
                    </TableScroll>
                    <Formula>
                        CR = CI / RI{n} = {fixed(ahp.ci)} / {fixed(ahp.ri, 2)} ={' '}
                        {fixed(ahp.cr)}
                    </Formula>
                </div>
            ),
        },
        {
            id: 'ahp-8',
            method: 'AHP',
            number: 8,
            title: 'Uji Konsistensi Hierarki',
            content: (
                <div className="space-y-3">
                    <ResultBox tone={ahp.consistent ? 'emerald' : 'rose'}>
                        Untuk n = {n}, diperoleh RI{n} = {fixed(ahp.ri, 2)},
                        sehingga CI / RI{n} = {fixed(ahp.ci)} /{' '}
                        {fixed(ahp.ri, 2)} = {fixed(ahp.cr)}{' '}
                        {ahp.consistent
                            ? '≤ 0,1 → KONSISTEN'
                            : '> 0,1 → TIDAK KONSISTEN'}
                        {!ahp.consistent &&
                            '. Ubah penilaian di Tahap 3 sampai CR ≤ 0,1.'}
                    </ResultBox>
                    <div className="text-[11px] font-bold text-slate-700">
                        Struktur hierarki dengan bobot kriteria
                    </div>
                    <Hierarchy
                        goal="Prioritas mitigasi banjir"
                        criteria={criteria}
                        weights={ahp.weights}
                        alternatives={alternativeNames}
                    />
                </div>
            ),
        },

        /* ===================== TOPSIS (Pertemuan 8) ===================== */
        {
            id: 'topsis-1',
            method: 'TOPSIS',
            number: 1,
            title: 'Identifikasi Masalah',
            content: (
                <div className="space-y-1.5 text-xs text-slate-800">
                    <div>
                        <strong>Tujuan:</strong> {goal}.
                    </div>
                    <div>
                        <strong>Alternatif ({alternatives.length}):</strong>{' '}
                        {alternatives
                            .map(
                                (alternative, index) =>
                                    `A${index + 1} ${alternative.name}`,
                            )
                            .join(', ')}
                        .
                    </div>
                </div>
            ),
        },
        {
            id: 'topsis-2',
            method: 'TOPSIS',
            number: 2,
            title: 'Tentukan Kriteria dan Subkriteria',
            description:
                'Kriteria benefit: makin besar makin diprioritaskan. Kriteria cost: makin kecil makin diprioritaskan.',
            content: (
                <TableScroll>
                    <table className="spk-table">
                        <thead>
                            <tr>
                                <th>Kode</th>
                                <th>Kriteria</th>
                                <th>Satuan</th>
                                <th>Atribut</th>
                                <th>Subkriteria</th>
                            </tr>
                        </thead>
                        <tbody>
                            {criteria.map((criterion) => (
                                <tr key={criterion.code}>
                                    <td className="font-bold">
                                        {criterion.code}
                                    </td>
                                    <td>{criterion.name}</td>
                                    <td>{criterion.unit}</td>
                                    <td className="capitalize">
                                        {criterion.type}
                                    </td>
                                    <td className="text-slate-500">
                                        Tidak ada
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </TableScroll>
            ),
        },
        {
            id: 'topsis-3',
            method: 'TOPSIS',
            number: 3,
            title: 'Tentukan Bobot Setiap Kriteria',
            description:
                'Bobot diambil dari hasil AHP Tahap 5 (sudah lolos uji konsistensi di AHP Tahap 8).',
            content: (
                <TableScroll>
                    <table className="spk-table">
                        <thead>
                            <tr>
                                <th>No</th>
                                <th>Nama Kriteria</th>
                                <th className="num">Nilai Bobot (Wj)</th>
                            </tr>
                        </thead>
                        <tbody>
                            {criteria.map((criterion, index) => (
                                <tr key={criterion.code}>
                                    <td>{index + 1}</td>
                                    <td>
                                        {criterion.code} {criterion.name}
                                    </td>
                                    <td className="num font-bold text-blue-600">
                                        {fixed(ahp.weights[index])}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </TableScroll>
            ),
        },
        {
            id: 'topsis-4',
            method: 'TOPSIS',
            number: 4,
            title: 'Normalisasi Bobot Kriteria',
            skipped: true,
            content: (
                <SkipNote>
                    Normalisasi bobot <strong>tidak dilakukan</strong> karena
                    bobot sudah normal: ΣWj ={' '}
                    {ahp.weights.map((weight) => fixed(weight)).join(' + ')} ={' '}
                    <strong>{fixed(weightSum)}</strong>.
                </SkipNote>
            ),
        },
        {
            id: 'topsis-5',
            method: 'TOPSIS',
            number: 5,
            title: 'Beri Nilai Parameter untuk Setiap Kriteria pada Setiap Alternatif',
            description: (
                <>
                    Nilai parameter diambil langsung dari data (tidak perlu
                    dikonversi menjadi poin) dan membentuk matriks keputusan X:
                    C1 = jumlah kejadian, C2 = total rumah terendam, C3 = total
                    fasum rusak, C4 = rata-rata curah hujan (sel kosong
                    diabaikan), C5 = jumlah penduduk 2025.
                </>
            ),
            content: (
                <>
                    <TableScroll>
                        <table className="spk-table">
                            <thead>
                                <tr>
                                    <th>No</th>
                                    <th>Alternatif</th>
                                    {criteria.map((criterion) => (
                                        <th
                                            key={criterion.code}
                                            className="num"
                                        >
                                            {criterion.code} {criterion.name}
                                            <br />
                                            <span className="font-normal text-slate-500">
                                                ({criterion.unit})
                                            </span>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {alternatives.map((alternative, index) => (
                                    <tr key={alternative.name}>
                                        <td>A{index + 1}</td>
                                        <td>{alternative.name}</td>
                                        {alternative.values.map(
                                            (value, column) => (
                                                <td
                                                    key={column}
                                                    className="num"
                                                >
                                                    {alternative.missing.includes(
                                                        codes[column],
                                                    ) ? (
                                                        <span
                                                            className="text-rose-700"
                                                            title="Data kosong, dihitung 0"
                                                        >
                                                            0*
                                                        </span>
                                                    ) : (
                                                        formatNumber(value, 4)
                                                    )}
                                                </td>
                                            ),
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </TableScroll>
                    {alternatives.some(
                        (alternative) => alternative.missing.length > 0,
                    ) && (
                        <p className="mt-2 text-[11px] text-rose-700">
                            * Data kriteria kosong pada tahun ini, dihitung
                            sebagai 0.
                        </p>
                    )}
                </>
            ),
        },
        {
            id: 'topsis-6',
            method: 'TOPSIS',
            number: 6,
            title: 'Normalisasi Data untuk Setiap Kriteria pada Setiap Alternatif (Jika Data Belum Normal)',
            skipped: true,
            content: (
                <SkipNote>
                    <strong>Tidak dilakukan</strong> karena semua parameter pada
                    alternatif sudah berupa angka. Perbedaan satuan
                    antarkriteria disamakan oleh normalisasi matriks R pada
                    Tahap 8.
                </SkipNote>
            ),
        },
        {
            id: 'topsis-7',
            method: 'TOPSIS',
            number: 7,
            title: 'Hitung Rerata Geometrik Subkriteria (Jika Ada)',
            skipped: true,
            content: (
                <SkipNote>
                    <strong>Tidak dilakukan</strong> karena kriteria tidak
                    memiliki subkriteria.
                </SkipNote>
            ),
        },
        {
            id: 'topsis-8',
            method: 'TOPSIS',
            number: 8,
            title: 'Membuat Matriks Ternormalisasi (R)',
            description:
                'rᵢⱼ = xᵢⱼ / √(Σᵢ xᵢⱼ²), dengan i = 1, 2, …, n (alternatif) dan j = 1, 2, …, m (kriteria).',
            content: (
                <div className="space-y-3">
                    <TableScroll>
                        <table className="spk-table">
                            <thead>{criteriaHeader('Alternatif')}</thead>
                            <tbody>
                                {alternativeRows(
                                    (index) => alternatives[index].normalized,
                                )}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td />
                                    <td>√(Σ xᵢⱼ²)</td>
                                    {topsis.divisors.map((value, j) => (
                                        <td key={j} className="num">
                                            {fixed(value)}
                                        </td>
                                    ))}
                                </tr>
                            </tfoot>
                        </table>
                    </TableScroll>
                    {first && (
                        <Formula>
                            r₁₁ = {formatNumber(first.values[0], 4)} / √(
                            {columnValues(0)
                                .map((value) => `${formatNumber(value, 4)}²`)
                                .join(' + ')}
                            ) = {formatNumber(first.values[0], 4)} /{' '}
                            {fixed(topsis.divisors[0])} ={' '}
                            {fixed(first.normalized[0])}
                        </Formula>
                    )}
                </div>
            ),
        },
        {
            id: 'topsis-9',
            method: 'TOPSIS',
            number: 9,
            title: 'Membuat Matriks Ternormalisasi Terbobot (Y)',
            description: `yᵢⱼ = wⱼ · rᵢⱼ, yaitu perkalian matriks R dengan bobot preferensi ${weightVector.replace('W = ', '')}.`,
            content: (
                <div className="space-y-3">
                    <TableScroll>
                        <table className="spk-table">
                            <thead>{criteriaHeader('Alternatif')}</thead>
                            <tbody>
                                {alternativeRows(
                                    (index) => alternatives[index].weighted,
                                )}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td />
                                    <td>Bobot Wj</td>
                                    {ahp.weights.map((value, j) => (
                                        <td key={j} className="num">
                                            {fixed(value)}
                                        </td>
                                    ))}
                                </tr>
                            </tfoot>
                        </table>
                    </TableScroll>
                    {first && (
                        <Formula>
                            y₁₁ = {fixed(first.normalized[0])} ×{' '}
                            {fixed(ahp.weights[0])} = {fixed(first.weighted[0])}
                        </Formula>
                    )}
                </div>
            ),
        },
        {
            id: 'topsis-10',
            method: 'TOPSIS',
            number: 10,
            title: 'Membuat Matriks Solusi Ideal Positif (A+) dan Negatif (A−)',
            description: (
                <>
                    Atribut keuntungan (benefit): yⱼ⁺ = max yᵢⱼ dan yⱼ⁻ = min
                    yᵢⱼ. Atribut biaya (cost): yⱼ⁺ = min yᵢⱼ dan yⱼ⁻ = max yᵢⱼ.
                </>
            ),
            content: (
                <div className="space-y-3">
                    <TableScroll>
                        <table className="spk-table">
                            <thead>
                                <tr>
                                    <th>Kriteria</th>
                                    <th>Atribut</th>
                                    <th className="num">yⱼ⁺ (A+)</th>
                                    <th>Dari alternatif</th>
                                    <th className="num">yⱼ⁻ (A−)</th>
                                    <th>Dari alternatif</th>
                                </tr>
                            </thead>
                            <tbody>
                                {criteria.map((criterion, j) => {
                                    const benefit =
                                        criterion.type === 'benefit';

                                    return (
                                        <tr key={criterion.code}>
                                            <td className="font-bold">
                                                {criterion.code}
                                            </td>
                                            <td className="capitalize">
                                                {criterion.type}
                                            </td>
                                            <td className="num font-bold text-emerald-700">
                                                {benefit ? 'max' : 'min'} ={' '}
                                                {fixed(
                                                    topsis.ideal_positive[j],
                                                )}
                                            </td>
                                            <td>
                                                {extremeName(
                                                    j,
                                                    topsis.ideal_positive[j],
                                                )}
                                            </td>
                                            <td className="num font-bold text-rose-700">
                                                {benefit ? 'min' : 'max'} ={' '}
                                                {fixed(
                                                    topsis.ideal_negative[j],
                                                )}
                                            </td>
                                            <td>
                                                {extremeName(
                                                    j,
                                                    topsis.ideal_negative[j],
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </TableScroll>
                    <Formula>
                        y₁⁺ = {criteria[0]?.type === 'cost' ? 'min' : 'max'}{' '}
                        {'{'}
                        {weightedColumn(0)
                            .map((value) => fixed(value))
                            .join('; ')}
                        {'}'} = {fixed(topsis.ideal_positive[0])}
                    </Formula>
                    <ResultBox tone="emerald">
                        A+ = {'{'}
                        {topsis.ideal_positive
                            .map((value) => fixed(value))
                            .join('; ')}
                        {'}'}
                    </ResultBox>
                    <ResultBox tone="rose">
                        A− = {'{'}
                        {topsis.ideal_negative
                            .map((value) => fixed(value))
                            .join('; ')}
                        {'}'}
                    </ResultBox>
                </div>
            ),
        },
        {
            id: 'topsis-11',
            method: 'TOPSIS',
            number: 11,
            title: 'Menghitung Jarak Setiap Alternatif terhadap Solusi Ideal Positif dan Negatif (D+ dan D−)',
            description: (
                <>
                    Dᵢ⁺ = √(Σⱼ (yᵢⱼ − yⱼ⁺)²) dan Dᵢ⁻ = √(Σⱼ (yᵢⱼ − yⱼ⁻)²),
                    dengan m = banyaknya kriteria dan n = banyaknya alternatif.
                </>
            ),
            content: (
                <div className="space-y-3">
                    <TableScroll>
                        <table className="spk-table">
                            <thead>
                                <tr>
                                    <th>No</th>
                                    <th>Alternatif</th>
                                    <th className="num">D+</th>
                                    <th className="num">D−</th>
                                </tr>
                            </thead>
                            <tbody>
                                {alternatives.map((alternative, index) => (
                                    <tr key={alternative.name}>
                                        <td>A{index + 1}</td>
                                        <td>{alternative.name}</td>
                                        <td className="num">
                                            {fixed(
                                                alternative.distance_positive,
                                            )}
                                        </td>
                                        <td className="num">
                                            {fixed(
                                                alternative.distance_negative,
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </TableScroll>
                    {first && (
                        <>
                            <Formula>
                                D₁⁺ = √(
                                {first.weighted
                                    .map(
                                        (value, j) =>
                                            `(${fixed(value)} − ${fixed(topsis.ideal_positive[j])})²`,
                                    )
                                    .join(' + ')}
                                ) = {fixed(first.distance_positive)}
                            </Formula>
                            <Formula>
                                D₁⁻ = √(
                                {first.weighted
                                    .map(
                                        (value, j) =>
                                            `(${fixed(value)} − ${fixed(topsis.ideal_negative[j])})²`,
                                    )
                                    .join(' + ')}
                                ) = {fixed(first.distance_negative)}
                            </Formula>
                        </>
                    )}
                </div>
            ),
        },
        {
            id: 'topsis-12',
            method: 'TOPSIS',
            number: 12,
            title: 'Tetapkan Nilai Preferensi (Vi) dari Setiap Alternatif',
            description:
                'Vᵢ = Dᵢ⁻ / (Dᵢ⁻ + Dᵢ⁺). Nilai Vi yang lebih besar menunjukkan alternatif Ai lebih dipilih (lebih diprioritaskan).',
            content: (
                <TableScroll>
                    <table className="spk-table">
                        <thead>
                            <tr>
                                <th>No</th>
                                <th>Alternatif</th>
                                <th>Vi = D− / (D− + D+)</th>
                                <th className="num">Vi</th>
                            </tr>
                        </thead>
                        <tbody>
                            {alternatives.map((alternative, index) => (
                                <tr key={alternative.name}>
                                    <td>V{index + 1}</td>
                                    <td>{alternative.name}</td>
                                    <td className="font-mono text-[11px] text-slate-600">
                                        {fixed(alternative.distance_negative)} /
                                        ({fixed(alternative.distance_negative)}{' '}
                                        + {fixed(alternative.distance_positive)}
                                        )
                                    </td>
                                    <td className="num font-bold text-slate-900">
                                        {fixed(alternative.preference)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </TableScroll>
            ),
        },
        {
            id: 'topsis-13',
            method: 'TOPSIS',
            number: 13,
            title: 'Perangkingan Alternatif',
            description: (
                <>
                    Alternatif diurutkan dari nilai Vi terbesar ke terkecil;
                    alternatif dengan Vi terbesar merupakan solusi terbaik.
                    Kategori prioritas: Vi ≥ 0,67 Tinggi; 0,34 ≤ Vi &lt; 0,67
                    Sedang; Vi &lt; 0,34 Rendah.
                </>
            ),
            content: (
                <div className="space-y-3">
                    <TableScroll>
                        <table className="spk-table">
                            <thead>
                                <tr>
                                    <th>Peringkat</th>
                                    <th>Alternatif</th>
                                    <th className="num">Nilai Akhir (Vi)</th>
                                    <th>Kategori</th>
                                </tr>
                            </thead>
                            <tbody>
                                {ranked.map((alternative) => (
                                    <tr key={alternative.name}>
                                        <td className="font-bold text-blue-600">
                                            Rangking {alternative.rank}
                                        </td>
                                        <td>{alternative.name}</td>
                                        <td className="num font-bold text-slate-900">
                                            {fixed(alternative.preference)}
                                        </td>
                                        <td>
                                            <span
                                                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${CATEGORY_STYLES[alternative.category].badge}`}
                                            >
                                                {alternative.category}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </TableScroll>
                    {ranked[0] && (
                        <ResultBox tone="emerald">
                            Kesimpulan: {ranked[0].name} memiliki nilai Vi
                            terbesar ({fixed(ranked[0].preference)}), sehingga
                            menjadi kabupaten/kota yang paling diprioritaskan
                            untuk mitigasi banjir pada tahun {result.year}.
                        </ResultBox>
                    )}
                </div>
            ),
        },
    ];

    return (
        <>
            <Head title={`Perhitungan AHP-TOPSIS ${result.year}`}>
                <link
                    rel="stylesheet"
                    href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
                />
            </Head>

            <div className="spk-root relative min-h-screen">
                <SiteNav active="calculation" variant="light" />

                <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-5 p-4 sm:p-6">
                    <header className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <Link
                                href={priorityDashboard.url({
                                    query: {
                                        tahun: result.year,
                                        ...pairwiseQuery,
                                    },
                                })}
                                className="ios-floating-glass flex h-10 w-10 items-center justify-center rounded-2xl text-blue-600"
                                title="Kembali ke peta prioritas"
                            >
                                <ArrowLeft className="h-5 w-5" />
                            </Link>
                            <div>
                                <h1 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                                    <Calculator className="h-4 w-4 text-blue-600" />
                                    Tahapan Perhitungan AHP-TOPSIS
                                </h1>
                                <p className="text-[11px] text-slate-500">
                                    AHP tahap 1–8 (bobot kriteria) lalu TOPSIS
                                    tahap 1–13 (peringkat) • tahun {result.year}{' '}
                                    • {alternatives.length} alternatif
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                            {years.map((year) => (
                                <button
                                    key={year}
                                    type="button"
                                    onClick={() => changeYear(year)}
                                    className={`cursor-pointer rounded-full px-3 py-1 text-xs transition ${
                                        year === result.year
                                            ? 'bg-blue-600 font-bold text-white'
                                            : 'border border-slate-200 bg-slate-50 font-semibold text-slate-700 hover:bg-slate-100'
                                    }`}
                                >
                                    {year}
                                </button>
                            ))}
                        </div>
                    </header>

                    {rejectedPairwise && (
                        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs leading-relaxed text-rose-800">
                            <strong>Matriks perbandingan ditolak.</strong> CR ={' '}
                            {fixed(rejectedPairwise.cr)} &gt; 0,1 (tidak
                            konsisten), sehingga bobotnya tidak dipakai dan
                            peringkat tetap memakai bobot bawaan. Penilaian yang
                            ditolak sudah dimuat di AHP Tahap 3 untuk
                            diperbaiki.
                        </div>
                    )}

                    <CalculationStepper
                        steps={steps}
                        gate={gate}
                        interlude={
                            <>
                                <strong>Dari AHP ke TOPSIS.</strong> AHP tahap
                                9–12 (perbandingan berpasangan antaralternatif
                                per kriteria lalu sintesis) tidak dipakai. Pada
                                metode gabungan AHP-TOPSIS, AHP hanya menentukan
                                bobot kriteria W, lalu peringkat alternatif
                                dihitung dengan TOPSIS memakai bobot tersebut.
                                Ini sesuai materi TOPSIS: TOPSIS belum punya
                                penentuan bobot prioritas sehingga dapat
                                dikombinasikan dengan AHP.
                            </>
                        }
                    />
                </div>
            </div>
        </>
    );
}

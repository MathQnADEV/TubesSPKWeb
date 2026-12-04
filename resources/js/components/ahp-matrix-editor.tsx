import { Lock, RotateCcw, Undo2 } from 'lucide-react';
import { useMemo } from 'react';
import { fixed } from '@/lib/spk';
import type { Criterion } from '@/types/spk';

/** Nilai pecahan skala Saaty ("1/3" -> 0.333...). */
function labelValue(label: string): number {
    if (label.includes('/')) {
        const [numerator, denominator] = label.split('/').map(Number);

        return numerator / denominator;
    }

    return Number(label);
}

/** Kebalikan label skala Saaty ("3" -> "1/3", "1/5" -> "5"). */
function reciprocalLabel(label: string): string {
    if (label === '1') {
        return '1';
    }

    return label.includes('/') ? label.split('/')[1] : `1/${label}`;
}

/**
 * Hitung AHP dari segitiga atas (pratinjau di browser, sama dengan AhpCalculator).
 */
export function previewAhp(
    labels: Record<string, string>,
    n: number,
    randomIndex: number,
) {
    const matrix = Array.from({ length: n }, (_, i) =>
        Array.from({ length: n }, (_, j) => {
            if (i === j) {
                return 1;
            }

            return i < j
                ? labelValue(labels[`${i + 1}-${j + 1}`] ?? '1')
                : 1 / labelValue(labels[`${j + 1}-${i + 1}`] ?? '1');
        }),
    );
    const columnSums = matrix[0].map((_, j) =>
        matrix.reduce((sum, row) => sum + row[j], 0),
    );
    const weights = matrix.map(
        (row) =>
            row.reduce((sum, value, j) => sum + value / columnSums[j], 0) / n,
    );
    const lambdaMax =
        matrix.reduce((sum, row, i) => {
            const weighted = row.reduce(
                (acc, value, j) => acc + value * weights[j],
                0,
            );

            return sum + weighted / weights[i];
        }, 0) / n;
    const ci = n > 1 ? (lambdaMax - n) / (n - 1) : 0;
    const cr = randomIndex > 0 ? ci / randomIndex : 0;

    return { matrix, columnSums, weights, cr };
}

/**
 * Matriks perbandingan berpasangan yang bisa diedit langsung di sel.
 * Segitiga atas = dropdown skala Saaty, diagonal dan segitiga bawah terkunci.
 */
export function AhpMatrixEditor({
    criteria,
    draft,
    applied,
    saatyScale,
    randomIndex,
    threshold = 0.1,
    isDefault,
    onChange,
    onApply,
    onReset,
}: {
    criteria: Criterion[];
    draft: Record<string, string>;
    applied: Record<string, string>;
    saatyScale: string[];
    randomIndex: number;
    threshold?: number;
    isDefault: boolean;
    onChange: (key: string, value: string) => void;
    onApply: () => void;
    onReset: () => void;
}) {
    const n = criteria.length;
    const preview = useMemo(
        () => previewAhp(draft, n, randomIndex),
        [draft, n, randomIndex],
    );
    const isDirty = Object.keys(draft).some(
        (key) => draft[key] !== applied[key],
    );
    const consistent = preview.cr <= threshold;

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5 text-slate-600">
                    <span className="inline-flex items-center gap-1 rounded-full border border-blue-300 bg-blue-50 px-2 py-0.5 font-bold text-blue-600">
                        ▾ dapat diubah
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-semibold text-slate-500">
                        <Lock className="h-3 w-3" /> otomatis / terkunci
                    </span>
                    {!isDefault && (
                        <span className="rounded-full border border-blue-300 bg-blue-50 px-2 py-0.5 font-bold text-blue-600">
                            Bobot kustom aktif
                        </span>
                    )}
                </div>
                <span
                    className={`rounded-full px-2.5 py-0.5 font-bold ${
                        consistent
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                    }`}
                >
                    CR = {fixed(preview.cr)}{' '}
                    {consistent ? '(konsisten)' : '(tidak konsisten, > 0,1)'}
                </span>
            </div>

            <div className="custom-scrollbar overflow-x-auto">
                <table className="w-full min-w-[640px] border-separate border-spacing-1 text-[11px]">
                    <thead>
                        <tr>
                            <th className="px-2 py-1.5 text-left text-[10px] font-semibold text-slate-500">
                                Kriteria baris ÷ kolom
                            </th>
                            {criteria.map((criterion) => (
                                <th
                                    key={criterion.code}
                                    className="rounded-xl bg-slate-50 px-2 py-1.5 text-center align-bottom"
                                >
                                    <div className="font-extrabold text-blue-600">
                                        {criterion.code}
                                    </div>
                                    <div className="text-[10px] leading-tight font-medium text-slate-600">
                                        {criterion.name}
                                    </div>
                                </th>
                            ))}
                            <th className="rounded-xl bg-sky-50 px-2 py-1.5 text-center text-[10px] font-bold text-sky-700">
                                Bobot W
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {criteria.map((rowCriterion, i) => (
                            <tr key={rowCriterion.code}>
                                <th className="rounded-xl bg-slate-50 px-2 py-1.5 text-left">
                                    <div className="text-[11px] leading-tight font-semibold text-slate-900">
                                        {rowCriterion.name}{' '}
                                        <span className="font-extrabold text-blue-600">
                                            ({rowCriterion.code})
                                        </span>
                                    </div>
                                </th>
                                {criteria.map((columnCriterion, j) => {
                                    const key = `${i + 1}-${j + 1}`;

                                    if (i === j) {
                                        return (
                                            <td
                                                key={columnCriterion.code}
                                                className="rounded-xl bg-slate-50 px-2 py-1.5 text-center text-slate-400"
                                                title="Diagonal selalu 1 (kriteria dibanding dirinya sendiri)"
                                            >
                                                <Lock className="mx-auto mb-0.5 h-3 w-3" />
                                                1
                                            </td>
                                        );
                                    }

                                    if (i < j) {
                                        return (
                                            <td
                                                key={columnCriterion.code}
                                                className="rounded-xl border border-blue-200 bg-blue-50 p-1 text-center"
                                            >
                                                <select
                                                    value={draft[key]}
                                                    onChange={(event) =>
                                                        onChange(
                                                            key,
                                                            event.target.value,
                                                        )
                                                    }
                                                    aria-label={`${rowCriterion.name} dibanding ${columnCriterion.name}`}
                                                    title={`Seberapa penting ${rowCriterion.name} (${rowCriterion.code}) dibanding ${columnCriterion.name} (${columnCriterion.code})`}
                                                    className={`w-full cursor-pointer rounded-lg border bg-white px-1 py-1 text-center text-base font-bold focus:outline-none sm:text-xs ${
                                                        draft[key] !==
                                                        applied[key]
                                                            ? 'border-blue-500 text-blue-600'
                                                            : 'border-slate-200 text-slate-900'
                                                    }`}
                                                >
                                                    {saatyScale.map((value) => (
                                                        <option
                                                            key={value}
                                                            value={value}
                                                        >
                                                            {value}
                                                        </option>
                                                    ))}
                                                </select>
                                            </td>
                                        );
                                    }

                                    const mirror =
                                        draft[`${j + 1}-${i + 1}`] ?? '1';

                                    return (
                                        <td
                                            key={columnCriterion.code}
                                            className="rounded-xl bg-slate-50 px-2 py-1.5 text-center text-slate-500"
                                            title={`Otomatis: kebalikan dari ${columnCriterion.code} terhadap ${rowCriterion.code} (${mirror})`}
                                        >
                                            <div className="flex items-center justify-center gap-1 font-semibold text-slate-600">
                                                <Lock className="h-2.5 w-2.5 text-slate-400" />
                                                {reciprocalLabel(mirror)}
                                            </div>
                                            <div className="text-[9px] text-slate-400 tabular-nums">
                                                {fixed(preview.matrix[i][j])}
                                            </div>
                                        </td>
                                    );
                                })}
                                <td className="rounded-xl bg-sky-50 px-2 py-1.5 text-center font-extrabold text-sky-800 tabular-nums">
                                    {fixed(preview.weights[i])}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot>
                        <tr>
                            <td className="px-2 py-1.5 text-[10px] font-bold text-blue-600">
                                Jumlah kolom
                            </td>
                            {preview.columnSums.map((value, j) => (
                                <td
                                    key={criteria[j].code}
                                    className="px-2 py-1.5 text-center font-bold text-blue-600 tabular-nums"
                                >
                                    {fixed(value)}
                                </td>
                            ))}
                            <td className="px-2 py-1.5 text-center font-bold text-sky-700 tabular-nums">
                                {fixed(
                                    preview.weights.reduce(
                                        (sum, weight) => sum + weight,
                                        0,
                                    ),
                                )}
                            </td>
                        </tr>
                    </tfoot>
                </table>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p
                    className={`text-[10px] leading-relaxed ${
                        isDirty && !consistent
                            ? 'font-semibold text-rose-700'
                            : 'text-slate-500'
                    }`}
                >
                    {isDirty && !consistent
                        ? 'CR > 0,1: penilaian tidak konsisten sehingga bobot ini tidak boleh dipakai (AHP Tahap 7–8). Ubah nilai perbandingan sampai CR ≤ 0,1, baru bisa diterapkan.'
                        : isDirty
                          ? 'Pratinjau: bobot dan CR di atas belum diterapkan ke peringkat.'
                          : 'Bobot di atas sedang dipakai untuk menghitung peringkat.'}
                </p>
                <div className="flex flex-wrap gap-2">
                    {isDirty && (
                        <button
                            type="button"
                            onClick={() =>
                                Object.keys(applied).forEach((key) =>
                                    onChange(key, applied[key]),
                                )
                            }
                            className="flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                            <Undo2 className="h-3.5 w-3.5" />
                            Batalkan perubahan
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onReset}
                        className="flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Bobot bawaan (Excel)
                    </button>
                    <button
                        type="button"
                        onClick={onApply}
                        disabled={!isDirty || !consistent}
                        title={
                            consistent
                                ? undefined
                                : 'Tidak bisa diterapkan: CR harus ≤ 0,1'
                        }
                        className="cursor-pointer rounded-xl bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        Terapkan & hitung ulang
                    </button>
                </div>
            </div>
        </div>
    );
}

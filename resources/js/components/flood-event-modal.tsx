import { useForm } from '@inertiajs/react';
import {
    ChevronDown,
    CloudDownload,
    Copy,
    Lock,
    Plus,
    Save,
    Trash2,
} from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { RECALC_HEADERS } from '@/components/calculation-progress';
import { formatNumber } from '@/lib/spk';
import { rainfall } from '@/routes/spk';
import { storeMany, update } from '@/routes/spk/events';
import type { DataEntry, FloodEventRow } from '@/types/spk';

/** Kolom yang boleh diisi (terkunci: sama dengan template CSV). */
type EventFields = {
    tanggal_kejadian: string;
    kabupaten: string;
    lokasi: string;
    penyebab: string;
    rumah_terendam: string;
    fasum_rusak: string;
    curah_hujan_mm: string;
    jumlah_penduduk_ribu: string;
    kode_identitas: string;
    meninggal: string;
    hilang: string;
    terluka: string;
    rumah_rusak: string;
};

type FieldName = keyof EventFields;

export type ModalMode =
    | { type: 'new' }
    | { type: 'edit'; event: FloodEventRow };

const MAX_ROWS = 100;

const INPUT_CLASS =
    'w-full rounded-xl border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-base text-slate-100 placeholder-slate-500 [color-scheme:dark] focus:border-[#facc15]/60 focus:outline-none sm:text-xs';

const VICTIM_FIELDS: { name: FieldName; label: string }[] = [
    { name: 'rumah_rusak', label: 'Rumah rusak' },
    { name: 'meninggal', label: 'Meninggal' },
    { name: 'hilang', label: 'Hilang' },
    { name: 'terluka', label: 'Terluka' },
];

function toText(value: number | string | null | undefined): string {
    return value === null || value === undefined ? '' : String(value);
}

function cleanRow(row: EventFields): Record<string, string | null> {
    return Object.fromEntries(
        Object.entries(row).map(([key, value]) => [
            key,
            value.trim() === '' ? null : value.trim(),
        ]),
    );
}

/**
 * Modal input manual kejadian banjir. Mode tambah bisa banyak baris sekaligus;
 * mode ubah satu baris. Kolom kriteria terkunci (C1 dihitung dari jumlah baris,
 * C5 otomatis dari BPS).
 */
export function FloodEventModal({
    mode,
    dataEntry,
    onClose,
}: {
    mode: ModalMode | null;
    dataEntry: DataEntry;
    onClose: () => void;
}) {
    const { editableYears, regions, today } = dataEntry;
    const minDate =
        editableYears.length > 0
            ? `${Math.min(...editableYears)}-01-01`
            : today;
    const population = (name: string) =>
        toText(regions.find((region) => region.name === name)?.population);

    const blankRow = (): EventFields => {
        const kabupaten = regions[0]?.name ?? '';

        return {
            tanggal_kejadian: today,
            kabupaten,
            lokasi: '',
            penyebab: '',
            rumah_terendam: '',
            fasum_rusak: '',
            curah_hujan_mm: '',
            jumlah_penduduk_ribu: population(kabupaten),
            kode_identitas: '',
            meninggal: '',
            hilang: '',
            terluka: '',
            rumah_rusak: '',
        };
    };

    const form = useForm<{ rows: EventFields[] }>({ rows: [blankRow()] });
    const [fetchingRow, setFetchingRow] = useState<number | null>(null);
    const isEdit = mode?.type === 'edit';

    // Isi ulang formulir setiap kali modal dibuka.
    useEffect(() => {
        if (!mode) {
            return;
        }

        form.clearErrors();

        if (mode.type === 'new') {
            form.setData('rows', [blankRow()]);

            return;
        }

        const event = mode.event;
        form.setData('rows', [
            {
                tanggal_kejadian: toText(event.tanggal_kejadian),
                kabupaten: event.kabupaten,
                lokasi: toText(event.lokasi),
                penyebab: toText(event.penyebab),
                rumah_terendam: toText(event.rumah_terendam),
                fasum_rusak: toText(event.fasum_rusak),
                curah_hujan_mm: toText(event.curah_hujan_mm),
                jumlah_penduduk_ribu: population(event.kabupaten),
                kode_identitas: toText(event.kode_identitas),
                meninggal: toText(event.meninggal),
                hilang: toText(event.hilang),
                terluka: toText(event.terluka),
                rumah_rusak: toText(event.rumah_rusak),
            },
        ]);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode]);

    const rows = form.data.rows;

    const setField = (index: number, field: FieldName, value: string) =>
        form.setData(
            'rows',
            rows.map((row, i) =>
                i === index
                    ? {
                          ...row,
                          [field]: value,
                          ...(field === 'kabupaten'
                              ? { jumlah_penduduk_ribu: population(value) }
                              : {}),
                      }
                    : row,
            ),
        );

    const addRow = (copyFrom?: EventFields) =>
        rows.length < MAX_ROWS &&
        form.setData('rows', [
            ...rows,
            copyFrom
                ? { ...copyFrom, lokasi: '', curah_hujan_mm: '' }
                : blankRow(),
        ]);

    const removeRow = (index: number) =>
        form.setData(
            'rows',
            rows.filter((_, i) => i !== index),
        );

    const errorFor = (index: number, field: FieldName): string | undefined => {
        const errors = form.errors as Record<string, string | undefined>;

        return (
            errors[`rows.${index}.${field}`] ??
            (isEdit ? errors[field] : undefined)
        );
    };

    const pullRainfall = async (index: number) => {
        const row = rows[index];

        if (!row.kabupaten || !row.tanggal_kejadian) {
            toast.error(
                'Pilih kabupaten dan tanggal kejadian terlebih dahulu.',
            );

            return;
        }

        setFetchingRow(index);

        try {
            const response = await fetch(
                rainfall.url({
                    query: {
                        kabupaten: row.kabupaten,
                        tanggal: row.tanggal_kejadian,
                    },
                }),
                { headers: { Accept: 'application/json' } },
            );
            const body = await response.json();

            if (!response.ok) {
                toast.error(
                    body.message ??
                        body.errors?.tanggal?.[0] ??
                        'Gagal menarik data NASA POWER.',
                );

                return;
            }

            setField(index, 'curah_hujan_mm', String(body.curah_hujan_mm));
            toast.success(
                `Baris ${index + 1}: curah hujan ${formatNumber(body.curah_hujan_mm, 2)} mm/hari dari NASA POWER.`,
            );
        } catch {
            toast.error('NASA POWER tidak dapat dihubungi.');
        } finally {
            setFetchingRow(null);
        }
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();

        const options = {
            preserveScroll: true,
            headers: RECALC_HEADERS,
            onSuccess: onClose,
            onError: () =>
                toast.error('Periksa kembali isian yang ditandai merah.'),
        };

        if (mode?.type === 'edit') {
            form.transform((data) => cleanRow(data.rows[0]));
            form.put(update.url(mode.event.id), options);

            return;
        }

        form.transform((data) => ({ rows: data.rows.map(cleanRow) }));
        form.post(storeMany.url(), options);
    };

    return (
        <Dialog
            open={mode !== null}
            onOpenChange={(open) => !open && onClose()}
        >
            <DialogContent
                className="custom-scrollbar max-h-[92vh] overflow-y-auto rounded-3xl border-white/15 bg-[#0f1a2e]/95 p-4 text-slate-100 shadow-2xl backdrop-blur-xl sm:max-w-5xl sm:p-6 [&>button]:text-slate-300"
                style={{ fontFamily: 'Inter, sans-serif' }}
            >
                <form onSubmit={submit} className="space-y-4">
                    <div className="pr-6">
                        <DialogTitle className="text-base font-extrabold text-white">
                            {isEdit
                                ? 'Ubah kejadian banjir'
                                : 'Input manual kejadian banjir'}
                        </DialogTitle>
                        <DialogDescription className="mt-1 text-[11px] leading-relaxed text-slate-400">
                            {isEdit
                                ? 'Ubah isian lalu simpan. Ranking dihitung ulang otomatis.'
                                : `Isi satu atau banyak baris (maksimal ${MAX_ROWS}). Satu baris = satu kejadian banjir.`}
                        </DialogDescription>
                    </div>

                    <div className="flex items-start gap-2 rounded-2xl border border-[#facc15]/25 bg-[#facc15]/[0.06] p-3 text-[11px] leading-relaxed text-slate-300">
                        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#facc15]" />
                        <span>
                            Kriteria terkunci.{' '}
                            <strong className="text-white">C1</strong> dihitung
                            otomatis dari jumlah baris kejadian,{' '}
                            <strong className="text-white">C2–C3</strong> dari
                            catatan DIBI BNPB,{' '}
                            <strong className="text-white">C4</strong> dari NASA
                            POWER (bisa ditarik otomatis), dan{' '}
                            <strong className="text-white">C5</strong> terisi
                            sendiri dari data BPS.
                        </span>
                    </div>

                    <div className="space-y-3">
                        {rows.map((row, index) => (
                            <div
                                key={index}
                                className="rounded-2xl border border-white/10 bg-white/[0.03] p-3"
                            >
                                <div className="mb-2.5 flex items-center justify-between gap-2">
                                    <span className="flex items-center gap-2 text-xs font-bold text-white">
                                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#facc15] text-[11px] font-extrabold text-[#090f1d]">
                                            {index + 1}
                                        </span>
                                        Kejadian {index + 1}
                                    </span>
                                    {!isEdit && (
                                        <div className="flex gap-1">
                                            <IconButton
                                                title="Duplikat baris (tanggal & kabupaten sama)"
                                                onClick={() => addRow(row)}
                                                disabled={
                                                    rows.length >= MAX_ROWS
                                                }
                                            >
                                                <Copy className="h-3 w-3" />
                                            </IconButton>
                                            <IconButton
                                                title="Hapus baris"
                                                onClick={() => removeRow(index)}
                                                disabled={rows.length === 1}
                                                danger
                                            >
                                                <Trash2 className="h-3 w-3" />
                                            </IconButton>
                                        </div>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                                    <Field
                                        label="Tanggal kejadian *"
                                        error={errorFor(
                                            index,
                                            'tanggal_kejadian',
                                        )}
                                    >
                                        <input
                                            type="date"
                                            required
                                            min={minDate}
                                            max={today}
                                            value={row.tanggal_kejadian}
                                            onChange={(event) =>
                                                setField(
                                                    index,
                                                    'tanggal_kejadian',
                                                    event.target.value,
                                                )
                                            }
                                            className={INPUT_CLASS}
                                        />
                                    </Field>
                                    <Field
                                        label="Kabupaten/Kota *"
                                        error={errorFor(index, 'kabupaten')}
                                    >
                                        <select
                                            required
                                            value={row.kabupaten}
                                            onChange={(event) =>
                                                setField(
                                                    index,
                                                    'kabupaten',
                                                    event.target.value,
                                                )
                                            }
                                            className={INPUT_CLASS}
                                        >
                                            {regions.map((region) => (
                                                <option
                                                    key={region.name}
                                                    value={region.name}
                                                >
                                                    {region.name}
                                                </option>
                                            ))}
                                        </select>
                                    </Field>
                                    <Field
                                        label="Lokasi (kecamatan/desa)"
                                        error={errorFor(index, 'lokasi')}
                                    >
                                        <input
                                            type="text"
                                            value={row.lokasi}
                                            onChange={(event) =>
                                                setField(
                                                    index,
                                                    'lokasi',
                                                    event.target.value,
                                                )
                                            }
                                            className={INPUT_CLASS}
                                        />
                                    </Field>
                                    <Field
                                        label="Penyebab"
                                        error={errorFor(index, 'penyebab')}
                                    >
                                        <input
                                            type="text"
                                            value={row.penyebab}
                                            onChange={(event) =>
                                                setField(
                                                    index,
                                                    'penyebab',
                                                    event.target.value,
                                                )
                                            }
                                            placeholder="mis. Hujan intensitas tinggi"
                                            className={INPUT_CLASS}
                                        />
                                    </Field>

                                    <Field
                                        label="C2 • Rumah terendam"
                                        error={errorFor(
                                            index,
                                            'rumah_terendam',
                                        )}
                                    >
                                        <input
                                            type="number"
                                            min={0}
                                            step={1}
                                            inputMode="numeric"
                                            value={row.rumah_terendam}
                                            onChange={(event) =>
                                                setField(
                                                    index,
                                                    'rumah_terendam',
                                                    event.target.value,
                                                )
                                            }
                                            placeholder="0"
                                            className={INPUT_CLASS}
                                        />
                                    </Field>
                                    <Field
                                        label="C3 • Fasum rusak"
                                        error={errorFor(index, 'fasum_rusak')}
                                    >
                                        <input
                                            type="number"
                                            min={0}
                                            step={1}
                                            inputMode="numeric"
                                            value={row.fasum_rusak}
                                            onChange={(event) =>
                                                setField(
                                                    index,
                                                    'fasum_rusak',
                                                    event.target.value,
                                                )
                                            }
                                            placeholder="0"
                                            className={INPUT_CLASS}
                                        />
                                    </Field>
                                    <Field
                                        label="C4 • Curah hujan (mm/hari)"
                                        error={errorFor(
                                            index,
                                            'curah_hujan_mm',
                                        )}
                                    >
                                        <div className="flex gap-1.5">
                                            <input
                                                type="number"
                                                min={0}
                                                step="0.01"
                                                inputMode="decimal"
                                                value={row.curah_hujan_mm}
                                                onChange={(event) =>
                                                    setField(
                                                        index,
                                                        'curah_hujan_mm',
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="NASA POWER"
                                                className={INPUT_CLASS}
                                            />
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    pullRainfall(index)
                                                }
                                                disabled={fetchingRow !== null}
                                                className="flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-sky-400/40 bg-sky-400/15 px-2 text-[11px] font-bold text-sky-200 transition hover:bg-sky-400/25 disabled:cursor-wait disabled:opacity-60"
                                                title="Tarik curah hujan harian NASA POWER pada tanggal & kabupaten ini"
                                            >
                                                <CloudDownload className="h-3.5 w-3.5" />
                                                {fetchingRow === index
                                                    ? '…'
                                                    : 'Tarik'}
                                            </button>
                                        </div>
                                    </Field>
                                    <Field label="C5 • Penduduk BPS (ribu jiwa)">
                                        <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-base text-slate-300 sm:text-xs">
                                            <Lock className="h-3 w-3 shrink-0 text-slate-500" />
                                            {row.jumlah_penduduk_ribu
                                                ? formatNumber(
                                                      Number(
                                                          row.jumlah_penduduk_ribu,
                                                      ),
                                                      1,
                                                  )
                                                : '-'}
                                        </div>
                                    </Field>
                                </div>

                                <details className="group mt-2.5">
                                    <summary className="flex cursor-pointer list-none items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-slate-200">
                                        <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" />
                                        Data tambahan DIBI (opsional): kode,
                                        korban, rumah rusak
                                    </summary>
                                    <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                                        <Field
                                            label="Kode identitas"
                                            error={errorFor(
                                                index,
                                                'kode_identitas',
                                            )}
                                        >
                                            <input
                                                type="text"
                                                value={row.kode_identitas}
                                                onChange={(event) =>
                                                    setField(
                                                        index,
                                                        'kode_identitas',
                                                        event.target.value,
                                                    )
                                                }
                                                className={INPUT_CLASS}
                                            />
                                        </Field>
                                        {VICTIM_FIELDS.map((field) => (
                                            <Field
                                                key={field.name}
                                                label={field.label}
                                                error={errorFor(
                                                    index,
                                                    field.name,
                                                )}
                                            >
                                                <input
                                                    type="number"
                                                    min={0}
                                                    step={1}
                                                    inputMode="numeric"
                                                    value={row[field.name]}
                                                    onChange={(event) =>
                                                        setField(
                                                            index,
                                                            field.name,
                                                            event.target.value,
                                                        )
                                                    }
                                                    placeholder="0"
                                                    className={INPUT_CLASS}
                                                />
                                            </Field>
                                        ))}
                                    </div>
                                </details>
                            </div>
                        ))}
                    </div>

                    {typeof (form.errors as Record<string, string>).rows ===
                        'string' && (
                        <p className="text-[11px] text-rose-300">
                            {(form.errors as Record<string, string>).rows}
                        </p>
                    )}

                    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                        {!isEdit ? (
                            <button
                                type="button"
                                onClick={() => addRow()}
                                disabled={rows.length >= MAX_ROWS}
                                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-white/[0.12] disabled:opacity-40"
                            >
                                <Plus className="h-3.5 w-3.5" />
                                Tambah baris
                            </button>
                        ) : (
                            <span />
                        )}
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={onClose}
                                className="flex-1 cursor-pointer rounded-xl border border-white/10 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.14] sm:flex-none"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={form.processing}
                                className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#facc15] px-4 py-2 text-xs font-bold text-[#090f1d] hover:bg-yellow-300 disabled:opacity-60 sm:flex-none"
                            >
                                <Save className="h-3.5 w-3.5" />
                                {form.processing
                                    ? 'Menyimpan...'
                                    : isEdit
                                      ? 'Perbarui & hitung ulang'
                                      : `Simpan ${rows.length} kejadian`}
                            </button>
                        </div>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function Field({
    label,
    error,
    children,
}: {
    label: string;
    error?: string;
    children: ReactNode;
}) {
    return (
        <label className="block min-w-0">
            <span className="mb-1 block text-[10px] text-slate-400">
                {label}
            </span>
            {children}
            {error && (
                <span className="mt-1 block text-[10px] text-rose-300">
                    {error}
                </span>
            )}
        </label>
    );
}

function IconButton({
    title,
    onClick,
    disabled,
    danger,
    children,
}: {
    title: string;
    onClick: () => void;
    disabled?: boolean;
    danger?: boolean;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            title={title}
            aria-label={title}
            onClick={onClick}
            disabled={disabled}
            className={`cursor-pointer rounded-lg border p-1.5 transition disabled:cursor-not-allowed disabled:opacity-30 ${
                danger
                    ? 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/25'
                    : 'border-white/10 bg-white/[0.06] text-slate-200 hover:bg-white/[0.14]'
            }`}
        >
            {children}
        </button>
    );
}

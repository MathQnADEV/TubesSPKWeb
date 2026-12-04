import { router } from '@inertiajs/react';
import { Lock, LockOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { ModalMode } from '@/components/flood-event-modal';
import { FloodEventModal } from '@/components/flood-event-modal';
import { formatNumber, shortRegionName } from '@/lib/spk';
import { destroy } from '@/routes/spk/events';
import type { DataEntry, FloodEventRow } from '@/types/spk';

function formatDate(value: string | null): string {
    if (!value) {
        return '-';
    }

    const [year, month, day] = value.split('-');

    return `${day}/${month}/${year}`;
}

/**
 * Status periode input, tombol input manual (modal), dan daftar kejadian tahun terpilih.
 */
export function FloodEventPanel({
    dataEntry,
    year,
}: {
    dataEntry: DataEntry;
    year: number;
}) {
    const { editableYears, deadlines } = dataEntry;
    const canAdd = editableYears.length > 0;
    const [modal, setModal] = useState<ModalMode | null>(null);

    const remove = (event: FloodEventRow) => {
        if (
            !window.confirm(
                `Hapus kejadian banjir ${event.kabupaten} tanggal ${formatDate(event.tanggal_kejadian)}?`,
            )
        ) {
            return;
        }

        router.delete(destroy.url(event.id), { preserveScroll: true });
    };

    return (
        <div className="space-y-3">
            {/* Status periode input */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-slate-700">
                    Data Kejadian {year} ({dataEntry.events.length})
                </span>
                {dataEntry.yearEditable ? (
                    <span className="flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700">
                        <LockOpen className="h-3 w-3" />
                        Terbuka s/d {deadlines[year]}
                    </span>
                ) : (
                    <span className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-bold text-slate-600">
                        <Lock className="h-3 w-3" />
                        Terkunci
                    </span>
                )}
            </div>

            <p className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-600">
                {dataEntry.yearEditable
                    ? `Data ${year} masih dapat ditambah, diubah, dan dihapus. `
                    : `${dataEntry.lockMessage} `}
                {canAdd
                    ? `Periode input terbuka: ${editableYears
                          .map((open) => `${open} (s/d ${deadlines[open]})`)
                          .join(', ')}. `
                    : 'Saat ini tidak ada tahun yang terbuka untuk input. '}
                Tahun {dataEntry.lockedThroughYear} ke bawah sudah final.
            </p>

            <button
                type="button"
                onClick={() => setModal({ type: 'new' })}
                disabled={!canAdd}
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
                <Plus className="h-3.5 w-3.5" />
                Input manual (satu atau banyak kejadian)
            </button>

            {/* Daftar kejadian tahun terpilih */}
            <div className="custom-scrollbar max-h-[34rem] space-y-1.5 overflow-y-auto pr-1">
                {dataEntry.events.length === 0 && (
                    <p className="py-3 text-center text-[11px] text-slate-500">
                        Belum ada kejadian banjir tercatat untuk tahun {year}.
                    </p>
                )}
                {dataEntry.events.map((event) => (
                    <div
                        key={event.id}
                        className="ios-metric-tile flex items-center justify-between gap-2 p-2.5 text-[11px]"
                    >
                        <div className="min-w-0">
                            <div className="truncate font-semibold text-slate-900">
                                {formatDate(event.tanggal_kejadian)} •{' '}
                                {shortRegionName(event.kabupaten)}
                            </div>
                            <div className="truncate text-[10px] text-slate-500">
                                {formatNumber(event.rumah_terendam ?? 0)} rumah
                                terendam •{' '}
                                {formatNumber(event.fasum_rusak ?? 0)} fasum •{' '}
                                {event.curah_hujan_mm === null
                                    ? 'curah hujan n/a'
                                    : `${formatNumber(event.curah_hujan_mm, 2)} mm`}
                                {event.lokasi
                                    ? ` • ${event.lokasi.replace(/\\n/g, ' ')}`
                                    : ''}
                            </div>
                        </div>
                        {dataEntry.yearEditable ? (
                            <div className="flex shrink-0 gap-1">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setModal({ type: 'edit', event })
                                    }
                                    className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-700 hover:bg-slate-100"
                                    title="Ubah kejadian"
                                >
                                    <Pencil className="h-3 w-3" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => remove(event)}
                                    className="cursor-pointer rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                                    title="Hapus kejadian"
                                >
                                    <Trash2 className="h-3 w-3" />
                                </button>
                            </div>
                        ) : (
                            <Lock
                                className="h-3.5 w-3.5 shrink-0 text-slate-400"
                                aria-label="Terkunci"
                            />
                        )}
                    </div>
                ))}
            </div>

            <FloodEventModal
                mode={modal}
                dataEntry={dataEntry}
                onClose={() => setModal(null)}
            />
        </div>
    );
}

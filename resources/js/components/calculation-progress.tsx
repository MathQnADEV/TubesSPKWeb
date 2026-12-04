import { router } from '@inertiajs/react';
import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';

/**
 * Header penanda kunjungan Inertia yang menghitung ulang AHP-TOPSIS.
 * Tambahkan ke opsi visit: `{ headers: RECALC_HEADERS }`.
 */
export const RECALC_HEADERS = { 'X-Spk-Recalc': '1' };

/** Tahapan perhitungan, mengikuti alur di artikel. */
export const CALCULATION_STEPS = [
    'Membaca data kejadian (DIBI BNPB, NASA POWER, BPS)',
    'Menyusun matriks keputusan per kabupaten/kota',
    'Menghitung bobot kriteria AHP',
    'Menguji konsistensi (CR ≤ 0,1)',
    'Normalisasi & pembobotan TOPSIS',
    'Menentukan solusi ideal dan jarak D+ / D−',
    'Menghitung nilai preferensi Vi & peringkat',
];

const STEP_MS = 190;
const DONE_HOLD_MS = 380;

/**
 * Overlay loading bertahap. Muncul saat ada kunjungan Inertia dengan
 * RECALC_HEADERS, menjalankan tiap tahap berurutan, dan menutup setelah
 * server selesai serta semua tahap sudah ditampilkan.
 */
export function CalculationProgress() {
    const [active, setActive] = useState(false);
    const [title, setTitle] = useState('Menghitung ulang prioritas');
    const [step, setStep] = useState(0);
    const [complete, setComplete] = useState(false);
    const requestDone = useRef(false);
    const stepRef = useRef(0);
    const timer = useRef<number | null>(null);

    useEffect(() => {
        const stopTimer = () => {
            if (timer.current !== null) {
                window.clearInterval(timer.current);
                timer.current = null;
            }
        };

        const offStart = router.on('start', (event) => {
            if (event.detail.visit.headers['X-Spk-Recalc'] !== '1') {
                return;
            }

            stopTimer();
            requestDone.current = false;
            setTitle(
                event.detail.visit.method === 'get'
                    ? 'Menghitung ulang prioritas'
                    : 'Menyimpan data & menghitung ulang',
            );
            setComplete(false);
            setStep(0);
            setActive(true);

            stepRef.current = 0;
            timer.current = window.setInterval(() => {
                if (stepRef.current < CALCULATION_STEPS.length - 1) {
                    stepRef.current += 1;
                    setStep(stepRef.current);

                    return;
                }

                if (requestDone.current) {
                    stopTimer();
                    setComplete(true);
                    window.setTimeout(() => setActive(false), DONE_HOLD_MS);
                }
            }, STEP_MS);
        });

        const offFinish = router.on('finish', (event) => {
            if (event.detail.visit.headers['X-Spk-Recalc'] === '1') {
                requestDone.current = true;
            }
        });

        return () => {
            stopTimer();
            offStart();
            offFinish();
        };
    }, []);

    if (!active) {
        return null;
    }

    const progress = complete
        ? 100
        : Math.round((step / CALCULATION_STEPS.length) * 100);

    return (
        <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-[#090f1d]/70 p-4 backdrop-blur-sm"
            role="status"
            aria-live="polite"
            style={{ fontFamily: 'Inter, sans-serif' }}
        >
            <div className="ios-glass-card w-full max-w-sm p-5 text-slate-100">
                <div className="flex items-center justify-between gap-3">
                    <div className="text-sm font-extrabold text-white">
                        {complete ? 'Perhitungan selesai' : `${title}…`}
                    </div>
                    <span className="text-[11px] font-bold text-[#facc15] tabular-nums">
                        {progress}%
                    </span>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-400 to-[#facc15] transition-[width] duration-200 ease-out"
                        style={{ width: `${progress}%` }}
                    />
                </div>
                <ol className="mt-4 space-y-2">
                    {CALCULATION_STEPS.map((label, index) => {
                        const state =
                            complete || index < step
                                ? 'done'
                                : index === step
                                  ? 'active'
                                  : 'pending';

                        return (
                            <li
                                key={label}
                                className="flex items-center gap-2.5 text-[11px]"
                            >
                                <StepIcon state={state}>{index + 1}</StepIcon>
                                <span
                                    className={
                                        state === 'pending'
                                            ? 'text-slate-500'
                                            : state === 'active'
                                              ? 'font-semibold text-white'
                                              : 'text-slate-300'
                                    }
                                >
                                    {label}
                                </span>
                            </li>
                        );
                    })}
                </ol>
            </div>
        </div>
    );
}

function StepIcon({
    state,
    children,
}: {
    state: 'done' | 'active' | 'pending';
    children: ReactNode;
}) {
    if (state === 'done') {
        return (
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                <Check className="h-3 w-3" />
            </span>
        );
    }

    if (state === 'active') {
        return (
            <span className="relative flex h-5 w-5 shrink-0 items-center justify-center">
                <span className="absolute inset-0 animate-spin rounded-full border-2 border-[#facc15]/25 border-t-[#facc15]" />
                <span className="text-[9px] font-extrabold text-[#facc15]">
                    {children}
                </span>
            </span>
        );
    }

    return (
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/15 text-[9px] font-bold text-slate-500">
            {children}
        </span>
    );
}

/**
 * Tampilkan isi setelah jeda singkat (efek "menghitung" bertahap saat halaman dibuka).
 */
export function useStaggeredReveal(order: number, stepMs = 140): boolean {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const id = window.setTimeout(
            () => setVisible(true),
            120 + order * stepMs,
        );

        return () => window.clearTimeout(id);
    }, [order, stepMs]);

    return visible;
}

import {
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ListChecks,
    Lock,
    RotateCcw,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useStaggeredReveal } from '@/components/calculation-progress';

export type CalculationStep = {
    /** Kunci unik, mis. "ahp-3". */
    id: string;
    /** Metode asal tahap (mengikuti materi kuliah). */
    method: 'AHP' | 'TOPSIS';
    /** Nomor tahap sesuai materi. */
    number: number;
    title: string;
    description?: ReactNode;
    /** Tahap yang di materi juga tidak dilakukan untuk kasus ini. */
    skipped?: boolean;
    content: ReactNode;
};

export type StepperMode = 'step' | 'all';

const METHOD_STYLES = {
    AHP: {
        badge: 'bg-sky-50 text-sky-700 border-sky-200',
        dot: 'bg-sky-500',
    },
    TOPSIS: {
        badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        dot: 'bg-indigo-500',
    },
} as const;

/**
 * Tahapan perhitungan yang bisa dijalankan satu per satu ("Selanjutnya")
 * atau ditampilkan sekaligus ("Hitung semua"). Tahap yang belum dicapai
 * dalam mode bertahap tampil terlipat dan terkunci.
 */
export function CalculationStepper({
    steps,
    interlude,
    gate,
}: {
    steps: CalculationStep[];
    /** Catatan di antara dua metode, ditampilkan sebelum tahap TOPSIS pertama. */
    interlude?: ReactNode;
    /**
     * Penghenti: bila diisi, tahap setelah `stepId` terkunci (mis. CR > 0,1)
     * dan pengguna diarahkan kembali ke `backToId`.
     */
    gate?: { stepId: string; backToId?: string; message: ReactNode } | null;
}) {
    const [mode, setMode] = useState<StepperMode>('step');
    const [current, setCurrent] = useState(0);
    const [opened, setOpened] = useState<Set<number>>(() => new Set([0]));
    const cardRefs = useRef<(HTMLElement | null)[]>([]);
    const pendingScroll = useRef<number | null>(null);

    const gateIndex = gate
        ? steps.findIndex((step) => step.id === gate.stepId)
        : -1;
    const lastAllowed = gateIndex >= 0 ? gateIndex : steps.length - 1;
    const active = Math.min(current, lastAllowed);
    const reached = mode === 'all' ? lastAllowed : active;
    const finished = active === steps.length - 1;

    useEffect(() => {
        if (pendingScroll.current === null) {
            return;
        }

        const target = cardRefs.current[pendingScroll.current];
        pendingScroll.current = null;
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, [current, mode]);

    const goTo = (index: number) => {
        const next = Math.max(0, Math.min(index, lastAllowed));
        setMode('step');
        setCurrent(next);
        setOpened(new Set([next]));
        pendingScroll.current = next;
    };

    const showAll = () => {
        setMode('all');
        setOpened(
            new Set(
                steps
                    .map((_, index) => index)
                    .filter((index) => index <= lastAllowed),
            ),
        );
    };

    const restart = () => {
        setMode('step');
        setCurrent(0);
        setOpened(new Set([0]));
        pendingScroll.current = 0;
    };

    const toggle = (index: number) =>
        setOpened((previous) => {
            const next = new Set(previous);

            if (next.has(index)) {
                next.delete(index);
            } else {
                next.add(index);
            }

            return next;
        });

    const firstTopsis = steps.findIndex((step) => step.method === 'TOPSIS');
    const progress = Math.round(((reached + 1) / steps.length) * 100);

    return (
        <div className="flex flex-col gap-4">
            {/* Kontrol mode + jalur tahapan */}
            <div className="ios-glass-card z-20 p-3 sm:sticky sm:top-[4.6rem] sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                        <span className="font-extrabold text-slate-900">
                            {mode === 'all'
                                ? 'Semua tahap ditampilkan'
                                : `Tahap ${active + 1} dari ${steps.length}`}
                        </span>
                        <span className="font-bold text-blue-600 tabular-nums">
                            {progress}%
                        </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        {mode === 'all' || active > 0 ? (
                            <button
                                type="button"
                                onClick={restart}
                                className="flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                            >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Ulangi bertahap
                            </button>
                        ) : null}
                        {mode === 'step' && (
                            <button
                                type="button"
                                onClick={showAll}
                                className="flex cursor-pointer items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700"
                            >
                                <ListChecks className="h-3.5 w-3.5" />
                                Hitung semua
                            </button>
                        )}
                    </div>
                </div>

                <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-400 to-indigo-600 transition-[width] duration-300 ease-out"
                        style={{ width: `${progress}%` }}
                    />
                </div>

                <div className="custom-scrollbar mt-2.5 flex gap-3 overflow-x-auto pb-1">
                    {(['AHP', 'TOPSIS'] as const).map((method) => (
                        <div
                            key={method}
                            className="flex shrink-0 items-center gap-1"
                        >
                            <span
                                className={`mr-0.5 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${METHOD_STYLES[method].badge}`}
                            >
                                {method}
                            </span>
                            {steps.map((step, index) =>
                                step.method !== method ? null : (
                                    <button
                                        key={step.id}
                                        type="button"
                                        disabled={index > reached}
                                        onClick={() => {
                                            if (mode === 'all') {
                                                setOpened((previous) =>
                                                    new Set(previous).add(
                                                        index,
                                                    ),
                                                );
                                                cardRefs.current[
                                                    index
                                                ]?.scrollIntoView({
                                                    behavior: 'smooth',
                                                    block: 'start',
                                                });
                                            } else {
                                                goTo(index);
                                            }
                                        }}
                                        title={`${step.method} Tahap ${step.number}: ${step.title}`}
                                        className={`flex h-6 min-w-6 cursor-pointer items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums transition disabled:cursor-not-allowed ${
                                            mode === 'step' && index === active
                                                ? 'bg-blue-600 text-white'
                                                : index <= reached
                                                  ? step.skipped
                                                      ? 'border border-dashed border-slate-300 bg-white text-slate-400'
                                                      : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                                  : 'border border-slate-200 bg-white text-slate-300'
                                        }`}
                                    >
                                        {step.number}
                                    </button>
                                ),
                            )}
                        </div>
                    ))}
                </div>
            </div>

            {steps.map((step, index) => (
                <div key={step.id} className="contents">
                    {index === firstTopsis && interlude && index <= reached && (
                        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 text-xs leading-relaxed text-indigo-900">
                            {interlude}
                        </div>
                    )}
                    <StepCard
                        ref={(element) => {
                            cardRefs.current[index] = element;
                        }}
                        step={step}
                        state={
                            index > reached
                                ? 'locked'
                                : mode === 'step' && index === active
                                  ? 'current'
                                  : 'done'
                        }
                        open={index <= reached && opened.has(index)}
                        revealOrder={mode === 'all' ? index : 0}
                        onToggle={() => toggle(index)}
                        footer={
                            gate && index === gateIndex ? (
                                <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-3">
                                    <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] leading-relaxed text-rose-800">
                                        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                        <div>{gate.message}</div>
                                    </div>
                                    {gate.backToId && (
                                        <div className="flex justify-end">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    goTo(
                                                        steps.findIndex(
                                                            (item) =>
                                                                item.id ===
                                                                gate.backToId,
                                                        ),
                                                    )
                                                }
                                                className="flex cursor-pointer items-center gap-1 rounded-xl bg-rose-600 px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700"
                                            >
                                                <ChevronLeft className="h-3.5 w-3.5" />
                                                Kembali ke{' '}
                                                {
                                                    steps.find(
                                                        (item) =>
                                                            item.id ===
                                                            gate.backToId,
                                                    )?.method
                                                }{' '}
                                                Tahap{' '}
                                                {
                                                    steps.find(
                                                        (item) =>
                                                            item.id ===
                                                            gate.backToId,
                                                    )?.number
                                                }{' '}
                                                &amp; hitung ulang
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ) : mode === 'step' && index === active ? (
                                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                                    <button
                                        type="button"
                                        onClick={() => goTo(active - 1)}
                                        disabled={active === 0}
                                        className="flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                        <ChevronLeft className="h-3.5 w-3.5" />
                                        Sebelumnya
                                    </button>
                                    {finished ? (
                                        <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                                            <Check className="h-3.5 w-3.5" />
                                            Perhitungan selesai
                                        </span>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => goTo(active + 1)}
                                            className="flex cursor-pointer items-center gap-1 rounded-xl bg-blue-600 px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700"
                                        >
                                            Selanjutnya:{' '}
                                            {steps[active + 1].method} Tahap{' '}
                                            {steps[active + 1].number}
                                            <ChevronRight className="h-3.5 w-3.5" />
                                        </button>
                                    )}
                                </div>
                            ) : null
                        }
                    />
                </div>
            ))}
        </div>
    );
}

function StepCard({
    ref,
    step,
    state,
    open,
    revealOrder,
    onToggle,
    footer,
}: {
    ref: (element: HTMLElement | null) => void;
    step: CalculationStep;
    state: 'locked' | 'current' | 'done';
    open: boolean;
    revealOrder: number;
    onToggle: () => void;
    footer: ReactNode;
}) {
    const locked = state === 'locked';

    return (
        <section
            ref={ref}
            className={`ios-glass-card scroll-mt-20 p-4 sm:scroll-mt-56 sm:p-5 ${
                locked ? 'opacity-55' : ''
            } ${state === 'current' ? 'ring-2 ring-blue-500/30' : ''}`}
        >
            <button
                type="button"
                onClick={onToggle}
                disabled={locked}
                aria-expanded={open}
                className="flex w-full cursor-pointer items-start gap-3 text-left disabled:cursor-not-allowed"
            >
                <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                        locked
                            ? 'border border-slate-200 text-slate-400'
                            : state === 'current'
                              ? 'bg-blue-600 text-white'
                              : step.skipped
                                ? 'border border-dashed border-slate-300 text-slate-400'
                                : 'bg-emerald-50 text-emerald-700'
                    }`}
                >
                    {locked ? (
                        <Lock className="h-3 w-3" />
                    ) : state === 'done' && !step.skipped ? (
                        <Check className="h-3.5 w-3.5" />
                    ) : (
                        step.number
                    )}
                </span>
                <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                        <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${METHOD_STYLES[step.method].badge}`}
                        >
                            {step.method} • Tahap {step.number}
                        </span>
                        {step.skipped && (
                            <span className="rounded-full border border-dashed border-slate-300 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                                tidak dilakukan
                            </span>
                        )}
                    </span>
                    <span className="mt-1 block text-sm font-extrabold text-slate-900 sm:text-base">
                        {step.title}
                    </span>
                    {locked && (
                        <span className="mt-0.5 block text-[11px] text-slate-400">
                            Selesaikan tahap sebelumnya untuk membuka tahap ini.
                        </span>
                    )}
                </span>
                {!locked && (
                    <ChevronDown
                        className={`mt-1 h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                            open ? 'rotate-180' : ''
                        }`}
                    />
                )}
            </button>

            {open && (
                <StepBody
                    step={step}
                    revealOrder={revealOrder}
                    footer={footer}
                />
            )}
        </section>
    );
}

function StepBody({
    step,
    revealOrder,
    footer,
}: {
    step: CalculationStep;
    revealOrder: number;
    footer: ReactNode;
}) {
    const visible = useStaggeredReveal(revealOrder, 90);

    if (!visible) {
        return (
            <div className="mt-3" aria-busy="true">
                <div className="flex items-center gap-2 text-[11px] font-bold text-blue-600">
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-blue-200 border-t-blue-600" />
                    Menghitung {step.method} tahap {step.number}…
                </div>
                <div className="mt-3 space-y-2">
                    {[0, 1, 2].map((line) => (
                        <div
                            key={line}
                            className="h-5 animate-pulse rounded-lg bg-slate-50"
                            style={{ animationDelay: `${line * 120}ms` }}
                        />
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="spk-fade-in mt-3 pl-0 sm:pl-10">
            {step.description && (
                <div className="mb-3 text-xs leading-relaxed text-slate-600">
                    {step.description}
                </div>
            )}
            {step.content}
            {footer}
        </div>
    );
}
